import { jsPDF } from 'jspdf';
import {
  AccountRecord,
  EmiScheduleRecord,
  InvestmentRecord,
  LoanRecord,
  SalaryRecord,
  SipPlanRecord,
  SipTransactionRecord,
  TransactionRecord,
} from '../types/finance';
import { addMonthsSafe, formatDateIN, formatMonthYear, isDateInMonth, isDateInRange } from './date';

export function formatINR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
  if (abs >= 1e3) return `${sign}₹${(abs / 1e3).toFixed(1)} K`;
  return formatINR(amount);
}

/**
 * Standard reducing-balance EMI calculation.
 * EMI = P * r * (1+r)^n / ((1+r)^n - 1)
 */
export function calculateReducingBalanceEMI(
  principal: number,
  annualInterestRate: number,
  tenureMonths: number
): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualInterestRate / 12 / 100;
  if (r === 0) return Math.round(principal / tenureMonths);
  const factor = Math.pow(1 + r, tenureMonths);
  return Math.round((principal * r * factor) / (factor - 1));
}

export interface AmortizationRow {
  installment: number;
  date: string;
  openingBalance: number;
  emi: number;
  principalPaid: number;
  interestPaid: number;
  extraPrepayment: number;
  closingBalance: number;
}

export interface LoanAmortizationSummary {
  rows: AmortizationRow[];
  totalInterestPayable: number;
  totalPrincipalScheduled: number;
  estimatedClosureDate: string;
  remainingMonthsFromToday: number;
  estimatedCurrentPrincipal: number;
}

/**
 * Generates an accurate reducing-balance amortization schedule accounting for
 * optional extra principal prepayments.
 */
export function generateLoanAmortization(
  loan: Pick<
    LoanRecord,
    'originalAmount' | 'interestRate' | 'tenureMonths' | 'emiAmount' | 'startDate' | 'emiDueDay' | 'prepayments'
  >,
  referenceDateIso?: string,
  extraMonthlyContribution = 0
): LoanAmortizationSummary {
  const rows: AmortizationRow[] = [];
  let balance = Math.max(0, loan.originalAmount);
  const monthlyRate = loan.interestRate / 12 / 100;
  const baseEmi =
    loan.emiAmount > 0
      ? loan.emiAmount
      : calculateReducingBalanceEMI(loan.originalAmount, loan.interestRate, loan.tenureMonths);

  const prepayMap = new Map<string, number>();
  for (const p of loan.prepayments ?? []) {
    const key = p.date.slice(0, 7);
    prepayMap.set(key, (prepayMap.get(key) ?? 0) + p.amount);
  }

  let totalInterest = 0;
  let totalPrincipal = 0;
  let estimatedCurrentPrincipal = balance;
  let remainingMonthsFromToday = 0;
  const maxIterations = Math.min(Math.max(loan.tenureMonths * 2, 12), 480);

  for (let i = 1; i <= maxIterations && balance > 0.5; i++) {
    const dueDate = addMonthsSafe(loan.startDate, i - 1, loan.emiDueDay);
    const periodKey = dueDate.slice(0, 7);
    const interest = Math.round(balance * monthlyRate);
    let principalComponent = Math.max(0, baseEmi - interest);
    if (principalComponent > balance) {
      principalComponent = balance;
    }
    const actualEmi = principalComponent + interest;
    let closing = Math.max(0, balance - principalComponent);

    const lumpExtra = (prepayMap.get(periodKey) ?? 0) + extraMonthlyContribution;
    const appliedExtra = Math.min(closing, lumpExtra);
    closing = Math.max(0, closing - appliedExtra);

    rows.push({
      installment: i,
      date: dueDate,
      openingBalance: Math.round(balance),
      emi: Math.round(actualEmi),
      principalPaid: Math.round(principalComponent),
      interestPaid: Math.round(interest),
      extraPrepayment: Math.round(appliedExtra),
      closingBalance: Math.round(closing),
    });

    totalInterest += interest;
    totalPrincipal += principalComponent + appliedExtra;
    balance = closing;

    if (referenceDateIso) {
      if (dueDate <= referenceDateIso) {
        estimatedCurrentPrincipal = balance;
      } else {
        remainingMonthsFromToday += 1;
      }
    }
  }

  if (!referenceDateIso) {
    remainingMonthsFromToday = rows.length;
  }

  return {
    rows,
    totalInterestPayable: Math.round(totalInterest),
    totalPrincipalScheduled: Math.round(totalPrincipal),
    estimatedClosureDate: rows.length > 0 ? rows[rows.length - 1].date : loan.startDate,
    remainingMonthsFromToday,
    estimatedCurrentPrincipal: Math.round(estimatedCurrentPrincipal),
  };
}

/**
 * Newton-Raphson XIRR calculation for cashflows.
 * Cashflows: negative for investments (outflows), positive for current valuation (inflow).
 * Returns annualized percentage (e.g. 14.2 for 14.2%), or null if insufficient/non-convergent.
 */
export function calculateXIRR(
  cashflows: { date: string; amount: number }[]
): number | null {
  if (cashflows.length < 2) return null;
  const hasNeg = cashflows.some((c) => c.amount < 0);
  const hasPos = cashflows.some((c) => c.amount > 0);
  if (!hasNeg || !hasPos) return null;

  const sorted = [...cashflows].sort((a, b) => a.date.localeCompare(b.date));
  const t0 = new Date(`${sorted[0].date}T00:00:00Z`).getTime();
  const points = sorted.map((c) => ({
    amount: c.amount,
    years: (new Date(`${c.date}T00:00:00Z`).getTime() - t0) / (1000 * 60 * 60 * 24 * 365),
  }));

  if (points[points.length - 1].years < 0.05) return null; // Too short window (< ~18 days)

  let rate = 0.12;
  for (let iter = 0; iter < 60; iter++) {
    let f = 0;
    let df = 0;
    for (const p of points) {
      const denom = Math.pow(1 + rate, p.years);
      if (!Number.isFinite(denom) || denom === 0) return null;
      f += p.amount / denom;
      df -= (p.years * p.amount) / (denom * (1 + rate));
    }
    if (Math.abs(f) < 1e-4) {
      const pct = rate * 100;
      if (pct > -99 && pct < 500) return Number(pct.toFixed(2));
      return null;
    }
    if (Math.abs(df) < 1e-10) break;
    const next = rate - f / df;
    if (!Number.isFinite(next) || next <= -0.99) {
      rate = rate / 2;
    } else {
      rate = next;
    }
  }
  return null;
}

/**
 * Computes real-time balance for an account from openingBalance + ledger transactions.
 * Transfers debit `accountId` and credit `toAccountId`.
 */
export function calculateAccountBalance(
  account: AccountRecord,
  transactions: TransactionRecord[]
): number {
  let balance = account.openingBalance;
  for (const tx of transactions) {
    if (tx.status !== 'Paid' && tx.status !== 'Partial') continue;
    if (tx.type === 'income' && tx.accountId === account.id) {
      balance += tx.amount;
    } else if (
      (tx.type === 'expense' || tx.type === 'emi' || tx.type === 'sip' || tx.type === 'investment') &&
      tx.accountId === account.id
    ) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.accountId === account.id) balance -= tx.amount;
      if (tx.toAccountId === account.id) balance += tx.amount;
    }
  }
  return Math.round(balance);
}

export interface PeriodSummary {
  salaryIncome: number;
  additionalIncome: number;
  totalIncome: number;
  operatingExpenses: number;
  emiPaid: number;
  sipInvested: number;
  otherInvestments: number;
  totalCashOutflow: number;
  netSavings: number; // Income - Operating Expenses - EMI - Cash Investment Contributions
  totalWealthRetained: number; // Income - Operating Expenses - EMI (includes invested savings)
  savingsPercentage: number;
  categoryExpenses: { category: string; amount: number }[];
}

/**
 * Computes strict non-double-counted financial metrics for a given month or date range.
 * Transfers are strictly excluded from income and expenses.
 * EMI & SIP transactions are separated cleanly from operating expenses.
 */
export function computePeriodSummary(
  transactions: TransactionRecord[],
  salaryRecords: SalaryRecord[],
  filter: { mode: 'month'; month: number; year: number } | { mode: 'range'; start: string; end: string }
): PeriodSummary {
  const inPeriod = (iso: string) =>
    filter.mode === 'month'
      ? isDateInMonth(iso, filter.month, filter.year)
      : isDateInRange(iso, filter.start, filter.end);

  const periodTx = transactions.filter((tx) => tx.status === 'Paid' && inPeriod(tx.date));

  let salaryIncome = 0;
  let additionalIncome = 0;
  let operatingExpenses = 0;
  let emiPaid = 0;
  let sipInvested = 0;
  let otherInvestments = 0;
  const catMap = new Map<string, number>();

  for (const tx of periodTx) {
    if (tx.type === 'transfer') continue; // Never count internal transfers
    if (tx.type === 'income') {
      if (tx.relatedSalaryId || tx.categoryName.toLowerCase() === 'salary') {
        salaryIncome += tx.amount;
      } else {
        additionalIncome += tx.amount;
      }
    } else if (tx.type === 'expense') {
      operatingExpenses += tx.amount;
      catMap.set(tx.categoryName, (catMap.get(tx.categoryName) ?? 0) + tx.amount);
    } else if (tx.type === 'emi') {
      emiPaid += tx.amount;
    } else if (tx.type === 'sip') {
      sipInvested += tx.amount;
    } else if (tx.type === 'investment') {
      otherInvestments += tx.amount;
    }
  }

  // If user added a credited salary record that hasn't linked a transaction yet, avoid double counting by checking relatedSalaryId
  const linkedSalaryIds = new Set(periodTx.map((t) => t.relatedSalaryId).filter(Boolean));
  for (const sal of salaryRecords) {
    if (!sal.credited || linkedSalaryIds.has(sal.id)) continue;
    const salMatches =
      filter.mode === 'month'
        ? sal.month === filter.month && sal.year === filter.year
        : isDateInRange(sal.creditDate, filter.start, filter.end);
    if (salMatches) {
      salaryIncome += sal.netSalary;
    }
  }

  const totalIncome = salaryIncome + additionalIncome;
  const totalInvestments = sipInvested + otherInvestments;
  const totalCashOutflow = operatingExpenses + emiPaid + totalInvestments;
  // Per spec §21: Monthly savings = Total income minus total expenses and cash investment contributions
  const netSavings = totalIncome - operatingExpenses - emiPaid - totalInvestments;
  const totalWealthRetained = totalIncome - operatingExpenses - emiPaid;
  const savingsPercentage = totalIncome > 0 ? Number(((netSavings / totalIncome) * 100).toFixed(1)) : 0;

  const categoryExpenses = Array.from(catMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    salaryIncome,
    additionalIncome,
    totalIncome,
    operatingExpenses,
    emiPaid,
    sipInvested,
    otherInvestments,
    totalCashOutflow,
    netSavings,
    totalWealthRetained,
    savingsPercentage,
    categoryExpenses,
  };
}

export function computePortfolioTotals(
  investments: InvestmentRecord[],
  sipPlans: SipPlanRecord[],
  sipTransactions: SipTransactionRecord[]
) {
  const directInvested = investments.reduce((acc, inv) => acc + inv.investedAmount, 0);
  const directCurrent = investments.reduce((acc, inv) => acc + inv.currentValue, 0);

  const sipInvested = sipTransactions
    .filter((t) => t.status === 'Paid')
    .reduce((acc, t) => acc + t.amount, 0);
  const sipCurrent = sipPlans.reduce((acc, s) => acc + s.currentValuation, 0);

  const totalInvested = directInvested + sipInvested;
  const totalCurrentValue = directCurrent + sipCurrent;
  const gainLoss = totalCurrentValue - totalInvested;
  const gainLossPercent = totalInvested > 0 ? Number(((gainLoss / totalInvested) * 100).toFixed(2)) : 0;

  return {
    directInvested,
    directCurrent,
    sipInvested,
    sipCurrent,
    totalInvested,
    totalCurrentValue,
    gainLoss,
    gainLossPercent,
  };
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number | undefined | null)[][]) {
  const escape = (val: string | number | undefined | null) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportFinancialReportPDF(options: {
  title: string;
  subtitle: string;
  summary: PeriodSummary;
  outstandingLoans: number;
  portfolioValue: number;
  availableBalance: number;
  transactions: TransactionRecord[];
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const formatPdfINR = (n: number) =>
    `Rs. ${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Math.round(n))}`;

  doc.setFillColor(15, 118, 110);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('My Finance Manager', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${options.title} — ${options.subtitle}`, 14, 22);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Financial Summary', 14, 42);

  const summaryRows: [string, string][] = [
    ['Total Salary Income', formatPdfINR(options.summary.salaryIncome)],
    ['Additional Income', formatPdfINR(options.summary.additionalIncome)],
    ['Total Income', formatPdfINR(options.summary.totalIncome)],
    ['Operating Expenses', formatPdfINR(options.summary.operatingExpenses)],
    ['Total EMI Paid', formatPdfINR(options.summary.emiPaid)],
    ['Total SIP Invested', formatPdfINR(options.summary.sipInvested)],
    ['Other Investments', formatPdfINR(options.summary.otherInvestments)],
    ['Net Cash Savings', `${formatPdfINR(options.summary.netSavings)} (${options.summary.savingsPercentage}%)`],
    ['Available Account Balance', formatPdfINR(options.availableBalance)],
    ['Outstanding Loan Principal', formatPdfINR(options.outstandingLoans)],
    ['Investment Portfolio Value', formatPdfINR(options.portfolioValue)],
  ];

  let y = 49;
  doc.setFontSize(9.5);
  summaryRows.forEach(([label, value], idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, y - 4.5, 182, 7, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    doc.text(label, 17, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(value, 193, y, { align: 'right' });
    y += 7;
  });

  if (options.summary.categoryExpenses.length > 0) {
    y += 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Expense Breakdown by Category', 14, y);
    y += 7;
    doc.setFontSize(9.5);
    options.summary.categoryExpenses.slice(0, 12).forEach((cat, idx) => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4.5, 182, 6.5, 'F');
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(cat.category, 17, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatPdfINR(cat.amount), 193, y, { align: 'right' });
      y += 6.5;
    });
  }

  if (options.transactions.length > 0) {
    y += 8;
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Period Transactions (Top 35)', 14, y);
    y += 7;
    doc.setFontSize(8.5);
    doc.setFillColor(226, 232, 240);
    doc.rect(14, y - 4, 182, 6, 'F');
    doc.text('Date', 16, y);
    doc.text('Title', 40, y);
    doc.text('Category', 105, y);
    doc.text('Type', 148, y);
    doc.text('Amount', 193, y, { align: 'right' });
    y += 6.5;

    options.transactions.slice(0, 35).forEach((tx) => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(formatDateIN(tx.date), 16, y);
      doc.text(tx.title.slice(0, 32), 40, y);
      doc.text(tx.categoryName.slice(0, 20), 105, y);
      doc.text(tx.type.toUpperCase(), 148, y);
      doc.setFont('helvetica', 'bold');
      doc.text(formatPdfINR(tx.amount), 193, y, { align: 'right' });
      y += 6;
    });
  }

  const safeFile = options.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`my-finance-manager-${safeFile}.pdf`);
}

export function buildUpcomingLoanOutstandingSeries(
  loans: LoanRecord[],
  monthsAhead = 12
): { month: string; outstanding: number }[] {
  const now = new Date();
  const baseYear = now.getFullYear();
  const baseMonth = now.getMonth() + 1;
  const series: { month: string; outstanding: number }[] = [];

  for (let offset = 0; offset < monthsAhead; offset++) {
    const totalM = baseYear * 12 + (baseMonth - 1) + offset;
    const y = Math.floor(totalM / 12);
    const m = (totalM % 12) + 1;
    let totalOutstanding = 0;

    for (const loan of loans) {
      if (loan.outstandingPrincipal <= 0) continue;
      // Project forward from current actual outstanding principal
      const r = loan.interestRate / 12 / 100;
      let bal = loan.outstandingPrincipal;
      for (let step = 0; step < offset && bal > 0; step++) {
        const interest = bal * r;
        const principal = Math.max(0, loan.emiAmount - interest);
        bal = Math.max(0, bal - principal);
      }
      totalOutstanding += Math.round(bal);
    }

    series.push({
      month: formatMonthYear(m, y),
      outstanding: totalOutstanding,
    });
  }
  return series;
}

export function sumMonthlyEmiCommitment(loans: LoanRecord[], emis: EmiScheduleRecord[], month: number, year: number): number {
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const scheduled = emis.filter((e) => e.periodKey === monthKey);
  if (scheduled.length > 0) {
    return scheduled.reduce((sum, e) => sum + e.emiAmount, 0);
  }
  return loans.filter((l) => l.outstandingPrincipal > 0).reduce((sum, l) => sum + l.emiAmount, 0);
}
