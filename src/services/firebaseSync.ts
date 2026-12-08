import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  getAllForUser,
  getOutboxForUser,
  getRecordById,
  putManyRecords,
  removeOutboxItems,
  SyncableStoreName,
  USER_DATA_STORES,
} from '../db/indexedDb';
import { BaseRecord, TransactionRecord } from '../types/finance';
import { getTodayIST } from '../utils/date';

const MAX_QUERY_LIMIT = 500;
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

const MUTABLE_KEYS: Record<SyncableStoreName, readonly string[]> = {
  profiles: ['fullName', 'email', 'phone', 'occupation', 'panMasked'],
  appSettings: [
    'theme',
    'includeEmiInExpensesReport',
    'includeSipInCashOutflow',
    'browserNotificationsEnabled',
    'reminder2DaysBefore',
    'reminder1DayBefore',
    'reminderOnDueDate',
    'customReminderTime',
    'sampleDataLoaded',
    'firebaseSyncMode',
  ],
  incomeCategories: ['name', 'icon', 'color', 'isDefault'],
  expenseCategories: ['name', 'icon', 'color', 'isDefault'],
  investmentCategories: ['name', 'icon', 'color', 'isDefault'],
  salaryRecords: [
    'salaryName',
    'employer',
    'basicSalary',
    'hra',
    'specialAllowance',
    'otherAllowances',
    'incentives',
    'bonus',
    'pf',
    'professionalTax',
    'otherDeductions',
    'totalDeductions',
    'grossSalary',
    'netSalary',
    'creditDate',
    'month',
    'year',
    'accountId',
    'credited',
    'transactionId',
    'notes',
  ],
  transactions: [
    'title',
    'type',
    'categoryId',
    'categoryName',
    'amount',
    'date',
    'paymentMethod',
    'accountId',
    'toAccountId',
    'relatedLoanId',
    'relatedEmiId',
    'relatedSipId',
    'relatedInvestmentId',
    'relatedSalaryId',
    'status',
    'recurring',
    'recurrenceDay',
    'description',
    'notes',
    'receiptName',
  ],
  loans: [
    'loanName',
    'loanType',
    'lender',
    'originalAmount',
    'outstandingPrincipal',
    'estimatedOutstandingPrincipal',
    'interestRate',
    'interestType',
    'startDate',
    'endDate',
    'tenureMonths',
    'emiAmount',
    'emiDueDay',
    'emiFrequency',
    'accountRef',
    'linkedAccountId',
    'reminderDaysBefore',
    'prepayments',
    'reconciliations',
    'notes',
  ],
  emiSchedules: [
    'loanName',
    'installmentNumber',
    'periodKey',
    'emiAmount',
    'paidAmount',
    'principalComponent',
    'interestComponent',
    'dueDate',
    'paymentDate',
    'status',
    'accountId',
    'transactionId',
    'transactionRef',
    'lateFee',
    'reminderDaysBefore',
    'notes',
  ],
  sipPlans: [
    'fundName',
    'amcName',
    'investmentType',
    'sipAmount',
    'startDate',
    'endDate',
    'frequency',
    'installmentDay',
    'totalInstallments',
    'completedInstallments',
    'nextInstallmentDate',
    'folioNumber',
    'platform',
    'linkedAccountId',
    'currentValuation',
    'valuationSource',
    'lastValuationDate',
    'reminderDaysBefore',
    'active',
    'notes',
  ],
  sipTransactions: [
    'fundName',
    'periodKey',
    'amount',
    'date',
    'nav',
    'units',
    'accountId',
    'transactionId',
    'status',
    'notes',
  ],
  investments: [
    'name',
    'category',
    'institution',
    'investedAmount',
    'currentValue',
    'valuationSource',
    'lastValuationDate',
    'purchaseDate',
    'maturityDate',
    'units',
    'purchasePrice',
    'currentPrice',
    'expectedReturn',
    'accountId',
    'notes',
  ],
  accounts: [
    'name',
    'accountType',
    'institution',
    'openingBalance',
    'accountNumberMasked',
    'creditLimit',
    'dueDay',
    'isDefault',
    'notes',
  ],
  calendarEvents: ['title', 'category', 'date', 'amount', 'status', 'recurring', 'relatedId', 'notes'],
  notifications: ['title', 'message', 'dueDate', 'read', 'relatedId'],
  budgets: ['categoryId', 'categoryName', 'monthlyLimit', 'alertThresholdPercent', 'month', 'year', 'notes'],
  financialGoals: ['name', 'category', 'targetAmount', 'currentSavedAmount', 'targetDate', 'monthlyContribution', 'notes'],
};

function clipStr(value: unknown, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value : fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function optStr(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxLen ? trimmed.slice(0, maxLen) : trimmed;
}

function safeDate10(value: unknown): string {
  if (typeof value === 'string' && value.length >= 10) {
    return value.slice(0, 10);
  }
  return getTodayIST();
}

function optDate10(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim().length >= 10) {
    return value.trim().slice(0, 10);
  }
  return undefined;
}

function nonNegNum(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return n < 0 ? 0 : n;
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
}

function optNum(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function cleanArrayOfMaps(arr: unknown, maxItems = 100): Record<string, unknown>[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .slice(0, maxItems)
    .map((item) => stripUndefined(item));
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : 'doc_1';
}

function sanitizeForFirestore(
  store: SyncableStoreName,
  uid: string,
  raw: BaseRecord & Record<string, unknown>
): Record<string, unknown> {
  const id = VALID_ID_REGEX.test(raw.id) ? raw.id : sanitizeId(raw.id);
  const clientUpdatedAt = clipStr(raw.updatedAt || new Date().toISOString(), 40, new Date().toISOString());

  const base = {
    id,
    userId: uid,
    clientUpdatedAt,
  };

  switch (store) {
    case 'profiles':
      return stripUndefined({
        ...base,
        fullName: clipStr(raw.fullName, 120, 'User') || 'User',
        email: clipStr(raw.email, 160, ''),
        phone: optStr(raw.phone, 32),
        occupation: optStr(raw.occupation, 120),
        panMasked: optStr(raw.panMasked, 20),
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        dateFormat: 'DD-MM-YYYY',
        financialYearStartMonth: 4,
      });

    case 'appSettings':
      return stripUndefined({
        ...base,
        theme: raw.theme === 'dark' ? 'dark' : 'light',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        dateFormat: 'DD-MM-YYYY',
        financialYearStartMonth: 4,
        includeEmiInExpensesReport: Boolean(raw.includeEmiInExpensesReport),
        includeSipInCashOutflow: Boolean(raw.includeSipInCashOutflow),
        browserNotificationsEnabled: Boolean(raw.browserNotificationsEnabled),
        reminder2DaysBefore: Boolean(raw.reminder2DaysBefore),
        reminder1DayBefore: Boolean(raw.reminder1DayBefore),
        reminderOnDueDate: Boolean(raw.reminderOnDueDate),
        customReminderTime: clipStr(raw.customReminderTime, 10, '09:00'),
        sampleDataLoaded: Boolean(raw.sampleDataLoaded),
        firebaseSyncMode:
          raw.firebaseSyncMode === 'firebase-cloud' || raw.firebaseSyncMode === 'firebase-env'
            ? raw.firebaseSyncMode
            : 'firebase-cloud',
      });

    case 'incomeCategories':
    case 'expenseCategories':
    case 'investmentCategories': {
      const validTypes = ['income', 'expense', 'loan', 'investment', 'bills', 'other'];
      const fallbackType =
        store === 'incomeCategories'
          ? 'income'
          : store === 'investmentCategories'
            ? 'investment'
            : 'expense';
      return stripUndefined({
        ...base,
        name: clipStr(raw.name, 80, 'Category') || 'Category',
        type: validTypes.includes(String(raw.type)) ? String(raw.type) : fallbackType,
        icon: clipStr(raw.icon, 40, 'Tag'),
        color: clipStr(raw.color, 20, '#0F766E'),
        isDefault: typeof raw.isDefault === 'boolean' ? raw.isDefault : undefined,
      });
    }

    case 'salaryRecords':
      return stripUndefined({
        ...base,
        salaryName: clipStr(raw.salaryName, 120, 'Monthly Salary') || 'Monthly Salary',
        employer: clipStr(raw.employer, 120, ''),
        basicSalary: nonNegNum(raw.basicSalary),
        hra: nonNegNum(raw.hra),
        specialAllowance: nonNegNum(raw.specialAllowance),
        otherAllowances: nonNegNum(raw.otherAllowances),
        incentives: nonNegNum(raw.incentives),
        bonus: nonNegNum(raw.bonus),
        pf: nonNegNum(raw.pf),
        professionalTax: nonNegNum(raw.professionalTax),
        otherDeductions: nonNegNum(raw.otherDeductions),
        totalDeductions: nonNegNum(raw.totalDeductions),
        grossSalary: nonNegNum(raw.grossSalary),
        netSalary: nonNegNum(raw.netSalary),
        creditDate: safeDate10(raw.creditDate),
        month: clampNum(raw.month, 1, 12, 1),
        year: clampNum(raw.year, 2000, 2100, new Date().getFullYear()),
        accountId: clipStr(raw.accountId, 128, ''),
        credited: Boolean(raw.credited),
        transactionId: optStr(raw.transactionId, 128),
        notes: optStr(raw.notes, 500),
      });

    case 'transactions': {
      const validTxTypes = ['income', 'expense', 'emi', 'sip', 'investment', 'transfer'];
      const validStatuses = ['Upcoming', 'Due Soon', 'Overdue', 'Paid', 'Partial'];
      // Note: receiptDataUrl (base64 blob) is deliberately kept local-only in IndexedDB
      return stripUndefined({
        ...base,
        title: clipStr(raw.title, 160, 'Transaction') || 'Transaction',
        type: validTxTypes.includes(String(raw.type)) ? String(raw.type) : 'expense',
        categoryId: clipStr(raw.categoryId, 128, ''),
        categoryName: clipStr(raw.categoryName, 80, 'Other'),
        amount: nonNegNum(raw.amount),
        date: safeDate10(raw.date),
        paymentMethod: clipStr(raw.paymentMethod, 40, 'UPI'),
        accountId: clipStr(raw.accountId, 128, ''),
        toAccountId: optStr(raw.toAccountId, 128),
        relatedLoanId: optStr(raw.relatedLoanId, 128),
        relatedEmiId: optStr(raw.relatedEmiId, 128),
        relatedSipId: optStr(raw.relatedSipId, 128),
        relatedInvestmentId: optStr(raw.relatedInvestmentId, 128),
        relatedSalaryId: optStr(raw.relatedSalaryId, 128),
        status: validStatuses.includes(String(raw.status)) ? String(raw.status) : 'Paid',
        recurring: Boolean(raw.recurring),
        recurrenceDay: optNum(raw.recurrenceDay),
        description: optStr(raw.description, 500),
        notes: optStr(raw.notes, 500),
        receiptName: optStr(raw.receiptName, 160),
      });
    }

    case 'loans':
      return stripUndefined({
        ...base,
        loanName: clipStr(raw.loanName, 120, 'Loan') || 'Loan',
        loanType: clipStr(raw.loanType, 40, 'Other Loan'),
        lender: clipStr(raw.lender, 120, ''),
        originalAmount: nonNegNum(raw.originalAmount),
        outstandingPrincipal: nonNegNum(raw.outstandingPrincipal),
        estimatedOutstandingPrincipal: nonNegNum(raw.estimatedOutstandingPrincipal),
        interestRate: clampNum(raw.interestRate, 0, 100, 0),
        interestType: raw.interestType === 'Fixed' ? 'Fixed' : 'Floating',
        startDate: safeDate10(raw.startDate),
        endDate: safeDate10(raw.endDate),
        tenureMonths: clampNum(raw.tenureMonths, 1, 600, 12),
        emiAmount: nonNegNum(raw.emiAmount),
        emiDueDay: clampNum(raw.emiDueDay, 1, 31, 5),
        emiFrequency: raw.emiFrequency === 'Quarterly' ? 'Quarterly' : 'Monthly',
        accountRef: optStr(raw.accountRef, 80),
        linkedAccountId: optStr(raw.linkedAccountId, 128),
        reminderDaysBefore: clampNum(raw.reminderDaysBefore, 0, 30, 2),
        prepayments: cleanArrayOfMaps(raw.prepayments, 100),
        reconciliations: cleanArrayOfMaps(raw.reconciliations, 100),
        notes: optStr(raw.notes, 500),
      });

    case 'emiSchedules': {
      const validStatuses = ['Upcoming', 'Due Soon', 'Overdue', 'Paid', 'Partial'];
      return stripUndefined({
        ...base,
        loanId: clipStr(raw.loanId, 128, ''),
        loanName: clipStr(raw.loanName, 120, 'Loan'),
        installmentNumber: nonNegNum(raw.installmentNumber, 1),
        periodKey: clipStr(raw.periodKey, 10, getTodayIST().slice(0, 7)),
        emiAmount: nonNegNum(raw.emiAmount),
        paidAmount: nonNegNum(raw.paidAmount),
        principalComponent: nonNegNum(raw.principalComponent),
        interestComponent: nonNegNum(raw.interestComponent),
        dueDate: safeDate10(raw.dueDate),
        paymentDate: optDate10(raw.paymentDate),
        status: validStatuses.includes(String(raw.status)) ? String(raw.status) : 'Upcoming',
        accountId: optStr(raw.accountId, 128),
        transactionId: optStr(raw.transactionId, 128),
        transactionRef: optStr(raw.transactionRef, 80),
        lateFee: nonNegNum(raw.lateFee),
        reminderDaysBefore: clampNum(raw.reminderDaysBefore, 0, 30, 2),
        notes: optStr(raw.notes, 500),
      });
    }

    case 'sipPlans': {
      const validFreq = ['Monthly', 'Weekly', 'Quarterly'];
      return stripUndefined({
        ...base,
        fundName: clipStr(raw.fundName, 160, 'SIP Plan') || 'SIP Plan',
        amcName: clipStr(raw.amcName, 120, ''),
        investmentType: clipStr(raw.investmentType, 80, 'Equity Mutual Fund'),
        sipAmount: nonNegNum(raw.sipAmount),
        startDate: safeDate10(raw.startDate),
        endDate: optDate10(raw.endDate),
        frequency: validFreq.includes(String(raw.frequency)) ? String(raw.frequency) : 'Monthly',
        installmentDay: clampNum(raw.installmentDay, 1, 31, 5),
        totalInstallments: Math.max(1, nonNegNum(raw.totalInstallments, 12)),
        completedInstallments: nonNegNum(raw.completedInstallments),
        nextInstallmentDate: safeDate10(raw.nextInstallmentDate),
        folioNumber: optStr(raw.folioNumber, 60),
        platform: clipStr(raw.platform, 80, ''),
        linkedAccountId: optStr(raw.linkedAccountId, 128),
        currentValuation: nonNegNum(raw.currentValuation),
        valuationSource: raw.valuationSource === 'Imported' ? 'Imported' : 'Manual',
        lastValuationDate: optDate10(raw.lastValuationDate),
        reminderDaysBefore: clampNum(raw.reminderDaysBefore, 0, 30, 2),
        active: Boolean(raw.active),
        notes: optStr(raw.notes, 500),
      });
    }

    case 'sipTransactions': {
      const validStatuses = ['Paid', 'Skipped', 'Missed'];
      return stripUndefined({
        ...base,
        sipId: clipStr(raw.sipId, 128, ''),
        fundName: clipStr(raw.fundName, 160, 'SIP'),
        periodKey: clipStr(raw.periodKey, 10, getTodayIST().slice(0, 7)),
        amount: nonNegNum(raw.amount),
        date: safeDate10(raw.date),
        nav: optNum(raw.nav),
        units: optNum(raw.units),
        accountId: optStr(raw.accountId, 128),
        transactionId: optStr(raw.transactionId, 128),
        status: validStatuses.includes(String(raw.status)) ? String(raw.status) : 'Paid',
        notes: optStr(raw.notes, 500),
      });
    }

    case 'investments':
      return stripUndefined({
        ...base,
        name: clipStr(raw.name, 160, 'Investment') || 'Investment',
        category: clipStr(raw.category, 40, 'Other Investments'),
        institution: clipStr(raw.institution, 120, ''),
        investedAmount: nonNegNum(raw.investedAmount),
        currentValue: nonNegNum(raw.currentValue),
        valuationSource: raw.valuationSource === 'External' ? 'External' : 'Manual',
        lastValuationDate: safeDate10(raw.lastValuationDate),
        purchaseDate: safeDate10(raw.purchaseDate),
        maturityDate: optDate10(raw.maturityDate),
        units: optNum(raw.units),
        purchasePrice: optNum(raw.purchasePrice),
        currentPrice: optNum(raw.currentPrice),
        expectedReturn: optNum(raw.expectedReturn),
        accountId: optStr(raw.accountId, 128),
        notes: optStr(raw.notes, 500),
      });

    case 'accounts':
      return stripUndefined({
        ...base,
        name: clipStr(raw.name, 120, 'Account') || 'Account',
        accountType: clipStr(raw.accountType, 40, 'Savings Account'),
        institution: optStr(raw.institution, 120),
        openingBalance:
          typeof raw.openingBalance === 'number' && Number.isFinite(raw.openingBalance)
            ? raw.openingBalance
            : 0,
        accountNumberMasked: optStr(raw.accountNumberMasked, 32),
        creditLimit: optNum(raw.creditLimit),
        dueDay: optNum(raw.dueDay),
        isDefault: typeof raw.isDefault === 'boolean' ? raw.isDefault : undefined,
        notes: optStr(raw.notes, 500),
      });

    case 'calendarEvents': {
      const validStatuses = ['Upcoming', 'Due Soon', 'Overdue', 'Paid', 'Partial'];
      return stripUndefined({
        ...base,
        title: clipStr(raw.title, 160, 'Event') || 'Event',
        category: clipStr(raw.category, 40, 'Custom'),
        date: safeDate10(raw.date),
        amount: optNum(raw.amount),
        status:
          typeof raw.status === 'string' && validStatuses.includes(raw.status)
            ? raw.status
            : undefined,
        recurring: typeof raw.recurring === 'boolean' ? raw.recurring : undefined,
        relatedId: optStr(raw.relatedId, 128),
        notes: optStr(raw.notes, 500),
      });
    }

    case 'notifications': {
      const validTypes = ['EMI', 'SIP', 'Bill', 'Insurance', 'Salary', 'Maturity', 'Budget', 'System'];
      return stripUndefined({
        ...base,
        dedupeKey: clipStr(raw.dedupeKey, 160, id),
        title: clipStr(raw.title, 160, 'Reminder'),
        message: clipStr(raw.message, 500, ''),
        type: validTypes.includes(String(raw.type)) ? String(raw.type) : 'System',
        dueDate: optDate10(raw.dueDate),
        read: Boolean(raw.read),
        relatedId: optStr(raw.relatedId, 128),
      });
    }

    case 'budgets':
      return stripUndefined({
        ...base,
        categoryId: clipStr(raw.categoryId, 128, ''),
        categoryName: clipStr(raw.categoryName, 80, 'Category'),
        monthlyLimit: nonNegNum(raw.monthlyLimit),
        alertThresholdPercent: clampNum(raw.alertThresholdPercent, 1, 100, 80),
        month: optNum(raw.month),
        year: optNum(raw.year),
        notes: optStr(raw.notes, 500),
      });

    case 'financialGoals':
      return stripUndefined({
        ...base,
        name: clipStr(raw.name, 140, 'Goal') || 'Goal',
        category: clipStr(raw.category, 80, 'Savings'),
        targetAmount: nonNegNum(raw.targetAmount),
        currentSavedAmount: nonNegNum(raw.currentSavedAmount),
        targetDate: safeDate10(raw.targetDate),
        monthlyContribution: nonNegNum(raw.monthlyContribution),
        notes: optStr(raw.notes, 500),
      });
  }
}

function timestampToIso(val: unknown, fallback: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return fallback;
}

function deserializeFromFirestore(
  data: Record<string, unknown>,
  localRecord?: BaseRecord & Record<string, unknown>
): BaseRecord & Record<string, unknown> {
  const nowIso = new Date().toISOString();
  const clientUpdatedAt =
    typeof data.clientUpdatedAt === 'string' && data.clientUpdatedAt.length > 0
      ? data.clientUpdatedAt
      : timestampToIso(data.updatedAt, nowIso);
  const createdAt = timestampToIso(data.createdAt, localRecord?.createdAt ?? clientUpdatedAt);

  const result: Record<string, unknown> = { ...data };
  delete result.clientUpdatedAt;
  result.createdAt = createdAt;
  result.updatedAt = clientUpdatedAt;

  // Preserve local-only base64 receipt attachment in IndexedDB
  if (localRecord && typeof (localRecord as unknown as TransactionRecord).receiptDataUrl === 'string') {
    result.receiptDataUrl = (localRecord as unknown as TransactionRecord).receiptDataUrl;
  }

  return result as BaseRecord & Record<string, unknown>;
}

async function upsertDocToFirestore(
  uid: string,
  store: SyncableStoreName,
  record: BaseRecord & Record<string, unknown>,
  knownRemoteData?: Record<string, unknown> | null
): Promise<void> {
  const sanitized = sanitizeForFirestore(store, uid, record);
  const docId = String(sanitized.id);
  const path = `users/${uid}/${store}/${docId}`;
  const docRef = doc(db, 'users', uid, store, docId);

  let existingData: Record<string, unknown> | null | undefined = knownRemoteData;
  if (existingData === undefined) {
    try {
      const snap = await getDoc(docRef);
      existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  if (!existingData) {
    try {
      await setDoc(docRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    const allowedMutable = MUTABLE_KEYS[store];
    const updatePayload: Record<string, unknown> = {
      clientUpdatedAt: sanitized.clientUpdatedAt,
      updatedAt: serverTimestamp(),
    };
    for (const key of allowedMutable) {
      if (sanitized[key] !== undefined) {
        updatePayload[key] = sanitized[key];
      } else if (key in existingData) {
        updatePayload[key] = deleteField();
      }
    }
    try {
      await updateDoc(docRef, updatePayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

async function deleteDocFromFirestore(
  uid: string,
  store: SyncableStoreName,
  recordId: string
): Promise<void> {
  const docId = VALID_ID_REGEX.test(recordId) ? recordId : sanitizeId(recordId);
  const path = `users/${uid}/${store}/${docId}`;
  const docRef = doc(db, 'users', uid, store, docId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function pushOutboxToFirestore(uid: string): Promise<{ flushed: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const queued = await getOutboxForUser(uid);
    return { flushed: 0, remaining: queued.length };
  }

  const outbox = await getOutboxForUser(uid);
  if (outbox.length === 0) {
    return { flushed: 0, remaining: 0 };
  }

  const completedIds: string[] = [];
  for (const item of outbox) {
    if (item.op === 'delete') {
      await deleteDocFromFirestore(uid, item.store, item.recordId);
      completedIds.push(item.id);
    } else {
      const localRecord = await getRecordById<BaseRecord & Record<string, unknown>>(
        item.store,
        item.recordId
      );
      if (localRecord) {
        await upsertDocToFirestore(uid, item.store, localRecord);
      } else {
        await deleteDocFromFirestore(uid, item.store, item.recordId);
      }
      completedIds.push(item.id);
    }
  }

  await removeOutboxItems(completedIds);
  const remaining = (await getOutboxForUser(uid)).length;
  return { flushed: completedIds.length, remaining };
}

export interface FullSyncResult {
  pulledCount: number;
  pushedCount: number;
  totalCloudDocs: number;
  syncedAt: string;
}

export async function syncAllWithFirestore(uid: string): Promise<FullSyncResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Device is offline. Changes are queued locally and will sync when back online.');
  }

  // Step 1: Push any pending local offline edits/deletes before pulling
  const outboxRes = await pushOutboxToFirestore(uid);
  let pushedCount = outboxRes.flushed;
  let pulledCount = 0;
  let totalCloudDocs = 0;

  // Step 2: Pull each of the 17 user-scoped collections with bounded queries
  for (const store of USER_DATA_STORES) {
    const colPath = `users/${uid}/${store}`;
    let remoteMap = new Map<string, Record<string, unknown>>();
    try {
      const q = query(
        collection(db, 'users', uid, store),
        where('userId', '==', uid),
        limit(MAX_QUERY_LIMIT)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        remoteMap.set(docSnap.id, docSnap.data() as Record<string, unknown>);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }

    totalCloudDocs += remoteMap.size;

    const localRecords = await getAllForUser<BaseRecord & Record<string, unknown>>(store, uid);
    const localMap = new Map<string, BaseRecord & Record<string, unknown>>();
    for (const rec of localRecords) {
      localMap.set(rec.id, rec);
    }

    const toPutLocally: (BaseRecord & Record<string, unknown>)[] = [];

    // Reconcile remote -> local and resolve conflicts by timestamp
    for (const [docId, remoteRaw] of remoteMap.entries()) {
      const localRec = localMap.get(docId);
      const remoteRec = deserializeFromFirestore(remoteRaw, localRec);
      const remoteMs = Date.parse(remoteRec.updatedAt) || 0;

      if (!localRec) {
        toPutLocally.push(remoteRec);
        pulledCount += 1;
      } else {
        const localMs = Date.parse(localRec.updatedAt) || 0;
        if (remoteMs > localMs) {
          toPutLocally.push(remoteRec);
          pulledCount += 1;
        } else if (localMs > remoteMs) {
          await upsertDocToFirestore(uid, store, localRec, remoteRaw);
          pushedCount += 1;
        }
      }
    }

    // Upload any local-only records that do not yet exist in Firestore
    for (const [localId, localRec] of localMap.entries()) {
      if (!remoteMap.has(localId)) {
        await upsertDocToFirestore(uid, store, localRec, null);
        pushedCount += 1;
        totalCloudDocs += 1;
      }
    }

    if (toPutLocally.length > 0) {
      await putManyRecords(store, toPutLocally);
    }
  }

  return {
    pulledCount,
    pushedCount,
    totalCloudDocs,
    syncedAt: new Date().toISOString(),
  };
}

export async function deleteAllCloudDataForUser(uid: string): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  for (const store of USER_DATA_STORES) {
    const colPath = `users/${uid}/${store}`;
    try {
      const q = query(
        collection(db, 'users', uid, store),
        where('userId', '==', uid),
        limit(MAX_QUERY_LIMIT)
      );
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        await deleteDocFromFirestore(uid, store, docSnap.id);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  }
}

export async function replaceCloudDataWithLocal(uid: string): Promise<void> {
  await deleteAllCloudDataForUser(uid);
  for (const store of USER_DATA_STORES) {
    const localRecords = await getAllForUser<BaseRecord & Record<string, unknown>>(store, uid);
    for (const rec of localRecords) {
      await upsertDocToFirestore(uid, store, rec, null);
    }
  }
}
