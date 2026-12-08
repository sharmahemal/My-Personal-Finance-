import {
  AccountRecord,
  AppSettingsRecord,
  BudgetRecord,
  CalendarEventRecord,
  CategoryItem,
  EmiScheduleRecord,
  FinancialGoalRecord,
  InvestmentRecord,
  LoanRecord,
  SalaryRecord,
  SipPlanRecord,
  SipTransactionRecord,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import { addMonthsSafe, buildSafeDate, getCurrentMonthYearIST, getTodayIST } from '../utils/date';
import { calculateReducingBalanceEMI } from '../utils/finance';
import { putManyRecords, putRecord } from './indexedDb';

export const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', icon: 'Briefcase', color: '#0F766E' },
  { name: 'Business Income', icon: 'Building2', color: '#0369A1' },
  { name: 'Freelancing', icon: 'Laptop', color: '#2563EB' },
  { name: 'Affiliate Income', icon: 'Share2', color: '#7C3AED' },
  { name: 'Rental Income', icon: 'Home', color: '#059669' },
  { name: 'Interest Income', icon: 'Percent', color: '#0891B2' },
  { name: 'Bonus', icon: 'Award', color: '#D97706' },
  { name: 'Other Income', icon: 'PlusCircle', color: '#475569' },
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Home Rent', icon: 'Home', color: '#DC2626' },
  { name: 'Groceries', icon: 'ShoppingCart', color: '#EA580C' },
  { name: 'Electricity', icon: 'Zap', color: '#D97706' },
  { name: 'Water Bill', icon: 'Droplets', color: '#0284C7' },
  { name: 'Internet', icon: 'Wifi', color: '#2563EB' },
  { name: 'Mobile Recharge', icon: 'Smartphone', color: '#4F46E5' },
  { name: 'Fuel', icon: 'Fuel', color: '#B45309' },
  { name: 'Transportation', icon: 'Bus', color: '#0D9488' },
  { name: 'Shopping', icon: 'ShoppingBag', color: '#DB2777' },
  { name: 'Medical', icon: 'HeartPulse', color: '#E11D48' },
  { name: 'Education', icon: 'GraduationCap', color: '#7C3AED' },
  { name: 'Entertainment', icon: 'Film', color: '#9333EA' },
  { name: 'Dining', icon: 'Utensils', color: '#F97316' },
  { name: 'Travel', icon: 'Plane', color: '#0891B2' },
  { name: 'Insurance', icon: 'ShieldCheck', color: '#0F766E' },
  { name: 'EMI', icon: 'Landmark', color: '#64748B' },
  { name: 'Family Expenses', icon: 'Users', color: '#16A34A' },
  { name: 'Other Expenses', icon: 'Receipt', color: '#475569' },
];

export const DEFAULT_INVESTMENT_CATEGORIES = [
  { name: 'Mutual Funds', icon: 'TrendingUp', color: '#0F766E' },
  { name: 'Stocks', icon: 'BarChart3', color: '#2563EB' },
  { name: 'Fixed Deposits', icon: 'Lock', color: '#0369A1' },
  { name: 'Recurring Deposits', icon: 'Repeat', color: '#0891B2' },
  { name: 'Gold', icon: 'Coins', color: '#CA8A04' },
  { name: 'PPF', icon: 'Shield', color: '#15803D' },
  { name: 'EPF', icon: 'Building', color: '#047857' },
  { name: 'NPS', icon: 'Landmark', color: '#4F46E5' },
  { name: 'Bonds', icon: 'FileText', color: '#6D28D9' },
  { name: 'Other Investments', icon: 'Briefcase', color: '#475569' },
];

function uidScope(userId: string, key: string): string {
  const tag = userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10) || 'usr';
  return `${tag}_${key}`;
}

export async function initializeBaseDefaultsForUser(
  userId: string,
  displayName: string,
  email: string,
  syncMode: 'local-only' | 'firebase-cloud' = 'local-only'
) {
  const now = new Date().toISOString();
  const s = (k: string) => uidScope(userId, k);

  const profile: UserProfile = {
    id: `profile_${userId}`,
    userId,
    fullName: displayName,
    email,
    currency: 'INR',
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD-MM-YYYY',
    financialYearStartMonth: 4,
    createdAt: now,
    updatedAt: now,
  };

  const settings: AppSettingsRecord = {
    id: `settings_${userId}`,
    userId,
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
    firebaseSyncMode: syncMode,
    createdAt: now,
    updatedAt: now,
  };

  const incomeCats: CategoryItem[] = DEFAULT_INCOME_CATEGORIES.map((c, idx) => ({
    id: s(`inc_cat_${idx + 1}`),
    userId,
    name: c.name,
    type: 'income',
    icon: c.icon,
    color: c.color,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  }));

  const expenseCats: CategoryItem[] = DEFAULT_EXPENSE_CATEGORIES.map((c, idx) => ({
    id: s(`exp_cat_${idx + 1}`),
    userId,
    name: c.name,
    type: 'expense',
    icon: c.icon,
    color: c.color,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  }));

  const investmentCats: CategoryItem[] = DEFAULT_INVESTMENT_CATEGORIES.map((c, idx) => ({
    id: s(`inv_cat_${idx + 1}`),
    userId,
    name: c.name,
    type: 'investment',
    icon: c.icon,
    color: c.color,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  }));

  const accounts: AccountRecord[] = [
    {
      id: s('acc_salary'),
      userId,
      name: 'HDFC Salary Account',
      accountType: 'Salary Account',
      institution: 'HDFC Bank',
      openingBalance: 0,
      accountNumberMasked: 'XXXX 4821',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_savings'),
      userId,
      name: 'SBI Savings Account',
      accountType: 'Savings Account',
      institution: 'State Bank of India',
      openingBalance: 0,
      accountNumberMasked: 'XXXX 9012',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_cash'),
      userId,
      name: 'Cash Wallet',
      accountType: 'Cash',
      openingBalance: 0,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_cc'),
      userId,
      name: 'ICICI Amazon Pay Card',
      accountType: 'Credit Card',
      institution: 'ICICI Bank',
      openingBalance: 0,
      creditLimit: 250000,
      dueDay: 18,
      accountNumberMasked: 'XXXX 7743',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  await Promise.all([
    putRecord('profiles', profile),
    putRecord('appSettings', settings),
    putManyRecords('incomeCategories', incomeCats),
    putManyRecords('expenseCategories', expenseCats),
    putManyRecords('investmentCategories', investmentCats),
    putManyRecords('accounts', accounts),
  ]);
}

export async function seedSampleFinanceData(
  userId: string,
  displayName: string,
  email: string,
  syncMode: 'local-only' | 'firebase-cloud' = 'local-only'
) {
  await initializeBaseDefaultsForUser(userId, displayName, email, syncMode);

  const now = new Date().toISOString();
  const s = (k: string) => uidScope(userId, k);
  const { month: curM, year: curY } = getCurrentMonthYearIST();
  const today = getTodayIST();

  // Accounts with realistic Indian opening balances
  const accounts: AccountRecord[] = [
    {
      id: s('acc_salary'),
      userId,
      name: 'HDFC Salary Account',
      accountType: 'Salary Account',
      institution: 'HDFC Bank',
      openingBalance: 145000,
      accountNumberMasked: 'XXXX 4821',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_savings'),
      userId,
      name: 'SBI Emergency Savings',
      accountType: 'Savings Account',
      institution: 'State Bank of India',
      openingBalance: 280000,
      accountNumberMasked: 'XXXX 9012',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_cash'),
      userId,
      name: 'Cash Wallet',
      accountType: 'Cash',
      openingBalance: 12500,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('acc_cc'),
      userId,
      name: 'ICICI Credit Card',
      accountType: 'Credit Card',
      institution: 'ICICI Bank',
      openingBalance: 0,
      creditLimit: 300000,
      dueDay: 18,
      accountNumberMasked: 'XXXX 7743',
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Build 4 months of history (curM - 3 to curM)
  const salaryRecords: SalaryRecord[] = [];
  const transactions: TransactionRecord[] = [];
  const emiSchedules: EmiScheduleRecord[] = [];
  const sipTransactions: SipTransactionRecord[] = [];

  // Loans
  const homeLoanEmi = calculateReducingBalanceEMI(4200000, 8.5, 240); // ~36,449
  const carLoanEmi = calculateReducingBalanceEMI(850000, 9.1, 60); // ~17,687

  const loans: LoanRecord[] = [
    {
      id: s('loan_home_1'),
      userId,
      loanName: 'HDFC Home Loan',
      loanType: 'Home Loan',
      lender: 'HDFC Bank',
      originalAmount: 4200000,
      outstandingPrincipal: 3845000,
      estimatedOutstandingPrincipal: 3852000,
      interestRate: 8.5,
      interestType: 'Floating',
      startDate: addMonthsSafe(buildSafeDate(curY, curM, 5), -24, 5),
      endDate: addMonthsSafe(buildSafeDate(curY, curM, 5), 216, 5),
      tenureMonths: 240,
      emiAmount: homeLoanEmi,
      emiDueDay: 5,
      emiFrequency: 'Monthly',
      accountRef: 'HL-9940182',
      linkedAccountId: s('acc_salary'),
      reminderDaysBefore: 2,
      prepayments: [
        {
          id: 'pre_1',
          date: addMonthsSafe(buildSafeDate(curY, curM, 12), -6, 12),
          amount: 100000,
          accountId: s('acc_savings'),
          notes: 'Annual bonus principal prepayment',
        },
      ],
      reconciliations: [
        {
          id: 'rec_1',
          date: addMonthsSafe(buildSafeDate(curY, curM, 1), -1, 1),
          lenderBalance: 3845000,
          estimatedBalanceAtTime: 3852000,
          notes: 'Synced with HDFC monthly statement',
        },
      ],
      notes: '2BHK Pune Apartment Home Loan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('loan_car_1'),
      userId,
      loanName: 'SBI Auto Loan',
      loanType: 'Car Loan',
      lender: 'State Bank of India',
      originalAmount: 850000,
      outstandingPrincipal: 562000,
      estimatedOutstandingPrincipal: 565000,
      interestRate: 9.1,
      interestType: 'Fixed',
      startDate: addMonthsSafe(buildSafeDate(curY, curM, 10), -18, 10),
      endDate: addMonthsSafe(buildSafeDate(curY, curM, 10), 42, 10),
      tenureMonths: 60,
      emiAmount: carLoanEmi,
      emiDueDay: 10,
      emiFrequency: 'Monthly',
      accountRef: 'CAR-552104',
      linkedAccountId: s('acc_salary'),
      reminderDaysBefore: 2,
      prepayments: [],
      reconciliations: [],
      notes: 'Honda Elevate Auto Loan',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // SIP Plans
  const sipPlans: SipPlanRecord[] = [
    {
      id: s('sip_1'),
      userId,
      fundName: 'Parag Parikh Flexi Cap Fund Direct Growth',
      amcName: 'PPFAS Mutual Fund',
      investmentType: 'Equity Flexi Cap',
      sipAmount: 15000,
      startDate: addMonthsSafe(buildSafeDate(curY, curM, 7), -18, 7),
      frequency: 'Monthly',
      installmentDay: 7,
      totalInstallments: 120,
      completedInstallments: 18,
      nextInstallmentDate: buildSafeDate(curY, curM, 7) < today
        ? addMonthsSafe(buildSafeDate(curY, curM, 7), 1, 7)
        : buildSafeDate(curY, curM, 7),
      folioNumber: '10492817/42',
      platform: 'Coin by Zerodha',
      linkedAccountId: s('acc_salary'),
      currentValuation: 318500,
      valuationSource: 'Manual',
      lastValuationDate: today,
      reminderDaysBefore: 2,
      active: true,
      notes: 'Long-term wealth core portfolio',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('sip_2'),
      userId,
      fundName: 'UTI Nifty 50 Index Fund Direct Growth',
      amcName: 'UTI Mutual Fund',
      investmentType: 'Index Fund',
      sipAmount: 10000,
      startDate: addMonthsSafe(buildSafeDate(curY, curM, 15), -14, 15),
      frequency: 'Monthly',
      installmentDay: 15,
      totalInstallments: 120,
      completedInstallments: 14,
      nextInstallmentDate: buildSafeDate(curY, curM, 15) < today
        ? addMonthsSafe(buildSafeDate(curY, curM, 15), 1, 15)
        : buildSafeDate(curY, curM, 15),
      folioNumber: '51908231/11',
      platform: 'Kuvera',
      linkedAccountId: s('acc_salary'),
      currentValuation: 161200,
      valuationSource: 'Manual',
      lastValuationDate: today,
      reminderDaysBefore: 1,
      active: true,
      notes: 'Low-cost Nifty 50 tracking SIP',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Populate 6 months of realistic transactions, salary, EMIs, and SIP installments
  for (let offset = -5; offset <= 0; offset++) {
    const refDate = addMonthsSafe(buildSafeDate(curY, curM, 1), offset, 1);
    const [y, m] = refDate.split('-').map(Number);
    const periodKey = `${y}-${String(m).padStart(2, '0')}`;
    const isCurrentMonth = offset === 0;

    // Salary increment 2 months ago
    const basic = offset >= -2 ? 85000 : 78000;
    const hra = Math.round(basic * 0.4);
    const special = offset >= -2 ? 42000 : 38000;
    const otherAll = 8000;
    const bonus = offset === -1 ? 25000 : 0;
    const pf = Math.round(basic * 0.12);
    const profTax = 200;
    const otherDed = 14800; // TDS
    const gross = basic + hra + special + otherAll + bonus;
    const deductions = pf + profTax + otherDed;
    const net = gross - deductions;
    const salId = s(`sal_${periodKey}`);
    const salTxId = s(`tx_sal_${periodKey}`);
    const salDate = buildSafeDate(y, m, 1);

    salaryRecords.push({
      id: salId,
      userId,
      salaryName: 'Monthly Tech Lead Salary',
      employer: 'Vertex Cloud Systems India Pvt. Ltd.',
      basicSalary: basic,
      hra,
      specialAllowance: special,
      otherAllowances: otherAll,
      incentives: 0,
      bonus,
      pf,
      professionalTax: profTax,
      otherDeductions: otherDed,
      totalDeductions: deductions,
      grossSalary: gross,
      netSalary: net,
      creditDate: salDate,
      month: m,
      year: y,
      accountId: s('acc_salary'),
      credited: true,
      transactionId: salTxId,
      notes: offset === -2 ? 'Annual appraisal increment applied' : undefined,
      createdAt: now,
      updatedAt: now,
    });

    transactions.push({
      id: salTxId,
      userId,
      title: `Salary Credit — ${periodKey}`,
      type: 'income',
      categoryId: s('inc_cat_1'),
      categoryName: 'Salary',
      amount: net,
      date: salDate,
      paymentMethod: 'Bank Transfer',
      accountId: s('acc_salary'),
      relatedSalaryId: salId,
      status: 'Paid',
      recurring: true,
      recurrenceDay: 1,
      createdAt: now,
      updatedAt: now,
    });

    // Freelance consulting every alternate month
    if (offset % 2 === 0) {
      transactions.push({
        id: s(`tx_free_${periodKey}`),
        userId,
        title: 'UI Architecture Advisory',
        type: 'income',
        categoryId: s('inc_cat_3'),
        categoryName: 'Freelancing',
        amount: 24000,
        date: buildSafeDate(y, m, 12),
        paymentMethod: 'Bank Transfer',
        accountId: s('acc_savings'),
        status: 'Paid',
        recurring: false,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Core monthly expenses
    const monthlyExpenses = [
      { id: 'rent', title: 'Apartment Maintenance & Society', catId: s('exp_cat_1'), catName: 'Home Rent', amount: 6500, day: 3, method: 'UPI' as const, acc: s('acc_salary'), rec: true },
      { id: 'groc', title: 'BigBasket & Fresh Groceries', catId: s('exp_cat_2'), catName: 'Groceries', amount: 11800 + (offset % 2) * 900, day: 6, method: 'Credit Card' as const, acc: s('acc_cc'), rec: false },
      { id: 'elec', title: 'MSEDCL Electricity Bill', catId: s('exp_cat_3'), catName: 'Electricity', amount: 3450 + Math.abs(offset) * 180, day: 9, method: 'UPI' as const, acc: s('acc_salary'), rec: true },
      { id: 'net', title: 'Airtel Xstream Fiber', catId: s('exp_cat_5'), catName: 'Internet', amount: 1179, day: 11, method: 'UPI' as const, acc: s('acc_salary'), rec: true },
      { id: 'fuel', title: 'HPCL Petrol Refill', catId: s('exp_cat_7'), catName: 'Fuel', amount: 4800, day: 14, method: 'Credit Card' as const, acc: s('acc_cc'), rec: false },
      { id: 'dine', title: 'Weekend Family Dining', catId: s('exp_cat_13'), catName: 'Dining', amount: 4200, day: 17, method: 'Credit Card' as const, acc: s('acc_cc'), rec: false },
      { id: 'fam', title: 'Parents Monthly Support', catId: s('exp_cat_17'), catName: 'Family Expenses', amount: 15000, day: 4, method: 'Bank Transfer' as const, acc: s('acc_salary'), rec: true },
      { id: 'ins', title: 'HDFC Ergo Health Insurance Monthly Allocation', catId: s('exp_cat_15'), catName: 'Insurance', amount: 2600, day: 20, method: 'Auto Debit (NACH)' as const, acc: s('acc_salary'), rec: true },
    ];

    for (const exp of monthlyExpenses) {
      const expDate = buildSafeDate(y, m, exp.day);
      const isFuture = isCurrentMonth && expDate > today;
      transactions.push({
        id: s(`tx_${exp.id}_${periodKey}`),
        userId,
        title: exp.title,
        type: 'expense',
        categoryId: exp.catId,
        categoryName: exp.catName,
        amount: exp.amount,
        date: expDate,
        paymentMethod: exp.method,
        accountId: exp.acc,
        status: isFuture ? 'Upcoming' : 'Paid',
        recurring: exp.rec,
        recurrenceDay: exp.rec ? exp.day : undefined,
        createdAt: now,
        updatedAt: now,
      });
    }

    // EMIs for both loans
    for (const loan of loans) {
      const dueDate = buildSafeDate(y, m, loan.emiDueDay);
      const isPaid = !isCurrentMonth || dueDate <= today;
      const emiId = `emi_${loan.id}_${periodKey}`;
      const txId = `tx_${emiId}`;
      const monthlyRate = loan.interestRate / 12 / 100;
      const interestComp = Math.round(loan.outstandingPrincipal * monthlyRate);
      const principalComp = Math.max(0, loan.emiAmount - interestComp);

      emiSchedules.push({
        id: emiId,
        userId,
        loanId: loan.id,
        loanName: loan.loanName,
        installmentNumber: 24 + offset,
        periodKey,
        emiAmount: loan.emiAmount,
        paidAmount: isPaid ? loan.emiAmount : 0,
        principalComponent: principalComp,
        interestComponent: interestComp,
        dueDate,
        paymentDate: isPaid ? dueDate : undefined,
        status: isPaid ? 'Paid' : 'Upcoming',
        accountId: loan.linkedAccountId,
        transactionId: isPaid ? txId : undefined,
        transactionRef: isPaid ? `NACH${y}${m}${loan.emiDueDay}` : undefined,
        lateFee: 0,
        reminderDaysBefore: 2,
        createdAt: now,
        updatedAt: now,
      });

      if (isPaid) {
        transactions.push({
          id: txId,
          userId,
          title: `${loan.loanName} EMI`,
          type: 'emi',
          categoryId: s('exp_cat_16'),
          categoryName: 'EMI',
          amount: loan.emiAmount,
          date: dueDate,
          paymentMethod: 'Auto Debit (NACH)',
          accountId: loan.linkedAccountId ?? s('acc_salary'),
          relatedLoanId: loan.id,
          relatedEmiId: emiId,
          status: 'Paid',
          recurring: true,
          recurrenceDay: loan.emiDueDay,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    // SIP actual installments
    for (const sip of sipPlans) {
      const sipDate = buildSafeDate(y, m, sip.installmentDay);
      if (isCurrentMonth && sipDate > today) continue;
      const sipTxId = `siptx_${sip.id}_${periodKey}`;
      const ledgerId = `tx_sip_${sip.id}_${periodKey}`;
      const isFirstSip = sip.id === s('sip_1');

      sipTransactions.push({
        id: sipTxId,
        userId,
        sipId: sip.id,
        fundName: sip.fundName,
        periodKey,
        amount: sip.sipAmount,
        date: sipDate,
        nav: isFirstSip ? 78.4 + offset * 1.1 : 154.2 + offset * 1.8,
        units: Number((sip.sipAmount / (isFirstSip ? 78.4 : 154.2)).toFixed(3)),
        accountId: s('acc_salary'),
        transactionId: ledgerId,
        status: 'Paid',
        createdAt: now,
        updatedAt: now,
      });

      transactions.push({
        id: ledgerId,
        userId,
        title: `SIP — ${sip.fundName.split(' ').slice(0, 3).join(' ')}`,
        type: 'sip',
        categoryId: s('inv_cat_1'),
        categoryName: 'Mutual Funds',
        amount: sip.sipAmount,
        date: sipDate,
        paymentMethod: 'Auto Debit (NACH)',
        accountId: s('acc_salary'),
        relatedSipId: sip.id,
        status: 'Paid',
        recurring: true,
        recurrenceDay: sip.installmentDay,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Internal transfer (Salary -> Savings) — must NOT count as income or expense
    transactions.push({
      id: s(`tx_xfer_${periodKey}`),
      userId,
      title: 'Monthly Transfer to Emergency Fund',
      type: 'transfer',
      categoryId: 'transfer',
      categoryName: 'Internal Transfer',
      amount: 12000,
      date: buildSafeDate(y, m, 2),
      paymentMethod: 'Bank Transfer',
      accountId: s('acc_salary'),
      toAccountId: s('acc_savings'),
      status: 'Paid',
      recurring: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Investments
  const investments: InvestmentRecord[] = [
    {
      id: s('inv_1'),
      userId,
      name: 'HDFC Bank & TCS Direct Equity',
      category: 'Stocks',
      institution: 'Zerodha Kite',
      investedAmount: 320000,
      currentValue: 388500,
      valuationSource: 'Manual',
      lastValuationDate: today,
      purchaseDate: addMonthsSafe(today, -16),
      units: 145,
      purchasePrice: 2206,
      currentPrice: 2679,
      expectedReturn: 14,
      accountId: s('acc_salary'),
      notes: 'Long-term large-cap Indian equities',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('inv_2'),
      userId,
      name: 'SBI 2-Year Fixed Deposit',
      category: 'Fixed Deposits',
      institution: 'State Bank of India',
      investedAmount: 250000,
      currentValue: 274200,
      valuationSource: 'Manual',
      lastValuationDate: today,
      purchaseDate: addMonthsSafe(today, -15),
      maturityDate: addMonthsSafe(today, 9),
      expectedReturn: 7.1,
      accountId: s('acc_savings'),
      notes: 'Emergency tier-2 liquid FD',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('inv_3'),
      userId,
      name: 'Public Provident Fund (PPF)',
      category: 'PPF',
      institution: 'SBI PPF Account',
      investedAmount: 450000,
      currentValue: 531800,
      valuationSource: 'Manual',
      lastValuationDate: today,
      purchaseDate: addMonthsSafe(today, -48),
      maturityDate: addMonthsSafe(today, 132),
      expectedReturn: 7.1,
      notes: 'Section 80C tax-exempt compounding',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('inv_4'),
      userId,
      name: 'Sovereign Gold Bond (SGB)',
      category: 'Gold',
      institution: 'RBI / Zerodha',
      investedAmount: 140000,
      currentValue: 186400,
      valuationSource: 'Manual',
      lastValuationDate: today,
      purchaseDate: addMonthsSafe(today, -24),
      maturityDate: addMonthsSafe(today, 72),
      units: 24,
      purchasePrice: 5833,
      currentPrice: 7766,
      expectedReturn: 10.5,
      notes: '2.5% annual sovereign interest + gold appreciation',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('inv_5'),
      userId,
      name: 'Employees Provident Fund (EPF)',
      category: 'EPF',
      institution: 'EPFO',
      investedAmount: 580000,
      currentValue: 672000,
      valuationSource: 'Manual',
      lastValuationDate: today,
      purchaseDate: addMonthsSafe(today, -60),
      expectedReturn: 8.25,
      notes: 'Employer + employee statutory retirement corpus',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Budgets
  const budgets: BudgetRecord[] = [
    { id: s('bgt_1'), userId, categoryId: s('exp_cat_2'), categoryName: 'Groceries', monthlyLimit: 14000, alertThresholdPercent: 80, createdAt: now, updatedAt: now },
    { id: s('bgt_2'), userId, categoryId: s('exp_cat_13'), categoryName: 'Dining', monthlyLimit: 5000, alertThresholdPercent: 80, createdAt: now, updatedAt: now },
    { id: s('bgt_3'), userId, categoryId: s('exp_cat_7'), categoryName: 'Fuel', monthlyLimit: 6000, alertThresholdPercent: 80, createdAt: now, updatedAt: now },
    { id: s('bgt_4'), userId, categoryId: s('exp_cat_9'), categoryName: 'Shopping', monthlyLimit: 8000, alertThresholdPercent: 75, createdAt: now, updatedAt: now },
    { id: s('bgt_5'), userId, categoryId: s('exp_cat_3'), categoryName: 'Electricity', monthlyLimit: 4000, alertThresholdPercent: 85, createdAt: now, updatedAt: now },
  ];

  // Financial Goals
  const financialGoals: FinancialGoalRecord[] = [
    {
      id: s('goal_1'),
      userId,
      name: '6-Month Emergency Fund',
      category: 'Emergency Fund',
      targetAmount: 600000,
      currentSavedAmount: 425000,
      targetDate: addMonthsSafe(today, 14),
      monthlyContribution: 15000,
      notes: 'Liquid savings + short-term FD buffer',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('goal_2'),
      userId,
      name: 'Home Loan Prepayment Corpus',
      category: 'Loan-Free Goal',
      targetAmount: 1000000,
      currentSavedAmount: 310000,
      targetDate: addMonthsSafe(today, 30),
      monthlyContribution: 25000,
      notes: 'Target closing home loan 6 years ahead of schedule',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('goal_3'),
      userId,
      name: 'Child Higher Education Fund',
      category: 'Child Education',
      targetAmount: 3500000,
      currentSavedAmount: 540000,
      targetDate: addMonthsSafe(today, 120),
      monthlyContribution: 18000,
      notes: 'Invested in Flexi Cap & Index SIPs',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('goal_4'),
      userId,
      name: 'Ladakh & Himachal Family Trip',
      category: 'Vacation',
      targetAmount: 180000,
      currentSavedAmount: 105000,
      targetDate: addMonthsSafe(today, 8),
      monthlyContribution: 10000,
      notes: 'Next autumn vacation',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Custom calendar reminders
  const calendarEvents: CalendarEventRecord[] = [
    {
      id: s('cal_1'),
      userId,
      title: 'ICICI Credit Card Statement Due',
      category: 'Credit Card',
      date: buildSafeDate(curY, curM, 18),
      amount: 21500,
      status: buildSafeDate(curY, curM, 18) < today ? 'Paid' : 'Upcoming',
      recurring: true,
      notes: 'Pay total amount due before 18th',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: s('cal_2'),
      userId,
      title: 'Term Life Insurance Annual Premium',
      category: 'Insurance',
      date: buildSafeDate(curY, curM, 24),
      amount: 18400,
      status: 'Upcoming',
      recurring: false,
      notes: 'Max Life Term Shield policy renewal',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const settings: AppSettingsRecord = {
    id: `settings_${userId}`,
    userId,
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
    sampleDataLoaded: true,
    firebaseSyncMode: syncMode,
    createdAt: now,
    updatedAt: now,
  };

  await Promise.all([
    putManyRecords('accounts', accounts),
    putManyRecords('salaryRecords', salaryRecords),
    putManyRecords('transactions', transactions),
    putManyRecords('loans', loans),
    putManyRecords('emiSchedules', emiSchedules),
    putManyRecords('sipPlans', sipPlans),
    putManyRecords('sipTransactions', sipTransactions),
    putManyRecords('investments', investments),
    putManyRecords('budgets', budgets),
    putManyRecords('financialGoals', financialGoals),
    putManyRecords('calendarEvents', calendarEvents),
    putRecord('appSettings', settings),
  ]);
}
