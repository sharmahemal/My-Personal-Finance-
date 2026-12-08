export type NavPage =
  | 'dashboard'
  | 'salary'
  | 'income'
  | 'expenses'
  | 'loans'
  | 'emis'
  | 'sips'
  | 'investments'
  | 'accounts'
  | 'calendar'
  | 'notifications'
  | 'reports'
  | 'categories'
  | 'budgets'
  | 'goals'
  | 'transactions'
  | 'settings';

export interface BaseRecord {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface LocalUser extends BaseRecord {
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  isDemo?: boolean;
  isCloud?: boolean;
  photoURL?: string;
}

export interface UserProfile extends BaseRecord {
  fullName: string;
  email: string;
  phone?: string;
  occupation?: string;
  panMasked?: string;
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  dateFormat: 'DD-MM-YYYY';
  financialYearStartMonth: 4; // April
}

export interface SalaryRecord extends BaseRecord {
  salaryName: string;
  employer: string;
  basicSalary: number;
  hra: number;
  specialAllowance: number;
  otherAllowances: number;
  incentives: number;
  bonus: number;
  pf: number;
  professionalTax: number;
  otherDeductions: number;
  totalDeductions: number;
  grossSalary: number;
  netSalary: number;
  creditDate: string; // YYYY-MM-DD
  month: number; // 1-12
  year: number;
  accountId: string;
  credited: boolean;
  transactionId?: string;
  notes?: string;
}

export type CategoryGroup = 'income' | 'expense' | 'loan' | 'investment' | 'bills' | 'other';

export interface CategoryItem extends BaseRecord {
  name: string;
  type: CategoryGroup;
  icon: string;
  color: string;
  isDefault?: boolean;
}

export type PaymentMethod =
  | 'Bank Transfer'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Cash'
  | 'Net Banking'
  | 'Auto Debit (NACH)'
  | 'Cheque';

export type TransactionType =
  | 'income'
  | 'expense'
  | 'emi'
  | 'sip'
  | 'investment'
  | 'transfer';

export type PaymentStatus = 'Upcoming' | 'Due Soon' | 'Overdue' | 'Paid' | 'Partial';

export interface TransactionRecord extends BaseRecord {
  title: string;
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  accountId: string;
  toAccountId?: string; // for transfers
  relatedLoanId?: string;
  relatedEmiId?: string;
  relatedSipId?: string;
  relatedInvestmentId?: string;
  relatedSalaryId?: string;
  status: PaymentStatus;
  recurring: boolean;
  recurrenceDay?: number;
  description?: string;
  notes?: string;
  receiptName?: string;
  receiptDataUrl?: string;
}

export type LoanType =
  | 'Home Loan'
  | 'Home Loan Top-up'
  | 'Personal Loan'
  | 'Car Loan'
  | 'Education Loan'
  | 'Business Loan'
  | 'Other Loan';

export interface LoanPrepayment {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number;
  accountId?: string;
  notes?: string;
}

export interface LoanReconciliation {
  id: string;
  date: string; // YYYY-MM-DD
  lenderBalance: number;
  estimatedBalanceAtTime: number;
  notes?: string;
}

export interface LoanRecord extends BaseRecord {
  loanName: string;
  loanType: LoanType;
  lender: string;
  originalAmount: number;
  outstandingPrincipal: number; // Actual reconciled or tracked principal
  estimatedOutstandingPrincipal: number; // Calculated from amortization rules
  interestRate: number; // Annual %
  interestType: 'Fixed' | 'Floating';
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  tenureMonths: number;
  emiAmount: number;
  emiDueDay: number; // 1-31
  emiFrequency: 'Monthly' | 'Quarterly';
  accountRef?: string;
  linkedAccountId?: string;
  reminderDaysBefore: number;
  prepayments: LoanPrepayment[];
  reconciliations: LoanReconciliation[];
  notes?: string;
}

export interface EmiScheduleRecord extends BaseRecord {
  loanId: string;
  loanName: string;
  installmentNumber: number;
  periodKey: string; // YYYY-MM to prevent duplicates
  emiAmount: number;
  paidAmount: number;
  principalComponent: number;
  interestComponent: number;
  dueDate: string; // YYYY-MM-DD
  paymentDate?: string; // YYYY-MM-DD
  status: PaymentStatus;
  accountId?: string;
  transactionId?: string;
  transactionRef?: string;
  lateFee: number;
  reminderDaysBefore: number;
  notes?: string;
}

export type SipFrequency = 'Monthly' | 'Weekly' | 'Quarterly';

export interface SipPlanRecord extends BaseRecord {
  fundName: string;
  amcName: string;
  investmentType: string;
  sipAmount: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  frequency: SipFrequency;
  installmentDay: number; // 1-31
  totalInstallments: number;
  completedInstallments: number;
  nextInstallmentDate: string; // YYYY-MM-DD
  folioNumber?: string;
  platform: string;
  linkedAccountId?: string;
  currentValuation: number;
  valuationSource: 'Manual' | 'Imported';
  lastValuationDate?: string;
  reminderDaysBefore: number;
  active: boolean;
  notes?: string;
}

export interface SipTransactionRecord extends BaseRecord {
  sipId: string;
  fundName: string;
  periodKey: string; // YYYY-MM
  amount: number;
  date: string; // YYYY-MM-DD
  nav?: number;
  units?: number;
  accountId?: string;
  transactionId?: string;
  status: 'Paid' | 'Skipped' | 'Missed';
  notes?: string;
}

export type InvestmentCategoryType =
  | 'Mutual Funds'
  | 'Stocks'
  | 'Fixed Deposits'
  | 'Recurring Deposits'
  | 'Gold'
  | 'PPF'
  | 'EPF'
  | 'NPS'
  | 'Bonds'
  | 'Other Investments';

export interface InvestmentRecord extends BaseRecord {
  name: string;
  category: InvestmentCategoryType;
  institution: string;
  investedAmount: number;
  currentValue: number;
  valuationSource: 'Manual' | 'External';
  lastValuationDate: string; // YYYY-MM-DD
  purchaseDate: string; // YYYY-MM-DD
  maturityDate?: string; // YYYY-MM-DD
  units?: number;
  purchasePrice?: number;
  currentPrice?: number;
  expectedReturn?: number; // Annual %
  accountId?: string;
  notes?: string;
}

export type AccountType =
  | 'Cash'
  | 'Savings Account'
  | 'Salary Account'
  | 'Current Account'
  | 'Credit Card'
  | 'Other';

export interface AccountRecord extends BaseRecord {
  name: string;
  accountType: AccountType;
  institution?: string;
  openingBalance: number;
  accountNumberMasked?: string;
  creditLimit?: number;
  dueDay?: number; // For credit cards
  isDefault?: boolean;
  notes?: string;
}

export type CalendarEventCategory =
  | 'EMI'
  | 'SIP'
  | 'Credit Card'
  | 'Insurance'
  | 'Recurring Bill'
  | 'Maturity'
  | 'Salary'
  | 'Custom';

export interface CalendarEventRecord extends BaseRecord {
  title: string;
  category: CalendarEventCategory;
  date: string; // YYYY-MM-DD
  amount?: number;
  status?: PaymentStatus;
  recurring?: boolean;
  relatedId?: string;
  notes?: string;
}

export type NotificationType =
  | 'EMI'
  | 'SIP'
  | 'Bill'
  | 'Insurance'
  | 'Salary'
  | 'Maturity'
  | 'Budget'
  | 'System';

export interface NotificationRecord extends BaseRecord {
  dedupeKey: string;
  title: string;
  message: string;
  type: NotificationType;
  dueDate?: string;
  read: boolean;
  relatedId?: string;
}

export interface BudgetRecord extends BaseRecord {
  categoryId: string;
  categoryName: string;
  monthlyLimit: number;
  alertThresholdPercent: number; // e.g., 80
  month?: number; // optional override, undefined = applies every month
  year?: number;
  notes?: string;
}

export interface FinancialGoalRecord extends BaseRecord {
  name: string;
  category: string;
  targetAmount: number;
  currentSavedAmount: number;
  targetDate: string; // YYYY-MM-DD
  monthlyContribution: number;
  notes?: string;
}

export interface AppSettingsRecord extends BaseRecord {
  theme: 'light' | 'dark';
  currency: 'INR';
  timezone: 'Asia/Kolkata';
  dateFormat: 'DD-MM-YYYY';
  financialYearStartMonth: 4;
  includeEmiInExpensesReport: boolean;
  includeSipInCashOutflow: boolean;
  browserNotificationsEnabled: boolean;
  reminder2DaysBefore: boolean;
  reminder1DayBefore: boolean;
  reminderOnDueDate: boolean;
  customReminderTime: string; // HH:mm
  sampleDataLoaded: boolean;
  firebaseSyncMode: 'local-only' | 'firebase-env' | 'firebase-cloud';
}

export type SyncStatus = 'local-only' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  pendingCount: number;
  errorMessage: string | null;
}

export interface CompleteFinanceBundle {
  version: number;
  exportedAt: string;
  profile: UserProfile | null;
  salaryRecords: SalaryRecord[];
  incomeCategories: CategoryItem[];
  expenseCategories: CategoryItem[];
  investmentCategories: CategoryItem[];
  transactions: TransactionRecord[];
  loans: LoanRecord[];
  emiSchedules: EmiScheduleRecord[];
  sipPlans: SipPlanRecord[];
  sipTransactions: SipTransactionRecord[];
  investments: InvestmentRecord[];
  accounts: AccountRecord[];
  calendarEvents: CalendarEventRecord[];
  notifications: NotificationRecord[];
  budgets: BudgetRecord[];
  financialGoals: FinancialGoalRecord[];
  appSettings: AppSettingsRecord | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
