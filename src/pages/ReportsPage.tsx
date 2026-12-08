import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  formatDateIN,
  formatFullMonthYear,
  formatMonthYear,
  getCalendarYearRange,
  getFinancialYearLabel,
  getFinancialYearRange,
  getFinancialYearStart,
  isDateInMonth,
  isDateInRange,
  MONTHS_LIST,
} from '../utils/date';
import {
  computePeriodSummary,
  computePortfolioTotals,
  exportFinancialReportPDF,
  exportToCSV,
  formatINR,
  formatINRCompact,
} from '../utils/finance';
import { primaryBtnClassName, secondaryBtnClassName } from '../components/ui/CommonUI';

export const ReportsPage: React.FC = () => {
  const {
    transactions,
    salaryRecords,
    loans,
    investments,
    sipPlans,
    sipTransactions,
    accounts,
    accountBalances,
    selectedMonth,
    selectedYear,
    settings,
    updateSettings,
    theme,
    notify,
  } = useFinance();

  const [reportType, setReportType] = useState<'monthly' | 'yearly'>('monthly');
  const [yearBasis, setYearBasis] = useState<'fy' | 'calendar'>('fy');
  const [month, setMonth] = useState(selectedMonth);
  const [year, setYear] = useState(selectedYear);
  const [fyStart, setFyStart] = useState(getFinancialYearStart(selectedYear, selectedMonth));

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '8px',
    fontSize: '12px',
  };

  const range =
    yearBasis === 'fy' ? getFinancialYearRange(fyStart) : getCalendarYearRange(year);

  const summary = useMemo(() => {
    if (reportType === 'monthly') {
      return computePeriodSummary(transactions, salaryRecords, { mode: 'month', month, year });
    }
    return computePeriodSummary(transactions, salaryRecords, {
      mode: 'range',
      start: range.start,
      end: range.end,
    });
  }, [reportType, transactions, salaryRecords, month, year, range.start, range.end]);

  const periodTransactions = useMemo(() => {
    return transactions.filter((t) =>
      reportType === 'monthly'
        ? isDateInMonth(t.date, month, year)
        : isDateInRange(t.date, range.start, range.end)
    );
  }, [transactions, reportType, month, year, range.start, range.end]);

  // Monthly breakdown across selected FY or Calendar Year for charts
  const trendData = useMemo(() => {
    const rows = [];
    for (let i = 0; i < 12; i++) {
      const m = yearBasis === 'fy' ? ((3 + i) % 12) + 1 : i + 1;
      const y = yearBasis === 'fy' ? (m >= 4 ? fyStart : fyStart + 1) : year;
      const s = computePeriodSummary(transactions, salaryRecords, { mode: 'month', month: m, year: y });
      const reportedExpenses = settings?.includeEmiInExpensesReport
        ? s.operatingExpenses + s.emiPaid
        : s.operatingExpenses;
      rows.push({
        label: formatMonthYear(m, y).split(' ')[0],
        Income: s.totalIncome,
        Expenses: reportedExpenses,
        EMI: s.emiPaid,
        Investments: s.sipInvested + s.otherInvestments,
        Savings: s.netSavings,
      });
    }
    return rows;
  }, [yearBasis, fyStart, year, transactions, salaryRecords, settings?.includeEmiInExpensesReport]);

  // Year-on-year comparison (current vs previous year)
  const prevYearRange =
    yearBasis === 'fy' ? getFinancialYearRange(fyStart - 1) : getCalendarYearRange(year - 1);
  const prevYearSummary = useMemo(
    () =>
      computePeriodSummary(transactions, salaryRecords, {
        mode: 'range',
        start: prevYearRange.start,
        end: prevYearRange.end,
      }),
    [transactions, salaryRecords, prevYearRange.start, prevYearRange.end]
  );

  const portfolio = useMemo(
    () => computePortfolioTotals(investments, sipPlans, sipTransactions),
    [investments, sipPlans, sipTransactions]
  );

  const outstandingLoans = loans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const availableBalance = accounts
    .filter((a) => a.accountType !== 'Credit Card')
    .reduce((s, a) => s + (accountBalances[a.id] ?? 0), 0);

  const periodTitle =
    reportType === 'monthly'
      ? `Monthly Statement — ${formatFullMonthYear(month, year)}`
      : yearBasis === 'fy'
        ? `Annual Statement — ${getFinancialYearLabel(fyStart)} (Apr–Mar)`
        : `Annual Statement — Calendar Year ${year}`;

  const handleCSVExport = () => {
    exportToCSV(
      `finance-report-${reportType === 'monthly' ? `${year}-${month}` : yearBasis === 'fy' ? `FY${fyStart}` : year}.csv`,
      ['Date', 'Title', 'Type', 'Category', 'Payment Method', 'Status', 'Amount (INR)', 'Notes'],
      periodTransactions.map((t) => [
        formatDateIN(t.date),
        t.title,
        t.type,
        t.categoryName,
        t.paymentMethod,
        t.status,
        t.amount,
        t.notes ?? '',
      ])
    );
    notify('success', 'CSV report downloaded');
  };

  const handlePDFExport = () => {
    exportFinancialReportPDF({
      title: periodTitle,
      subtitle: `Generated on ${formatDateIN(new Date().toISOString().slice(0, 10))} · Asia/Kolkata`,
      summary,
      outstandingLoans,
      portfolioValue: portfolio.totalCurrentValue,
      availableBalance,
      transactions: periodTransactions,
    });
    notify('success', 'PDF report downloaded');
  };

  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 4 + i);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setReportType('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                reportType === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Monthly Report
            </button>
            <button
              type="button"
              onClick={() => setReportType('yearly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                reportType === 'yearly'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Yearly Report
            </button>
          </div>

          {reportType === 'monthly' ? (
            <>
              <select
                aria-label="Report month"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
              >
                {MONTHS_LIST.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Report year"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <>
              <select
                aria-label="Year basis"
                value={yearBasis}
                onChange={(e) => setYearBasis(e.target.value as 'fy' | 'calendar')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
              >
                <option value="fy">Indian Financial Year (Apr–Mar)</option>
                <option value="calendar">Calendar Year (Jan–Dec)</option>
              </select>
              {yearBasis === 'fy' ? (
                <select
                  aria-label="Select financial year"
                  value={fyStart}
                  onChange={(e) => setFyStart(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {getFinancialYearLabel(y)}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Select calendar year"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleCSVExport} className={secondaryBtnClassName}>
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button type="button" onClick={handlePDFExport} className={primaryBtnClassName}>
            <FileText className="h-4 w-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Report Configuration Option */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-slate-800 dark:text-slate-200">{periodTitle}</span>
        <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={settings?.includeEmiInExpensesReport ?? false}
            onChange={(e) => updateSettings({ includeEmiInExpensesReport: e.target.checked })}
            className="rounded border-slate-300 text-teal-700"
          />
          <span>Combine EMI repayments into Expense chart bar (always kept separate in ledger summary)</span>
        </label>
      </div>

      {/* Core Statement Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Salary Income', value: formatINR(summary.salaryIncome), tone: '' },
          { label: 'Additional Income', value: formatINR(summary.additionalIncome), tone: '' },
          { label: 'Total Income', value: formatINR(summary.totalIncome), tone: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Operating Expenses', value: formatINR(summary.operatingExpenses), tone: 'text-red-700 dark:text-red-400' },
          { label: 'Total EMI Paid', value: formatINR(summary.emiPaid), tone: 'text-amber-700 dark:text-amber-400' },
          { label: 'SIP Invested', value: formatINR(summary.sipInvested), tone: 'text-teal-700 dark:text-teal-400' },
          { label: 'Other Investments', value: formatINR(summary.otherInvestments), tone: 'text-teal-700 dark:text-teal-400' },
          { label: 'Net Cash Savings', value: `${formatINR(summary.netSavings)} (${summary.savingsPercentage}%)`, tone: summary.netSavings >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400' },
          { label: 'Year-End / Current Debt', value: formatINR(outstandingLoans), tone: '' },
          { label: 'Portfolio Valuation', value: formatINR(portfolio.totalCurrentValue), tone: '' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="text-[11px] text-slate-500">{item.label}</div>
            <div className={`mt-1 font-mono text-base font-semibold tabular-nums ${item.tone}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-base font-semibold mb-1">Income, Expense & EMI Comparison</h3>
          <p className="text-xs text-slate-500 mb-4">
            Month-on-month cash flows across {yearBasis === 'fy' ? getFinancialYearLabel(fyStart) : year}
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Income" fill="#0F766E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Expenses" fill="#DC2626" radius={[3, 3, 0, 0]} />
                {!settings?.includeEmiInExpensesReport && (
                  <Bar dataKey="EMI" fill="#D97706" radius={[3, 3, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h3 className="text-base font-semibold mb-1">Savings & Investment Contribution Trend</h3>
          <p className="text-xs text-slate-500 mb-4">
            Monthly net cash savings vs SIP and lumpsum capital invested
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={(v) => formatINRCompact(v)} tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatINR(Number(v ?? 0))} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line type="monotone" dataKey="Savings" stroke="#0F766E" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Investments" stroke="#0284C7" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Breakdown + YoY Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold">Category-wise Operating Expenses</h3>
          </div>
          {summary.categoryExpenses.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">No expenses in this reporting period.</div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {summary.categoryExpenses.map((c) => {
                  const pct =
                    summary.operatingExpenses > 0
                      ? ((c.amount / summary.operatingExpenses) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <tr key={c.category}>
                      <td className="py-2.5 px-5 text-slate-700 dark:text-slate-300">{c.category}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">{pct}%</td>
                      <td className="py-2.5 px-5 text-right font-mono font-medium tabular-nums">
                        {formatINR(c.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-semibold">Year-on-Year Comparison</h3>
            <p className="text-xs text-slate-500">
              {yearBasis === 'fy'
                ? `${getFinancialYearLabel(fyStart)} vs ${getFinancialYearLabel(fyStart - 1)}`
                : `${year} vs ${year - 1}`}
            </p>
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2.5 px-5">Metric</th>
                <th className="py-2.5 px-4 text-right">Previous Year</th>
                <th className="py-2.5 px-5 text-right">Selected Period</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono text-xs tabular-nums">
              {[
                ['Total Income', prevYearSummary.totalIncome, summary.totalIncome],
                ['Operating Expenses', prevYearSummary.operatingExpenses, summary.operatingExpenses],
                ['EMI Repayments', prevYearSummary.emiPaid, summary.emiPaid],
                ['Investments + SIPs', prevYearSummary.sipInvested + prevYearSummary.otherInvestments, summary.sipInvested + summary.otherInvestments],
                ['Net Cash Savings', prevYearSummary.netSavings, summary.netSavings],
              ].map(([label, prevVal, curVal]) => (
                <tr key={label as string}>
                  <td className="py-3 px-5 font-sans text-sm text-slate-700 dark:text-slate-300">{label}</td>
                  <td className="py-3 px-4 text-right text-slate-500">{formatINR(prevVal as number)}</td>
                  <td className="py-3 px-5 text-right font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(curVal as number)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
