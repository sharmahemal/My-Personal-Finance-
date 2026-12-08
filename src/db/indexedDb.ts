import { IDBPDatabase, openDB } from 'idb';
import {
  AccountRecord,
  AppSettingsRecord,
  BudgetRecord,
  CalendarEventRecord,
  CategoryItem,
  CompleteFinanceBundle,
  EmiScheduleRecord,
  FinancialGoalRecord,
  InvestmentRecord,
  LoanRecord,
  LocalUser,
  NotificationRecord,
  SalaryRecord,
  SipPlanRecord,
  SipTransactionRecord,
  TransactionRecord,
  UserProfile,
} from '../types/finance';

export const DB_NAME = 'my_finance_manager_db';
export const DB_VERSION = 2;

export type SyncableStoreName =
  | 'profiles'
  | 'salaryRecords'
  | 'incomeCategories'
  | 'expenseCategories'
  | 'investmentCategories'
  | 'transactions'
  | 'loans'
  | 'emiSchedules'
  | 'sipPlans'
  | 'sipTransactions'
  | 'investments'
  | 'accounts'
  | 'calendarEvents'
  | 'notifications'
  | 'budgets'
  | 'financialGoals'
  | 'appSettings';

export type StoreName = 'users' | SyncableStoreName;

export const ALL_STORES: StoreName[] = [
  'users',
  'profiles',
  'salaryRecords',
  'incomeCategories',
  'expenseCategories',
  'investmentCategories',
  'transactions',
  'loans',
  'emiSchedules',
  'sipPlans',
  'sipTransactions',
  'investments',
  'accounts',
  'calendarEvents',
  'notifications',
  'budgets',
  'financialGoals',
  'appSettings',
];

export const USER_DATA_STORES: SyncableStoreName[] = ALL_STORES.filter(
  (s): s is SyncableStoreName => s !== 'users'
);

export const SYNC_OUTBOX_STORE = 'syncOutbox';

export interface SyncOutboxItem {
  id: string; // `${userId}:${store}:${recordId}` for automatic coalescing
  userId: string;
  store: SyncableStoreName;
  recordId: string;
  op: 'upsert' | 'delete';
  queuedAt: string;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

export function getFinanceDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const storeName of ALL_STORES) {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: 'id' });
            store.createIndex('by_userId', 'userId');
            if (storeName === 'users') {
              store.createIndex('by_email', 'email', { unique: true });
            }
          }
        }
        if (!db.objectStoreNames.contains(SYNC_OUTBOX_STORE)) {
          const outbox = db.createObjectStore(SYNC_OUTBOX_STORE, { keyPath: 'id' });
          outbox.createIndex('by_userId', 'userId');
        }
      },
    });
  }
  return dbPromise;
}

export function generateId(prefix = 'rec'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-secure contexts
  let h = 2166136261;
  for (let i = 0; i < enc.length; i++) {
    h ^= enc[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function getAllForUser<T>(store: StoreName, userId: string): Promise<T[]> {
  const db = await getFinanceDB();
  return (await db.getAllFromIndex(store, 'by_userId', userId)) as T[];
}

export async function getRecordById<T>(store: StoreName, id: string): Promise<T | undefined> {
  const db = await getFinanceDB();
  return (await db.get(store, id)) as T | undefined;
}

export async function putRecord<T extends { id: string }>(store: StoreName, record: T): Promise<void> {
  const db = await getFinanceDB();
  await db.put(store, record);
}

export async function putManyRecords<T extends { id: string }>(store: StoreName, records: T[]): Promise<void> {
  if (records.length === 0) return;
  const db = await getFinanceDB();
  const tx = db.transaction(store, 'readwrite');
  for (const r of records) {
    tx.store.put(r);
  }
  await tx.done;
}

export async function deleteRecord(store: StoreName, id: string): Promise<void> {
  const db = await getFinanceDB();
  await db.delete(store, id);
}

export async function enqueueSyncOp(
  userId: string,
  store: SyncableStoreName,
  recordId: string,
  op: 'upsert' | 'delete'
): Promise<void> {
  const db = await getFinanceDB();
  const item: SyncOutboxItem = {
    id: `${userId}:${store}:${recordId}`,
    userId,
    store,
    recordId,
    op,
    queuedAt: new Date().toISOString(),
  };
  await db.put(SYNC_OUTBOX_STORE, item);
}

export async function enqueueManySyncOps(
  userId: string,
  store: SyncableStoreName,
  recordIds: string[],
  op: 'upsert' | 'delete'
): Promise<void> {
  if (recordIds.length === 0) return;
  const db = await getFinanceDB();
  const tx = db.transaction(SYNC_OUTBOX_STORE, 'readwrite');
  const now = new Date().toISOString();
  for (const recordId of recordIds) {
    const item: SyncOutboxItem = {
      id: `${userId}:${store}:${recordId}`,
      userId,
      store,
      recordId,
      op,
      queuedAt: now,
    };
    tx.store.put(item);
  }
  await tx.done;
}

export async function getOutboxForUser(userId: string): Promise<SyncOutboxItem[]> {
  const db = await getFinanceDB();
  return (await db.getAllFromIndex(SYNC_OUTBOX_STORE, 'by_userId', userId)) as SyncOutboxItem[];
}

export async function removeOutboxItems(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getFinanceDB();
  const tx = db.transaction(SYNC_OUTBOX_STORE, 'readwrite');
  for (const id of ids) {
    tx.store.delete(id);
  }
  await tx.done;
}

export async function clearOutboxForUser(userId: string): Promise<void> {
  const db = await getFinanceDB();
  const tx = db.transaction(SYNC_OUTBOX_STORE, 'readwrite');
  const index = tx.store.index('by_userId');
  let cursor = await index.openCursor(userId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function clearStoreForUser(store: StoreName, userId: string): Promise<void> {
  const db = await getFinanceDB();
  const tx = db.transaction(store, 'readwrite');
  const index = tx.store.index('by_userId');
  let cursor = await index.openCursor(userId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}

export async function clearAllUserData(userId: string, includeUserAccount = false): Promise<void> {
  for (const store of USER_DATA_STORES) {
    await clearStoreForUser(store, userId);
  }
  await clearOutboxForUser(userId);
  if (includeUserAccount) {
    await deleteRecord('users', userId);
  }
}

export async function findUserByEmail(email: string): Promise<LocalUser | undefined> {
  const db = await getFinanceDB();
  const normalized = email.trim().toLowerCase();
  return (await db.getFromIndex('users', 'by_email', normalized)) as LocalUser | undefined;
}

export async function getUserById(userId: string): Promise<LocalUser | undefined> {
  const db = await getFinanceDB();
  return (await db.get('users', userId)) as LocalUser | undefined;
}

export async function exportUserBundle(userId: string): Promise<CompleteFinanceBundle> {
  const [
    profiles,
    salaryRecords,
    incomeCategories,
    expenseCategories,
    investmentCategories,
    transactions,
    loans,
    emiSchedules,
    sipPlans,
    sipTransactions,
    investments,
    accounts,
    calendarEvents,
    notifications,
    budgets,
    financialGoals,
    settingsList,
  ] = await Promise.all([
    getAllForUser<UserProfile>('profiles', userId),
    getAllForUser<SalaryRecord>('salaryRecords', userId),
    getAllForUser<CategoryItem>('incomeCategories', userId),
    getAllForUser<CategoryItem>('expenseCategories', userId),
    getAllForUser<CategoryItem>('investmentCategories', userId),
    getAllForUser<TransactionRecord>('transactions', userId),
    getAllForUser<LoanRecord>('loans', userId),
    getAllForUser<EmiScheduleRecord>('emiSchedules', userId),
    getAllForUser<SipPlanRecord>('sipPlans', userId),
    getAllForUser<SipTransactionRecord>('sipTransactions', userId),
    getAllForUser<InvestmentRecord>('investments', userId),
    getAllForUser<AccountRecord>('accounts', userId),
    getAllForUser<CalendarEventRecord>('calendarEvents', userId),
    getAllForUser<NotificationRecord>('notifications', userId),
    getAllForUser<BudgetRecord>('budgets', userId),
    getAllForUser<FinancialGoalRecord>('financialGoals', userId),
    getAllForUser<AppSettingsRecord>('appSettings', userId),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: profiles[0] ?? null,
    salaryRecords,
    incomeCategories,
    expenseCategories,
    investmentCategories,
    transactions,
    loans,
    emiSchedules,
    sipPlans,
    sipTransactions,
    investments,
    accounts,
    calendarEvents,
    notifications,
    budgets,
    financialGoals,
    appSettings: settingsList[0] ?? null,
  };
}

export async function importUserBundle(userId: string, bundle: CompleteFinanceBundle): Promise<void> {
  if (!bundle || typeof bundle !== 'object' || !Array.isArray(bundle.transactions)) {
    throw new Error('Invalid backup JSON format. Expected a valid My Finance Manager export file.');
  }

  await clearAllUserData(userId, false);

  const stamp = <T extends { userId?: string }>(items: T[] | undefined): (T & { userId: string })[] =>
    (items ?? []).map((item) => ({ ...item, userId }));

  if (bundle.profile) {
    await putRecord('profiles', { ...bundle.profile, userId });
  }
  if (bundle.appSettings) {
    await putRecord('appSettings', { ...bundle.appSettings, userId });
  }

  await Promise.all([
    putManyRecords('salaryRecords', stamp(bundle.salaryRecords)),
    putManyRecords('incomeCategories', stamp(bundle.incomeCategories)),
    putManyRecords('expenseCategories', stamp(bundle.expenseCategories)),
    putManyRecords('investmentCategories', stamp(bundle.investmentCategories)),
    putManyRecords('transactions', stamp(bundle.transactions)),
    putManyRecords('loans', stamp(bundle.loans)),
    putManyRecords('emiSchedules', stamp(bundle.emiSchedules)),
    putManyRecords('sipPlans', stamp(bundle.sipPlans)),
    putManyRecords('sipTransactions', stamp(bundle.sipTransactions)),
    putManyRecords('investments', stamp(bundle.investments)),
    putManyRecords('accounts', stamp(bundle.accounts)),
    putManyRecords('calendarEvents', stamp(bundle.calendarEvents)),
    putManyRecords('notifications', stamp(bundle.notifications)),
    putManyRecords('budgets', stamp(bundle.budgets)),
    putManyRecords('financialGoals', stamp(bundle.financialGoals)),
  ]);
}
