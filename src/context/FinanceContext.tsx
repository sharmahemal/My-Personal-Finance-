import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearAllUserData,
  deleteRecord,
  exportUserBundle,
  findUserByEmail,
  generateId,
  getAllForUser,
  getUserById,
  hashPassword,
  importUserBundle,
  putManyRecords,
  putRecord,
  StoreName,
} from '../db/indexedDb';
import { initializeBaseDefaultsForUser, seedSampleFinanceData } from '../db/seedData';
import {
  AccountRecord,
  AppSettingsRecord,
  BudgetRecord,
  CalendarEventRecord,
  CategoryGroup,
  CategoryItem,
  CompleteFinanceBundle,
  EmiScheduleRecord,
  FinancialGoalRecord,
  InvestmentRecord,
  LoanPrepayment,
  LoanReconciliation,
  LoanRecord,
  LocalUser,
  NavPage,
  NotificationRecord,
  PaymentStatus,
  SalaryRecord,
  SipPlanRecord,
  SipTransactionRecord,
  ToastMessage,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import {
  addMonthsSafe,
  buildSafeDate,
  diffDays,
  formatDateIN,
  getCurrentMonthYearIST,
  getMonthKey,
  getTodayIST,
} from '../utils/date';
import { calculateAccountBalance, formatINR, generateLoanAmortization } from '../utils/finance';
import { ConfirmDialog, ToastContainer } from '../components/ui/CommonUI';

const SESSION_KEY = 'mfm_active_user_id';
const DEMO_USER_ID = 'local_demo_user';

interface ConfirmConfig {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface FinanceContextValue {
  // Navigation & Global Filters
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  selectedMonth: number;
  selectedYear: number;
  setSelectedMonth: (m: number) => void;
  setSelectedYear: (y: number) => void;

  // Auth & Loading
  loading: boolean;
  currentUser: LocalUser | null;
  profile: UserProfile | null;
  settings: AppSettingsRecord | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (displayName: string, email: string, password: string, withSampleData: boolean) => Promise<void>;
  continueAsDemo: () => Promise<void>;
  signOut: () => void;
  deleteCurrentAccount: () => Promise<void>;

  // Collections
  salaryRecords: SalaryRecord[];
  incomeCategories: CategoryItem[];
  expenseCategories: CategoryItem[];
  investmentCategories: CategoryItem[];
  allCategories: CategoryItem[];
  transactions: TransactionRecord[];
  loans: LoanRecord[];
  emiSchedules: EmiScheduleRecord[];
  sipPlans: SipPlanRecord[];
  sipTransactions: SipTransactionRecord[];
  investments: InvestmentRecord[];
  accounts: AccountRecord[];
  accountBalances: Record<string, number>;
  calendarEvents: CalendarEventRecord[];
  notifications: NotificationRecord[];
  unreadNotificationsCount: number;
  budgets: BudgetRecord[];
  financialGoals: FinancialGoalRecord[];

  // Theme & Settings
  theme: 'light' | 'dark';
  toggleTheme: () => Promise<void>;
  updateSettings: (patch: Partial<AppSettingsRecord>) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;

  // CRUD Actions
  saveTransaction: (tx: Omit<TransactionRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<TransactionRecord>;
  deleteTransaction: (id: string) => Promise<void>;
  saveSalary: (sal: Omit<SalaryRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteSalary: (id: string) => Promise<void>;
  saveLoan: (loan: Omit<LoanRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteLoan: (id: string) => Promise<void>;
  addLoanPrepayment: (loanId: string, prepay: Omit<LoanPrepayment, 'id'>) => Promise<void>;
  reconcileLoanBalance: (loanId: string, rec: Omit<LoanReconciliation, 'id'>) => Promise<void>;
  generateEmisForMonth: (month: number, year: number) => Promise<number>;
  saveEmi: (emi: Omit<EmiScheduleRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  updateEmiPaymentStatus: (
    emiId: string,
    status: PaymentStatus,
    details?: { paidAmount?: number; paymentDate?: string; accountId?: string; transactionRef?: string; lateFee?: number; notes?: string }
  ) => Promise<void>;
  deleteEmi: (id: string) => Promise<void>;
  saveSipPlan: (sip: Omit<SipPlanRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteSipPlan: (id: string) => Promise<void>;
  recordSipInstallment: (input: {
    sipId: string;
    date: string;
    amount: number;
    nav?: number;
    units?: number;
    accountId?: string;
    status: 'Paid' | 'Skipped' | 'Missed';
    notes?: string;
  }) => Promise<void>;
  deleteSipTransaction: (id: string) => Promise<void>;
  saveInvestment: (inv: Omit<InvestmentRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteInvestment: (id: string) => Promise<void>;
  saveAccount: (acc: Omit<AccountRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  recordTransfer: (input: { fromAccountId: string; toAccountId: string; amount: number; date: string; title: string; notes?: string }) => Promise<void>;
  saveCalendarEvent: (ev: Omit<CalendarEventRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteCalendarEvent: (id: string) => Promise<void>;
  saveBudget: (b: Omit<BudgetRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  saveGoal: (g: Omit<FinancialGoalRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  saveCategory: (cat: Omit<CategoryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteCategory: (cat: CategoryItem, reassignToCategoryId?: string) => Promise<{ blocked: boolean; count: number }>;
  markNotificationRead: (id: string, read?: boolean) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  runNotificationScan: (triggerBrowserPush?: boolean) => Promise<number>;

  // Data Backup & Sample Data
  loadSampleDataset: () => Promise<void>;
  clearSampleAndAllData: () => Promise<void>;
  exportJSONBackup: () => Promise<void>;
  restoreJSONBackup: (jsonText: string) => Promise<void>;

  // UI Utilities
  notify: (type: ToastMessage['type'], title: string, description?: string) => void;
  confirmAction: (config: ConfirmConfig) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function categoryStoreForType(type: CategoryGroup): StoreName {
  if (type === 'income') return 'incomeCategories';
  if (type === 'investment') return 'investmentCategories';
  return 'expenseCategories';
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { month: initM, year: initY } = getCurrentMonthYearIST();
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<number>(initM);
  const [selectedYear, setSelectedYear] = useState<number>(initY);
  const [loading, setLoading] = useState(true);

  const [currentUser, setCurrentUser] = useState<LocalUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettingsRecord | null>(null);
  const [salaryRecords, setSalaryRecords] = useState<SalaryRecord[]>([]);
  const [incomeCategories, setIncomeCategories] = useState<CategoryItem[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<CategoryItem[]>([]);
  const [investmentCategories, setInvestmentCategories] = useState<CategoryItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loans, setLoans] = useState<LoanRecord[]>([]);
  const [emiSchedules, setEmiSchedules] = useState<EmiScheduleRecord[]>([]);
  const [sipPlans, setSipPlans] = useState<SipPlanRecord[]>([]);
  const [sipTransactions, setSipTransactions] = useState<SipTransactionRecord[]>([]);
  const [investments, setInvestments] = useState<InvestmentRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [financialGoals, setFinancialGoals] = useState<FinancialGoalRecord[]>([]);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmConfig | null>(null);

  const notify = useCallback((type: ToastMessage['type'], title: string, description?: string) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const confirmAction = useCallback((config: ConfirmConfig) => {
    setConfirmState(config);
  }, []);

  const theme: 'light' | 'dark' = settings?.theme ?? 'light';

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const hydrateUserData = useCallback(async (uid: string) => {
    const [
      profiles,
      settingsList,
      sal,
      incCats,
      expCats,
      invCats,
      txs,
      lns,
      emis,
      sips,
      sipTxs,
      invs,
      accs,
      cals,
      notifs,
      bgts,
      gls,
    ] = await Promise.all([
      getAllForUser<UserProfile>('profiles', uid),
      getAllForUser<AppSettingsRecord>('appSettings', uid),
      getAllForUser<SalaryRecord>('salaryRecords', uid),
      getAllForUser<CategoryItem>('incomeCategories', uid),
      getAllForUser<CategoryItem>('expenseCategories', uid),
      getAllForUser<CategoryItem>('investmentCategories', uid),
      getAllForUser<TransactionRecord>('transactions', uid),
      getAllForUser<LoanRecord>('loans', uid),
      getAllForUser<EmiScheduleRecord>('emiSchedules', uid),
      getAllForUser<SipPlanRecord>('sipPlans', uid),
      getAllForUser<SipTransactionRecord>('sipTransactions', uid),
      getAllForUser<InvestmentRecord>('investments', uid),
      getAllForUser<AccountRecord>('accounts', uid),
      getAllForUser<CalendarEventRecord>('calendarEvents', uid),
      getAllForUser<NotificationRecord>('notifications', uid),
      getAllForUser<BudgetRecord>('budgets', uid),
      getAllForUser<FinancialGoalRecord>('financialGoals', uid),
    ]);

    setProfile(profiles[0] ?? null);
    setSettings(settingsList[0] ?? null);
    setSalaryRecords(sal.sort((a, b) => b.year - a.year || b.month - a.month));
    setIncomeCategories(incCats);
    setExpenseCategories(expCats);
    setInvestmentCategories(invCats);
    setTransactions(txs.sort((a, b) => b.date.localeCompare(a.date)));
    setLoans(lns);
    setEmiSchedules(emis.sort((a, b) => b.dueDate.localeCompare(a.dueDate)));
    setSipPlans(sips);
    setSipTransactions(sipTxs.sort((a, b) => b.date.localeCompare(a.date)));
    setInvestments(invs);
    setAccounts(accs);
    setCalendarEvents(cals.sort((a, b) => a.date.localeCompare(b.date)));
    setNotifications(notifs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setBudgets(bgts);
    setFinancialGoals(gls);
  }, []);

  const ensureDemoUserAndEnter = useCallback(async () => {
    let demoUser = await getUserById(DEMO_USER_ID);
    if (!demoUser) {
      const now = new Date().toISOString();
      const salt = generateId('salt');
      const passwordHash = await hashPassword('demo1234', salt);
      demoUser = {
        id: DEMO_USER_ID,
        userId: DEMO_USER_ID,
        email: 'demo@myfinancemanager.local',
        displayName: 'Aarav Sharma',
        passwordHash,
        salt,
        isDemo: true,
        createdAt: now,
        updatedAt: now,
      };
      await putRecord('users', demoUser);
      await seedSampleFinanceData(DEMO_USER_ID, demoUser.displayName, demoUser.email);
    }
    localStorage.setItem(SESSION_KEY, demoUser.id);
    setCurrentUser(demoUser);
    await hydrateUserData(demoUser.id);
  }, [hydrateUserData]);

  // Boot session from IndexedDB
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const storedUid = localStorage.getItem(SESSION_KEY);
        if (storedUid === '__SIGNED_OUT__') {
          if (active) setCurrentUser(null);
        } else if (storedUid) {
          const u = await getUserById(storedUid);
          if (u && active) {
            setCurrentUser(u);
            await hydrateUserData(u.id);
          } else if (active) {
            await ensureDemoUserAndEnter();
          }
        } else if (active) {
          await ensureDemoUserAndEnter();
        }
      } catch (err) {
        console.error('Failed to initialize IndexedDB workspace:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [ensureDemoUserAndEnter, hydrateUserData]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const user = await findUserByEmail(email);
      if (!user) throw new Error('No local account found for this email address.');
      const hash = await hashPassword(password, user.salt);
      if (hash !== user.passwordHash) throw new Error('Incorrect password. Please try again.');
      localStorage.setItem(SESSION_KEY, user.id);
      setCurrentUser(user);
      await hydrateUserData(user.id);
      setActivePage('dashboard');
      notify('success', `Welcome back, ${user.displayName}`);
    },
    [hydrateUserData, notify]
  );

  const signUp = useCallback(
    async (displayName: string, email: string, password: string, withSampleData: boolean) => {
      const normalized = email.trim().toLowerCase();
      const existing = await findUserByEmail(normalized);
      if (existing) throw new Error('An account with this email already exists on this device.');
      const now = new Date().toISOString();
      const id = generateId('usr');
      const salt = generateId('salt');
      const passwordHash = await hashPassword(password, salt);
      const user: LocalUser = {
        id,
        userId: id,
        email: normalized,
        displayName: displayName.trim(),
        passwordHash,
        salt,
        createdAt: now,
        updatedAt: now,
      };
      await putRecord('users', user);
      if (withSampleData) {
        await seedSampleFinanceData(id, user.displayName, user.email);
      } else {
        await initializeBaseDefaultsForUser(id, user.displayName, user.email);
      }
      localStorage.setItem(SESSION_KEY, id);
      setCurrentUser(user);
      await hydrateUserData(id);
      setActivePage('dashboard');
      notify('success', 'Local workspace created', 'Your data is stored privately in IndexedDB.');
    },
    [hydrateUserData, notify]
  );

  const continueAsDemo = useCallback(async () => {
    setLoading(true);
    try {
      await ensureDemoUserAndEnter();
      setActivePage('dashboard');
      notify('info', 'Demo workspace active', 'You can clear sample data anytime in Settings.');
    } finally {
      setLoading(false);
    }
  }, [ensureDemoUserAndEnter, notify]);

  const signOut = useCallback(() => {
    localStorage.setItem(SESSION_KEY, '__SIGNED_OUT__');
    setCurrentUser(null);
    notify('info', 'Signed out');
  }, [notify]);

  const deleteCurrentAccount = useCallback(async () => {
    if (!currentUser) return;
    await clearAllUserData(currentUser.id, true);
    localStorage.setItem(SESSION_KEY, '__SIGNED_OUT__');
    setCurrentUser(null);
    notify('success', 'Account and all local financial data deleted');
  }, [currentUser, notify]);

  const requireUid = () => {
    if (!currentUser) throw new Error('No active user session.');
    return currentUser.id;
  };

  const updateSettings = useCallback(
    async (patch: Partial<AppSettingsRecord>) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const base: AppSettingsRecord = settings ?? {
        id: `settings_${uid}`,
        userId: uid,
        theme: 'light',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        dateFormat: 'DD-MM-YYYY',
        financialYearStartMonth: 4,
        includeEmiInExpensesReport: false,
        includeSipInCashOutflow: true,
        browserNotificationsEnabled: false,
        reminder2DaysBefore: true,
        reminder1DayBefore: true,
        reminderOnDueDate: true,
        customReminderTime: '09:00',
        sampleDataLoaded: false,
        firebaseSyncMode: 'local-only',
        createdAt: now,
        updatedAt: now,
      };
      const updated: AppSettingsRecord = { ...base, ...patch, updatedAt: now };
      await putRecord('appSettings', updated);
      setSettings(updated);
    },
    [currentUser, settings]
  );

  const toggleTheme = useCallback(async () => {
    await updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });
  }, [theme, updateSettings]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const base: UserProfile = profile ?? {
        id: `profile_${uid}`,
        userId: uid,
        fullName: currentUser?.displayName ?? 'User',
        email: currentUser?.email ?? '',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        dateFormat: 'DD-MM-YYYY',
        financialYearStartMonth: 4,
        createdAt: now,
        updatedAt: now,
      };
      const updated: UserProfile = { ...base, ...patch, updatedAt: now };
      await putRecord('profiles', updated);
      setProfile(updated);
      notify('success', 'Profile updated');
    },
    [currentUser, profile, notify]
  );

  // Transactions CRUD
  const saveTransaction = useCallback(
    async (input: Omit<TransactionRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? transactions.find((t) => t.id === input.id) : undefined;
      const record: TransactionRecord = {
        ...input,
        id: existing?.id ?? generateId('tx'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('transactions', record);
      setTransactions((prev) =>
        [record, ...prev.filter((t) => t.id !== record.id)].sort((a, b) => b.date.localeCompare(a.date))
      );
      return record;
    },
    [currentUser, transactions]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      await deleteRecord('transactions', id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      notify('success', 'Transaction deleted');
    },
    [notify]
  );

  // Salary CRUD
  const saveSalary = useCallback(
    async (input: Omit<SalaryRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? salaryRecords.find((s) => s.id === input.id) : undefined;
      const salId = existing?.id ?? generateId('sal');

      let txId = existing?.transactionId;
      if (input.credited) {
        const periodKey = getMonthKey(input.year, input.month);
        const linkedTx = await saveTransaction({
          id: txId,
          title: `${input.salaryName} (${periodKey})`,
          type: 'income',
          categoryId: incomeCategories.find((c) => c.name === 'Salary')?.id ?? 'inc_cat_1',
          categoryName: 'Salary',
          amount: input.netSalary,
          date: input.creditDate,
          paymentMethod: 'Bank Transfer',
          accountId: input.accountId || accounts[0]?.id || 'acc_salary',
          relatedSalaryId: salId,
          status: 'Paid',
          recurring: true,
          recurrenceDay: Number(input.creditDate.slice(8, 10)) || 1,
          notes: input.notes,
        });
        txId = linkedTx.id;
      } else if (txId) {
        await deleteRecord('transactions', txId);
        setTransactions((prev) => prev.filter((t) => t.id !== txId));
        txId = undefined;
      }

      const record: SalaryRecord = {
        ...input,
        id: salId,
        userId: uid,
        transactionId: txId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('salaryRecords', record);
      setSalaryRecords((prev) =>
        [record, ...prev.filter((s) => s.id !== record.id)].sort((a, b) => b.year - a.year || b.month - a.month)
      );
      notify('success', existing ? 'Salary record updated' : 'Salary record saved');
    },
    [currentUser, salaryRecords, saveTransaction, incomeCategories, accounts, notify]
  );

  const deleteSalary = useCallback(
    async (id: string) => {
      const target = salaryRecords.find((s) => s.id === id);
      await deleteRecord('salaryRecords', id);
      if (target?.transactionId) {
        await deleteRecord('transactions', target.transactionId);
        setTransactions((prev) => prev.filter((t) => t.id !== target.transactionId));
      }
      setSalaryRecords((prev) => prev.filter((s) => s.id !== id));
      notify('success', 'Salary record deleted');
    },
    [salaryRecords, notify]
  );

  // Loans CRUD
  const saveLoan = useCallback(
    async (input: Omit<LoanRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? loans.find((l) => l.id === input.id) : undefined;
      const amort = generateLoanAmortization(input, getTodayIST());
      const record: LoanRecord = {
        ...input,
        estimatedOutstandingPrincipal: amort.estimatedCurrentPrincipal,
        id: existing?.id ?? generateId('loan'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('loans', record);
      setLoans((prev) => [record, ...prev.filter((l) => l.id !== record.id)]);
      notify('success', existing ? 'Loan updated' : 'Loan added');
    },
    [currentUser, loans, notify]
  );

  const deleteLoan = useCallback(
    async (id: string) => {
      await deleteRecord('loans', id);
      setLoans((prev) => prev.filter((l) => l.id !== id));
      notify('success', 'Loan deleted');
    },
    [notify]
  );

  const addLoanPrepayment = useCallback(
    async (loanId: string, prepay: Omit<LoanPrepayment, 'id'>) => {
      const loan = loans.find((l) => l.id === loanId);
      if (!loan) return;
      const newPrepay: LoanPrepayment = { ...prepay, id: generateId('pre') };
      const updatedPrepayments = [...(loan.prepayments ?? []), newPrepay];
      const nextPrincipal = Math.max(0, loan.outstandingPrincipal - prepay.amount);
      const amort = generateLoanAmortization({ ...loan, prepayments: updatedPrepayments }, getTodayIST());
      const updated: LoanRecord = {
        ...loan,
        prepayments: updatedPrepayments,
        outstandingPrincipal: nextPrincipal,
        estimatedOutstandingPrincipal: amort.estimatedCurrentPrincipal,
        updatedAt: new Date().toISOString(),
      };
      await putRecord('loans', updated);
      setLoans((prev) => prev.map((l) => (l.id === loanId ? updated : l)));

      if (prepay.accountId) {
        await saveTransaction({
          title: `Principal Prepayment — ${loan.loanName}`,
          type: 'emi',
          categoryId: expenseCategories.find((c) => c.name === 'EMI')?.id ?? 'exp_cat_16',
          categoryName: 'EMI',
          amount: prepay.amount,
          date: prepay.date,
          paymentMethod: 'Bank Transfer',
          accountId: prepay.accountId,
          relatedLoanId: loan.id,
          status: 'Paid',
          recurring: false,
          notes: prepay.notes ?? 'Extra principal prepayment',
        });
      }
      notify('success', 'Principal prepayment recorded');
    },
    [loans, saveTransaction, expenseCategories, notify]
  );

  const reconcileLoanBalance = useCallback(
    async (loanId: string, rec: Omit<LoanReconciliation, 'id'>) => {
      const loan = loans.find((l) => l.id === loanId);
      if (!loan) return;
      const newRec: LoanReconciliation = { ...rec, id: generateId('rec') };
      const updated: LoanRecord = {
        ...loan,
        outstandingPrincipal: rec.lenderBalance,
        reconciliations: [...(loan.reconciliations ?? []), newRec],
        updatedAt: new Date().toISOString(),
      };
      await putRecord('loans', updated);
      setLoans((prev) => prev.map((l) => (l.id === loanId ? updated : l)));
      notify('success', 'Loan balance reconciled with lender statement');
    },
    [loans, notify]
  );

  // EMI Management
  const generateEmisForMonth = useCallback(
    async (month: number, year: number): Promise<number> => {
      const uid = requireUid();
      const periodKey = getMonthKey(year, month);
      const now = new Date().toISOString();
      const created: EmiScheduleRecord[] = [];

      for (const loan of loans) {
        if (loan.outstandingPrincipal <= 0) continue;
        // Duplicate prevention: unique per loan + periodKey
        const exists = emiSchedules.some((e) => e.loanId === loan.id && e.periodKey === periodKey);
        if (exists) continue;

        const dueDate = buildSafeDate(year, month, loan.emiDueDay);
        const monthlyRate = loan.interestRate / 12 / 100;
        const interestComp = Math.round(loan.outstandingPrincipal * monthlyRate);
        const principalComp = Math.max(0, loan.emiAmount - interestComp);
        const priorCount = emiSchedules.filter((e) => e.loanId === loan.id).length;

        created.push({
          id: `emi_${loan.id}_${periodKey}`,
          userId: uid,
          loanId: loan.id,
          loanName: loan.loanName,
          installmentNumber: priorCount + 1,
          periodKey,
          emiAmount: loan.emiAmount,
          paidAmount: 0,
          principalComponent: principalComp,
          interestComponent: interestComp,
          dueDate,
          status: diffDays(dueDate) < 0 ? 'Overdue' : diffDays(dueDate) <= 5 ? 'Due Soon' : 'Upcoming',
          accountId: loan.linkedAccountId ?? accounts[0]?.id,
          lateFee: 0,
          reminderDaysBefore: loan.reminderDaysBefore ?? 2,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (created.length > 0) {
        await putManyRecords('emiSchedules', created);
        setEmiSchedules((prev) =>
          [...created, ...prev].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
        );
        notify('success', `Generated ${created.length} EMI entr${created.length === 1 ? 'y' : 'ies'} for ${periodKey}`);
      } else {
        notify('info', `All active loan EMIs for ${periodKey} already exist`);
      }
      return created.length;
    },
    [currentUser, loans, emiSchedules, accounts, notify]
  );

  const saveEmi = useCallback(
    async (input: Omit<EmiScheduleRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? emiSchedules.find((e) => e.id === input.id) : undefined;
      if (!existing) {
        const dup = emiSchedules.find((e) => e.loanId === input.loanId && e.periodKey === input.periodKey);
        if (dup) {
          throw new Error(`An EMI entry for ${input.loanName} in ${input.periodKey} already exists.`);
        }
      }
      const record: EmiScheduleRecord = {
        ...input,
        id: existing?.id ?? `emi_${input.loanId}_${input.periodKey}`,
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('emiSchedules', record);
      setEmiSchedules((prev) =>
        [record, ...prev.filter((e) => e.id !== record.id)].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
      );
      notify('success', existing ? 'EMI entry updated' : 'EMI entry created');
    },
    [currentUser, emiSchedules, notify]
  );

  /**
   * Per spec §7: Do NOT arbitrarily mutate lender-reconciled loan balances merely because an EMI is toggled paid.
   * Instead, record the actual EMI cashflow transaction and recalculate `estimatedOutstandingPrincipal` via amortization rules.
   */
  const updateEmiPaymentStatus = useCallback(
    async (
      emiId: string,
      status: PaymentStatus,
      details?: {
        paidAmount?: number;
        paymentDate?: string;
        accountId?: string;
        transactionRef?: string;
        lateFee?: number;
        notes?: string;
      }
    ) => {
      const emi = emiSchedules.find((e) => e.id === emiId);
      if (!emi) return;
      const now = new Date().toISOString();
      const lateFee = details?.lateFee ?? emi.lateFee ?? 0;
      const paidAmount =
        status === 'Paid'
          ? details?.paidAmount ?? emi.emiAmount
          : status === 'Partial'
            ? details?.paidAmount ?? Math.round(emi.emiAmount / 2)
            : 0;
      const paymentDate = status === 'Paid' || status === 'Partial' ? details?.paymentDate ?? getTodayIST() : undefined;
      const accountId = details?.accountId ?? emi.accountId ?? accounts[0]?.id ?? 'acc_salary';

      let txId = emi.transactionId;
      if (status === 'Paid' || status === 'Partial') {
        const tx = await saveTransaction({
          id: txId,
          title: `${emi.loanName} EMI (${emi.periodKey})`,
          type: 'emi',
          categoryId: expenseCategories.find((c) => c.name === 'EMI')?.id ?? 'exp_cat_16',
          categoryName: 'EMI',
          amount: paidAmount + lateFee,
          date: paymentDate!,
          paymentMethod: 'Auto Debit (NACH)',
          accountId,
          relatedLoanId: emi.loanId,
          relatedEmiId: emi.id,
          status: status === 'Paid' ? 'Paid' : 'Partial',
          recurring: true,
          notes: details?.notes ?? (lateFee > 0 ? `Includes late fee ${formatINR(lateFee)}` : undefined),
        });
        txId = tx.id;
      } else if (txId) {
        await deleteRecord('transactions', txId);
        setTransactions((prev) => prev.filter((t) => t.id !== txId));
        txId = undefined;
      }

      const updated: EmiScheduleRecord = {
        ...emi,
        status,
        paidAmount,
        paymentDate,
        accountId,
        transactionId: txId,
        transactionRef: details?.transactionRef ?? emi.transactionRef,
        lateFee,
        notes: details?.notes ?? emi.notes,
        updatedAt: now,
      };
      await putRecord('emiSchedules', updated);
      setEmiSchedules((prev) => prev.map((e) => (e.id === emiId ? updated : e)));

      // Recalculate estimated amortization principal (leaving actual lender balance untouched until reconciled)
      const loan = loans.find((l) => l.id === emi.loanId);
      if (loan) {
        const amort = generateLoanAmortization(loan, getTodayIST());
        if (amort.estimatedCurrentPrincipal !== loan.estimatedOutstandingPrincipal) {
          const updatedLoan: LoanRecord = {
            ...loan,
            estimatedOutstandingPrincipal: amort.estimatedCurrentPrincipal,
            updatedAt: now,
          };
          await putRecord('loans', updatedLoan);
          setLoans((prev) => prev.map((l) => (l.id === loan.id ? updatedLoan : l)));
        }
      }

      notify('success', `EMI marked as ${status}`, 'Reconcile lender statement under Loans to update actual bank principal.');
    },
    [emiSchedules, accounts, saveTransaction, expenseCategories, loans, notify]
  );

  const deleteEmi = useCallback(
    async (id: string) => {
      const target = emiSchedules.find((e) => e.id === id);
      await deleteRecord('emiSchedules', id);
      if (target?.transactionId) {
        await deleteRecord('transactions', target.transactionId);
        setTransactions((prev) => prev.filter((t) => t.id !== target.transactionId));
      }
      setEmiSchedules((prev) => prev.filter((e) => e.id !== id));
      notify('success', 'EMI entry deleted');
    },
    [emiSchedules, notify]
  );

  // SIP Plans & Actual Installments
  const saveSipPlan = useCallback(
    async (input: Omit<SipPlanRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? sipPlans.find((s) => s.id === input.id) : undefined;
      const record: SipPlanRecord = {
        ...input,
        id: existing?.id ?? generateId('sip'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('sipPlans', record);
      setSipPlans((prev) => [record, ...prev.filter((s) => s.id !== record.id)]);
      notify('success', existing ? 'SIP plan updated' : 'SIP plan added');
    },
    [currentUser, sipPlans, notify]
  );

  const deleteSipPlan = useCallback(
    async (id: string) => {
      await deleteRecord('sipPlans', id);
      setSipPlans((prev) => prev.filter((s) => s.id !== id));
      notify('success', 'SIP plan deleted');
    },
    [notify]
  );

  const recordSipInstallment = useCallback(
    async (input: {
      sipId: string;
      date: string;
      amount: number;
      nav?: number;
      units?: number;
      accountId?: string;
      status: 'Paid' | 'Skipped' | 'Missed';
      notes?: string;
    }) => {
      const uid = requireUid();
      const sip = sipPlans.find((s) => s.id === input.sipId);
      if (!sip) return;
      const now = new Date().toISOString();
      const periodKey = input.date.slice(0, 7);

      let txId: string | undefined;
      if (input.status === 'Paid') {
        const tx = await saveTransaction({
          title: `SIP — ${sip.fundName}`,
          type: 'sip',
          categoryId: investmentCategories.find((c) => c.name === 'Mutual Funds')?.id ?? 'inv_cat_1',
          categoryName: 'Mutual Funds',
          amount: input.amount,
          date: input.date,
          paymentMethod: 'Auto Debit (NACH)',
          accountId: input.accountId ?? sip.linkedAccountId ?? accounts[0]?.id ?? 'acc_salary',
          relatedSipId: sip.id,
          status: 'Paid',
          recurring: true,
          notes: input.notes,
        });
        txId = tx.id;
      }

      const sipTx: SipTransactionRecord = {
        id: generateId('siptx'),
        userId: uid,
        sipId: sip.id,
        fundName: sip.fundName,
        periodKey,
        amount: input.status === 'Paid' ? input.amount : 0,
        date: input.date,
        nav: input.nav,
        units: input.units,
        accountId: input.accountId ?? sip.linkedAccountId,
        transactionId: txId,
        status: input.status,
        notes: input.notes,
        createdAt: now,
        updatedAt: now,
      };
      await putRecord('sipTransactions', sipTx);
      setSipTransactions((prev) => [sipTx, ...prev].sort((a, b) => b.date.localeCompare(a.date)));

      const nextInstallmentDate = addMonthsSafe(input.date, sip.frequency === 'Quarterly' ? 3 : 1, sip.installmentDay);
      const updatedSip: SipPlanRecord = {
        ...sip,
        completedInstallments: input.status === 'Paid' ? sip.completedInstallments + 1 : sip.completedInstallments,
        nextInstallmentDate,
        updatedAt: now,
      };
      await putRecord('sipPlans', updatedSip);
      setSipPlans((prev) => prev.map((s) => (s.id === sip.id ? updatedSip : s)));

      notify('success', `SIP installment recorded (${input.status})`);
    },
    [currentUser, sipPlans, saveTransaction, investmentCategories, accounts, notify]
  );

  const deleteSipTransaction = useCallback(
    async (id: string) => {
      const target = sipTransactions.find((t) => t.id === id);
      await deleteRecord('sipTransactions', id);
      if (target?.transactionId) {
        await deleteRecord('transactions', target.transactionId);
        setTransactions((prev) => prev.filter((t) => t.id !== target.transactionId));
      }
      setSipTransactions((prev) => prev.filter((t) => t.id !== id));
      notify('success', 'SIP installment removed');
    },
    [sipTransactions, notify]
  );

  // Investments CRUD
  const saveInvestment = useCallback(
    async (input: Omit<InvestmentRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? investments.find((i) => i.id === input.id) : undefined;
      const record: InvestmentRecord = {
        ...input,
        id: existing?.id ?? generateId('inv'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('investments', record);
      setInvestments((prev) => [record, ...prev.filter((i) => i.id !== record.id)]);
      notify('success', existing ? 'Investment updated' : 'Investment added');
    },
    [currentUser, investments, notify]
  );

  const deleteInvestment = useCallback(
    async (id: string) => {
      await deleteRecord('investments', id);
      setInvestments((prev) => prev.filter((i) => i.id !== id));
      notify('success', 'Investment deleted');
    },
    [notify]
  );

  // Accounts & Transfers
  const saveAccount = useCallback(
    async (input: Omit<AccountRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? accounts.find((a) => a.id === input.id) : undefined;
      const record: AccountRecord = {
        ...input,
        id: existing?.id ?? generateId('acc'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('accounts', record);
      setAccounts((prev) => [record, ...prev.filter((a) => a.id !== record.id)]);
      notify('success', existing ? 'Account updated' : 'Account created');
    },
    [currentUser, accounts, notify]
  );

  const deleteAccount = useCallback(
    async (id: string) => {
      const linked = transactions.some((t) => t.accountId === id || t.toAccountId === id);
      if (linked) {
        notify('warning', 'Account has linked transactions', 'Reassign or remove linked transactions before deleting this account.');
        return;
      }
      await deleteRecord('accounts', id);
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      notify('success', 'Account deleted');
    },
    [transactions, notify]
  );

  const recordTransfer = useCallback(
    async (input: { fromAccountId: string; toAccountId: string; amount: number; date: string; title: string; notes?: string }) => {
      if (input.fromAccountId === input.toAccountId) {
        throw new Error('Source and destination accounts must be different.');
      }
      await saveTransaction({
        title: input.title || 'Internal Account Transfer',
        type: 'transfer',
        categoryId: 'transfer',
        categoryName: 'Internal Transfer',
        amount: input.amount,
        date: input.date,
        paymentMethod: 'Bank Transfer',
        accountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        status: 'Paid',
        recurring: false,
        notes: input.notes,
      });
      notify('success', 'Transfer recorded', 'Excluded from income and expense totals.');
    },
    [saveTransaction, notify]
  );

  // Calendar Events
  const saveCalendarEvent = useCallback(
    async (input: Omit<CalendarEventRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? calendarEvents.find((c) => c.id === input.id) : undefined;
      const record: CalendarEventRecord = {
        ...input,
        id: existing?.id ?? generateId('cal'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('calendarEvents', record);
      setCalendarEvents((prev) =>
        [record, ...prev.filter((c) => c.id !== record.id)].sort((a, b) => a.date.localeCompare(b.date))
      );
      notify('success', existing ? 'Event updated' : 'Calendar event added');
    },
    [currentUser, calendarEvents, notify]
  );

  const deleteCalendarEvent = useCallback(
    async (id: string) => {
      await deleteRecord('calendarEvents', id);
      setCalendarEvents((prev) => prev.filter((c) => c.id !== id));
      notify('success', 'Calendar event deleted');
    },
    [notify]
  );

  // Budgets
  const saveBudget = useCallback(
    async (input: Omit<BudgetRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? budgets.find((b) => b.id === input.id) : undefined;
      const record: BudgetRecord = {
        ...input,
        id: existing?.id ?? generateId('bgt'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('budgets', record);
      setBudgets((prev) => [record, ...prev.filter((b) => b.id !== record.id)]);
      notify('success', existing ? 'Budget updated' : 'Budget created');
    },
    [currentUser, budgets, notify]
  );

  const deleteBudget = useCallback(
    async (id: string) => {
      await deleteRecord('budgets', id);
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      notify('success', 'Budget deleted');
    },
    [notify]
  );

  // Financial Goals
  const saveGoal = useCallback(
    async (input: Omit<FinancialGoalRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const existing = input.id ? financialGoals.find((g) => g.id === input.id) : undefined;
      const record: FinancialGoalRecord = {
        ...input,
        id: existing?.id ?? generateId('goal'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord('financialGoals', record);
      setFinancialGoals((prev) => [record, ...prev.filter((g) => g.id !== record.id)]);
      notify('success', existing ? 'Goal updated' : 'Financial goal created');
    },
    [currentUser, financialGoals, notify]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      await deleteRecord('financialGoals', id);
      setFinancialGoals((prev) => prev.filter((g) => g.id !== id));
      notify('success', 'Financial goal deleted');
    },
    [notify]
  );

  // Categories CRUD with safe reference check & reassignment
  const saveCategory = useCallback(
    async (input: Omit<CategoryItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const uid = requireUid();
      const now = new Date().toISOString();
      const store = categoryStoreForType(input.type);
      const list =
        store === 'incomeCategories'
          ? incomeCategories
          : store === 'investmentCategories'
            ? investmentCategories
            : expenseCategories;
      const existing = input.id ? list.find((c) => c.id === input.id) : undefined;
      const record: CategoryItem = {
        ...input,
        id: existing?.id ?? generateId('cat'),
        userId: uid,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putRecord(store, record);
      if (store === 'incomeCategories') {
        setIncomeCategories((prev) => [record, ...prev.filter((c) => c.id !== record.id)]);
      } else if (store === 'investmentCategories') {
        setInvestmentCategories((prev) => [record, ...prev.filter((c) => c.id !== record.id)]);
      } else {
        setExpenseCategories((prev) => [record, ...prev.filter((c) => c.id !== record.id)]);
      }
      notify('success', existing ? 'Category updated' : 'Category created');
    },
    [currentUser, incomeCategories, expenseCategories, investmentCategories, notify]
  );

  const deleteCategory = useCallback(
    async (cat: CategoryItem, reassignToCategoryId?: string): Promise<{ blocked: boolean; count: number }> => {
      const referenced = transactions.filter((t) => t.categoryId === cat.id);
      if (referenced.length > 0 && !reassignToCategoryId) {
        return { blocked: true, count: referenced.length };
      }

      if (referenced.length > 0 && reassignToCategoryId) {
        const allCats = [...incomeCategories, ...expenseCategories, ...investmentCategories];
        const targetCat = allCats.find((c) => c.id === reassignToCategoryId);
        if (!targetCat) return { blocked: true, count: referenced.length };
        const now = new Date().toISOString();
        const updatedTxs = referenced.map((tx) => ({
          ...tx,
          categoryId: targetCat.id,
          categoryName: targetCat.name,
          updatedAt: now,
        }));
        await putManyRecords('transactions', updatedTxs);
        setTransactions((prev) =>
          prev.map((tx) => updatedTxs.find((u) => u.id === tx.id) ?? tx)
        );
      }

      const store = categoryStoreForType(cat.type);
      await deleteRecord(store, cat.id);
      if (store === 'incomeCategories') {
        setIncomeCategories((prev) => prev.filter((c) => c.id !== cat.id));
      } else if (store === 'investmentCategories') {
        setInvestmentCategories((prev) => prev.filter((c) => c.id !== cat.id));
      } else {
        setExpenseCategories((prev) => prev.filter((c) => c.id !== cat.id));
      }
      notify('success', 'Category deleted');
      return { blocked: false, count: referenced.length };
    },
    [transactions, incomeCategories, expenseCategories, investmentCategories, notify]
  );

  // Notifications & Local Reminder Check Engine (deduplicated)
  const runNotificationScan = useCallback(
    async (triggerBrowserPush = false): Promise<number> => {
      if (!currentUser) return 0;
      const uid = currentUser.id;
      const today = getTodayIST();
      const now = new Date().toISOString();
      const existingKeys = new Set(notifications.map((n) => n.dedupeKey));
      const newNotifs: NotificationRecord[] = [];

      const shouldNotifyDays = (daysLeft: number, customDays?: number) => {
        if (daysLeft < 0) return true; // Overdue
        if (daysLeft === 0 && (settings?.reminderOnDueDate ?? true)) return true;
        if (daysLeft === 1 && (settings?.reminder1DayBefore ?? true)) return true;
        if (daysLeft === 2 && (settings?.reminder2DaysBefore ?? true)) return true;
        if (customDays && daysLeft <= customDays && daysLeft >= 0) return true;
        return false;
      };

      // Check unpaid EMIs
      for (const emi of emiSchedules) {
        if (emi.status === 'Paid') continue;
        const d = diffDays(emi.dueDate, today);
        if (shouldNotifyDays(d, emi.reminderDaysBefore)) {
          const dedupeKey = `emi:${emi.id}:${d < 0 ? 'overdue' : d}`;
          if (!existingKeys.has(dedupeKey)) {
            existingKeys.add(dedupeKey);
            newNotifs.push({
              id: generateId('ntf'),
              userId: uid,
              dedupeKey,
              title: d < 0 ? `Overdue EMI: ${emi.loanName}` : `Upcoming EMI: ${emi.loanName}`,
              message: `${formatINR(emi.emiAmount)} due on ${formatDateIN(emi.dueDate)} (${d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? 'due today' : `in ${d} day${d > 1 ? 's' : ''}`}).`,
              type: 'EMI',
              dueDate: emi.dueDate,
              read: false,
              relatedId: emi.id,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }

      // Check active SIPs
      for (const sip of sipPlans) {
        if (!sip.active) continue;
        const d = diffDays(sip.nextInstallmentDate, today);
        if (shouldNotifyDays(d, sip.reminderDaysBefore) && d >= -2) {
          const dedupeKey = `sip:${sip.id}:${sip.nextInstallmentDate}:${d}`;
          if (!existingKeys.has(dedupeKey)) {
            existingKeys.add(dedupeKey);
            newNotifs.push({
              id: generateId('ntf'),
              userId: uid,
              dedupeKey,
              title: `SIP Installment: ${sip.fundName.split(' ').slice(0, 4).join(' ')}`,
              message: `${formatINR(sip.sipAmount)} scheduled on ${formatDateIN(sip.nextInstallmentDate)}. Verify debit and record actual installment.`,
              type: 'SIP',
              dueDate: sip.nextInstallmentDate,
              read: false,
              relatedId: sip.id,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }

      // Check Investment Maturities within 14 days
      for (const inv of investments) {
        if (!inv.maturityDate) continue;
        const d = diffDays(inv.maturityDate, today);
        if (d >= 0 && d <= 14) {
          const dedupeKey = `mat:${inv.id}:${inv.maturityDate}`;
          if (!existingKeys.has(dedupeKey)) {
            existingKeys.add(dedupeKey);
            newNotifs.push({
              id: generateId('ntf'),
              userId: uid,
              dedupeKey,
              title: `Investment Maturing Soon: ${inv.name}`,
              message: `Matures on ${formatDateIN(inv.maturityDate)} (${formatINR(inv.currentValue)} current valuation).`,
              type: 'Maturity',
              dueDate: inv.maturityDate,
              read: false,
              relatedId: inv.id,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }

      // Check Upcoming Custom Bills/Insurance events
      for (const ev of calendarEvents) {
        if (ev.status === 'Paid') continue;
        const d = diffDays(ev.date, today);
        if (shouldNotifyDays(d, 2)) {
          const dedupeKey = `cal:${ev.id}:${ev.date}:${d < 0 ? 'overdue' : d}`;
          if (!existingKeys.has(dedupeKey)) {
            existingKeys.add(dedupeKey);
            newNotifs.push({
              id: generateId('ntf'),
              userId: uid,
              dedupeKey,
              title: `${ev.category} Reminder: ${ev.title}`,
              message: `${ev.amount ? `${formatINR(ev.amount)} · ` : ''}Scheduled for ${formatDateIN(ev.date)}.`,
              type: ev.category === 'Insurance' ? 'Insurance' : 'Bill',
              dueDate: ev.date,
              read: false,
              relatedId: ev.id,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
      }

      if (newNotifs.length > 0) {
        await putManyRecords('notifications', newNotifs);
        setNotifications((prev) =>
          [...newNotifs, ...prev].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );

        if (
          triggerBrowserPush &&
          settings?.browserNotificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          newNotifs.slice(0, 3).forEach((n) => {
            new Notification(n.title, { body: n.message, icon: '/pwa-192x192.png' });
          });
        }
      }
      return newNotifs.length;
    },
    [currentUser, notifications, emiSchedules, sipPlans, investments, calendarEvents, settings]
  );

  // Run one-time local scan after hydration
  useEffect(() => {
    if (!loading && currentUser) {
      void runNotificationScan(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, currentUser?.id]);

  const markNotificationRead = useCallback(async (id: string, read = true) => {
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    const updated = { ...target, read, updatedAt: new Date().toISOString() };
    await putRecord('notifications', updated);
    setNotifications((prev) => prev.map((n) => (n.id === id ? updated : n)));
  }, [notifications]);

  const markAllNotificationsRead = useCallback(async () => {
    const now = new Date().toISOString();
    const updated = notifications.map((n) => ({ ...n, read: true, updatedAt: now }));
    await putManyRecords('notifications', updated);
    setNotifications(updated);
    notify('success', 'All notifications marked as read');
  }, [notifications, notify]);

  const deleteNotification = useCallback(async (id: string) => {
    await deleteRecord('notifications', id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Backup, Restore, Sample Data
  const loadSampleDataset = useCallback(async () => {
    const uid = requireUid();
    await clearAllUserData(uid, false);
    await seedSampleFinanceData(uid, profile?.fullName ?? currentUser?.displayName ?? 'User', currentUser?.email ?? '');
    await hydrateUserData(uid);
    notify('success', 'Sample dataset loaded');
  }, [currentUser, profile, hydrateUserData, notify]);

  const clearSampleAndAllData = useCallback(async () => {
    const uid = requireUid();
    await clearAllUserData(uid, false);
    await initializeBaseDefaultsForUser(uid, profile?.fullName ?? currentUser?.displayName ?? 'User', currentUser?.email ?? '');
    await hydrateUserData(uid);
    notify('success', 'All financial records cleared', 'Default categories and accounts have been preserved.');
  }, [currentUser, profile, hydrateUserData, notify]);

  const exportJSONBackup = useCallback(async () => {
    const uid = requireUid();
    const bundle = await exportUserBundle(uid);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-finance-manager-backup-${getTodayIST()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'Complete JSON backup downloaded');
  }, [currentUser, notify]);

  const restoreJSONBackup = useCallback(
    async (jsonText: string) => {
      const uid = requireUid();
      const parsed = JSON.parse(jsonText) as CompleteFinanceBundle;
      await importUserBundle(uid, parsed);
      await hydrateUserData(uid);
      notify('success', 'Backup restored successfully');
    },
    [currentUser, hydrateUserData, notify]
  );

  const accountBalances = useMemo(() => {
    const map: Record<string, number> = {};
    for (const acc of accounts) {
      map[acc.id] = calculateAccountBalance(acc, transactions);
    }
    return map;
  }, [accounts, transactions]);

  const allCategories = useMemo(
    () => [...incomeCategories, ...expenseCategories, ...investmentCategories],
    [incomeCategories, expenseCategories, investmentCategories]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: FinanceContextValue = {
    activePage,
    setActivePage,
    selectedMonth,
    selectedYear,
    setSelectedMonth,
    setSelectedYear,
    loading,
    currentUser,
    profile,
    settings,
    signIn,
    signUp,
    continueAsDemo,
    signOut,
    deleteCurrentAccount,
    salaryRecords,
    incomeCategories,
    expenseCategories,
    investmentCategories,
    allCategories,
    transactions,
    loans,
    emiSchedules,
    sipPlans,
    sipTransactions,
    investments,
    accounts,
    accountBalances,
    calendarEvents,
    notifications,
    unreadNotificationsCount,
    budgets,
    financialGoals,
    theme,
    toggleTheme,
    updateSettings,
    updateProfile,
    saveTransaction,
    deleteTransaction,
    saveSalary,
    deleteSalary,
    saveLoan,
    deleteLoan,
    addLoanPrepayment,
    reconcileLoanBalance,
    generateEmisForMonth,
    saveEmi,
    updateEmiPaymentStatus,
    deleteEmi,
    saveSipPlan,
    deleteSipPlan,
    recordSipInstallment,
    deleteSipTransaction,
    saveInvestment,
    deleteInvestment,
    saveAccount,
    deleteAccount,
    recordTransfer,
    saveCalendarEvent,
    deleteCalendarEvent,
    saveBudget,
    deleteBudget,
    saveGoal,
    deleteGoal,
    saveCategory,
    deleteCategory,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    runNotificationScan,
    loadSampleDataset,
    clearSampleAndAllData,
    exportJSONBackup,
    restoreJSONBackup,
    notify,
    confirmAction,
  };

  return (
    <FinanceContext.Provider value={value}>
      {children}
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        onCancel={() => setConfirmState(null)}
        onConfirm={async () => {
          const fn = confirmState?.onConfirm;
          setConfirmState(null);
          if (fn) await fn();
        }}
      />
    </FinanceContext.Provider>
  );
};

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used inside FinanceProvider');
  return ctx;
}
