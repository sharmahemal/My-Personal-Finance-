import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  addMonthsSafe,
  buildSafeDate,
  derivePaymentStatus,
  formatDateIN,
  formatFullMonthYear,
  formatMonthYear,
  getFinancialYearLabel,
  getFinancialYearStart,
  getPreviousMonthYear,
} from '../utils/date';
import {
  buildUpcomingLoanOutstandingSeries,
  computePeriodSummary,
  computePortfolioTotals,
  formatINR,
  formatINRCompact,
  sumMonthlyEmiCommitment,
} from '../utils/finance';
import { PaymentStatus } from '../types/finance';
import { StatusText, primaryBtnClassName, secondaryBtnClassName } from '../components/ui/CommonUI';

const CHART_COLORS = ['#0F766E', '#0284C7', '#D97706', '#DC2626', '#7C3AED', '#059669', '#DB2777', '#475569'];

export const DashboardPage: React.FC = () => {
  const {
    selectedMonth,
    selectedYear,
    transactions,
    salaryRecords,
    loans,
    emiSchedules,
    sipPlans,
    sipTransactions,
    investments,
    accounts,
    accountBalances,
    calendarEvents,
    budgets,
    theme,
    setActivePage,
  } = useFinance();

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#0F172A',
  };

  const prev = getPreviousMonthYear(selectedMonth, selectedYear);

  const curSummary = useMemo(
    () => computePeriodSummary(transactions, salaryRecords, { mode: 'month', month: selectedMonth, year: selectedYear }),
    [transactions, salaryRecords, selectedMonth, selectedYear]
  );

  const prevSummary = useMemo(
    () => computePeriodSummary(transactions, salaryRecords, { mode: 'month', month: prev.month, year: prev.year }),
    [transactions, salaryRecords, prev.month, prev.year]
  );

  const portfolio = useMemo(
    () => computePortfolioTotals(investments, sipPlans, sipTransactions),
    [investments, sipPlans, sipTransactions]
  );

  const totalOutstandingLoans = useMemo(
    () => loans.reduce((sum, l) => sum + Math.max(0, l.outstandingPrincipal), 0),
    [loans]
  );

  const monthlyEmiCommitment = useMemo(
    () => sumMonthlyEmiCommitment(loans, emiSchedules, selectedMonth, selectedYear),
    [loans, emiSchedules, selectedMonth, selectedYear]
  );

  const availableBalance = useMemo(
    () =>
      accounts
        .filter((a) => a.accountType !== 'Credit Card')
        .reduce((sum, a) => sum + (accountBalances[a.id] ?? 0), 0),
    [accounts, accountBalances]
  );

  // 6-month trend ending at selectedMonth/selectedYear
  const sixMonthSeries = useMemo(() => {
    const items = [];
    const anchor = buildSafeDate(selectedYear, selectedMonth, 1);
    for (let i = -5; i <= 0; i++) {
      const iso = addMonthsSafe(anchor, i, 1);
      const [y, m] = iso.split('-').map(Number);
      const s = computePeriodSummary(transactions, salaryRecords, { mode: 'month', month: m, year: y });
      items.push({
        label: formatMonthYear(m, y),
        Income: s.totalIncome,
        Expenses: s.operatingExpenses + s.emiPaid,
        Savings: s.netSavings,
        Investments: s.sipInvested + s.otherInvestments,
      });
    }
    return items;
  }, [transactions, salaryRecords, selectedMonth, selectedYear]);

  // Financial Year 12-month series (April to March)
  const fyStartYear = getFinancialYearStart(selectedYear, selectedMonth);
  const fySeries = useMemo(() => {
    const rows = [];
    for (let offset = 0; offset < 12; offset++) {
      const m = ((3 + offset) % 12) + 1; // 4..12, 1..3
      const y = m >= 4 ? fyStartYear : fyStartYear + 1;
      const s = computePeriodSummary(transactions, salaryRecords, { mode: 'month', month: m, year: y });
      rows.push({
        label: formatMonthYear(m, y).split(' ')[0],
        Income: s.totalIncome,
        Expenses: s.operatingExpenses + s.emiPaid,
      });
    }
    return rows;
  }, [transactions, salaryRecords, fyStartYear]);

  const loanTrendSeries = useMemo(() => buildUpcomingLoanOutstandingSeries(loans, 12), [loans]);

  const investmentAllocation = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of investments) {
      map.set(inv.category, (map.get(inv.category) ?? 0) + inv.currentValue);
    }
    const sipVal = sipPlans.reduce((sum, s) => sum + s.currentValuation, 0);
    if (sipVal > 0) {
      map.set('Mutual Funds (SIP)', (map.get('Mutual Funds (SIP)') ?? 0) + sipVal);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [investments, sipPlans]);

  // Upcoming Payments (EMIs, SIPs, Insurance, Recurring Bills)
  const upcomingPayments = useMemo(() => {
    const items: {
      id: string;
      title: string;
      kind: 'EMI' | 'SIP' | 'Insurance' | 'Recurring Bill';
      dueDate: string;
      amount: number;
      status: PaymentStatus;
      targetPage: 'emis' | 'sips' | 'calendar' | 'expenses';
    }[] = [];

    const monthKey = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;

    // EMIs for selected month
    emiSchedules
      .filter((e) => e.periodKey === monthKey)
      .forEach((e) => {
        items.push({
          id: e.id,
          title: e.loanName,
          kind: 'EMI',
          dueDate: e.dueDate,
          amount: e.emiAmount,
          status: derivePaymentStatus(e.dueDate, e.status),
          targetPage: 'emis',
        });
      });

    // Active SIPs
    sipPlans
      .filter((s) => s.active)
      .forEach((s) => {
        const sipDate = buildSafeDate(selectedYear, selectedMonth, s.installmentDay);
        const paidThisMonth = sipTransactions.some(
          (t) => t.sipId === s.id && t.periodKey === monthKey && t.status === 'Paid'
        );
        items.push({
          id: `up_sip_${s.id}`,
          title: s.fundName,
          kind: 'SIP',
          dueDate: sipDate,
          amount: s.sipAmount,
          status: paidThisMonth ? 'Paid' : derivePaymentStatus(sipDate, 'Upcoming'),
          targetPage: 'sips',
        });
      });

    // Calendar insurance & bills in selected month
    calendarEvents
      .filter((c) => c.date.slice(0, 7) === monthKey && ['Insurance', 'Recurring Bill', 'Credit Card'].includes(c.category))
      .forEach((c) => {
        items.push({
          id: c.id,
          title: c.title,
          kind: c.category === 'Insurance' ? 'Insurance' : 'Recurring Bill',
          dueDate: c.date,
          amount: c.amount ?? 0,
          status: derivePaymentStatus(c.date, c.status),
          targetPage: 'calendar',
        });
      });

    // Recurring bills from transactions in selected month
    transactions
      .filter((t) => t.type === 'expense' && t.recurring && t.date.slice(0, 7) === monthKey)
      .slice(0, 6)
      .forEach((t) => {
        items.push({
          id: `up_tx_${t.id}`,
          title: t.title,
          kind: t.categoryName === 'Insurance' ? 'Insurance' : 'Recurring Bill',
          dueDate: t.date,
          amount: t.amount,
          status: derivePaymentStatus(t.date, t.status),
          targetPage: 'expenses',
        });
      });

    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [emiSchedules, sipPlans, sipTransactions, calendarEvents, transactions, selectedMonth, selectedYear]);

  // Budget alerts
  const exceededBudgets = useMemo(() => {
    return budgets
      .map((b) => {
        const spent =
          curSummary.categoryExpenses.find(
            (c) => c.category.toLowerCase() === b.categoryName.toLowerCase()
          )?.amount ?? 0;
        const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
        return { ...b, spent, pct };
      })
      .filter((b) => b.pct >= b.alertThresholdPercent)
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, curSummary.categoryExpenses]);

  const formatDelta = (current: number, previous: number) => {
    if (previous === 0) return current === 0 ? 'No prior data' : 'New this month';
    const pct = ((current - previous) / Math.abs(previous)) * 100;
    const sign = pct > 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}% vs ${formatMonthYear(prev.month, prev.year)}`;
  };

  const kpis = [
    {
      label: 'Monthly Salary',
      value: formatINR(curSummary.salaryIncome),
      sub: formatDelta(curSummary.salaryIncome, prevSummary.salaryIncome),
      tone: 'text-slate-900 dark:text-slate-100',
      page: 'salary' as const,
    },
    {
      label: 'Additional Income',
      value: formatINR(curSummary.additionalIncome),
      sub: formatDelta(curSummary.additionalIncome, prevSummary.additionalIncome),
      tone: 'text-emerald-700 dark:text-emerald-400',
      page: 'income' as const,
    },
    {
      label: 'Monthly Expenses',
      value: formatINR(curSummary.operatingExpenses),
      sub: formatDelta(curSummary.operatingExpenses, prevSummary.operatingExpenses),
      tone: 'text-red-700 dark:text-red-400',
      page: 'expenses' as const,
    },
    {
      label: 'Monthly Savings',
      value: formatINR(curSummary.netSavings),
      sub: `${curSummary.savingsPercentage}% of total income`,
      tone: curSummary.netSavings >= 0 ? 'text-teal-700 dark:text-teal-400' : 'text-red-700 dark:text-red-400',
      page: 'reports' as const,
    },
    {
      label: 'Monthly EMI Amount',
      value: formatINR(monthlyEmiCommitment),
      sub: `Paid this month: ${formatINR(curSummary.emiPaid)}`,
      tone: 'text-slate-900 dark:text-slate-100',
      page: 'emis' as const,
    },
    {
      label: 'Outstanding Loans',
      value: formatINR(totalOutstandingLoans),
      sub: `${loans.filter((l) => l.outstandingPrincipal > 0).length} active loan accounts`,
      tone: 'text-slate-900 dark:text-slate-100',
      page: 'loans' as const,
    },
    {
      label: 'Investment Portfolio',
      value: formatINR(portfolio.totalCurrentValue),
      sub: `${portfolio.gainLoss >= 0 ? '+' : ''}${formatINRCompact(portfolio.gainLoss)} (${portfolio.gainLossPercent}%)`,
      tone: portfolio.gainLoss >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400',
      page: 'investments' as const,
    },
    {
      label: 'Monthly SIP Contribution',
      value: formatINR(curSummary.sipInvested),
      sub: `${sipPlans.filter((s) => s.active).length} active SIP plans`,
      tone: 'text-slate-900 dark:text-slate-100',
      page: 'sips' as const,
    },
    {
      label: 'Available Cash Balance',
      value: formatINR(availableBalance),
      sub: `Across ${accounts.filter((a) => a.accountType !== 'Credit Card').length} cash & bank accounts`,
      tone: 'text-teal-700 dark:text-teal-400',
      page: 'accounts' as const,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatFullMonthYear(selectedMonth, selectedYear)} · {getFinancialYearLabel(fyStartYear)} · INR (₹)
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            Personal Cash Flow & Net Position
          </h2>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setActivePage('income')}
            className={secondaryBtnClassName}
          >
            <Plus className="h-4 w-4" />
            <span>Add Income</span>
          </button>
          <button
            type="button"
            onClick={() => setActivePage('expenses')}
            className={primaryBtnClassName}
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>
        </div>
      </div>

      {/* Budget Alert Strip (if any category nears/exceeds limit) */}
      {exceededBudgets.length > 0 && (
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-amber-950 dark:text-amber-200">
            <span className="font-semibold">Budget Watch: </span>
            {exceededBudgets
              .slice(0, 3)
              .map((b) => `${b.categoryName} at ${b.pct}% (${formatINR(b.spent)} / ${formatINR(b.monthlyLimit)})`)
              .join(' · ')}
          </div>
          <button
            type="button"
            onClick={() => setActivePage('budgets')}
            className="text-xs font-semibold text-amber-900 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap"
          >
            Review Budgets
          </button>
        </div>
      )}

      {/* 9-Metric Financial Summary Grid */}
      <section aria-label="Financial summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {kpis.map((kpi) => (
            <button
              key={kpi.label}
              type="button"
              onClick={() => setActivePage(kpi.page)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-teal-600/50 dark:hover:border-teal-500/50 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
              </div>
              <div className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${kpi.tone}`}>
                {kpi.value}
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {kpi.sub}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Primary Charts Row: Income vs Expenses & Monthly Savings Trend */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Income vs Expenses
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                6-month cash flow (operating expenses + EMI vs total income)
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sixMonthSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Income" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Monthly Savings Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Net cash savings & monthly investment deployments
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sixMonthSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area type="monotone" dataKey="Savings" stroke="#0F766E" fill="#0F766E" fillOpacity={0.14} strokeWidth={2} />
                <Area type="monotone" dataKey="Investments" stroke="#0284C7" fill="#0284C7" fillOpacity={0.12} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Secondary Charts Row: Expense Breakdown & Investment Allocation */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-baseline justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Expense Category Breakdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {formatFullMonthYear(selectedMonth, selectedYear)} operating expenses (excludes EMI & transfers)
              </p>
            </div>
          </div>
          {curSummary.categoryExpenses.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No operating expenses recorded for this month.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={curSummary.categoryExpenses.slice(0, 8)}
                      dataKey="amount"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {curSummary.categoryExpenses.slice(0, 8).map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {curSummary.categoryExpenses.slice(0, 8).map((item, idx) => {
                  const pct =
                    curSummary.operatingExpenses > 0
                      ? ((item.amount / curSummary.operatingExpenses) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <div key={item.category} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate">{item.category}</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 shrink-0">
                        {formatINR(item.amount)} <span className="text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Investment Allocation
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current portfolio distribution across direct holdings & SIPs (manual valuations)
            </p>
          </div>
          {investmentAllocation.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No investments or SIP valuations recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={investmentAllocation}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {investmentAllocation.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {investmentAllocation.map((item, idx) => {
                  const pct =
                    portfolio.totalCurrentValue > 0
                      ? ((item.value / portfolio.totalCurrentValue) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 shrink-0">
                        {formatINRCompact(item.value)} <span className="text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Third Charts Row: Loan Outstanding Trend & Yearly FY Comparison */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Loan Outstanding Principal Trend
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              12-month projected principal reduction based on active EMIs
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={loanTrendSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Line type="monotone" dataKey="outstanding" name="Outstanding Principal" stroke="#0284C7" strokeWidth={2.2} dot={{ r: 2.5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Yearly Income vs Expense ({getFinancialYearLabel(fyStartYear)})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Indian Financial Year (April – March) monthly performance
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Income" fill="#0F766E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Expenses" fill="#D97706" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Upcoming Payments Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Scheduled & Upcoming Payments
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              EMIs, SIP installments, insurance premiums, and recurring bills for {formatFullMonthYear(selectedMonth, selectedYear)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage('calendar')}
            className={secondaryBtnClassName}
          >
            Open Calendar
          </button>
        </div>

        {upcomingPayments.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No scheduled EMIs, SIPs, or recurring bills for this month.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Payment Item</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {upcomingPayments.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setActivePage(item.targetPage)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {item.title}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {item.kind}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {formatDateIN(item.dueDate)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={item.status} />
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatINR(item.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
