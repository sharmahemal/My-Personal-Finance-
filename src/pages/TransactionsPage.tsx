import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { TransactionType } from '../types/finance';
import { formatDateIN } from '../utils/date';
import { exportToCSV, formatINR } from '../utils/finance';
import { EmptyState, StatusText, inputClassName, secondaryBtnClassName } from '../components/ui/CommonUI';

const PAGE_SIZE = 15;

const TYPE_LABELS: Record<TransactionType, string> = {
  income: 'Income',
  expense: 'Expense',
  emi: 'Loan EMI',
  sip: 'SIP Contribution',
  investment: 'Investment',
  transfer: 'Transfer',
};

export const TransactionsPage: React.FC = () => {
  const { transactions, accounts, allCategories, deleteTransaction, confirmAction, notify } = useFinance();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;
      if (accountFilter !== 'all' && t.accountId !== accountFilter && t.toAccountId !== accountFilter) return false;
      if (fromDate && t.date < fromDate) return false;
      if (toDate && t.date > toDate) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          t.title.toLowerCase().includes(q) ||
          t.categoryName.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q) ||
          (t.notes ?? '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, categoryFilter, accountFilter, fromDate, toDate, search]);

  const totals = useMemo(() => {
    let inflows = 0;
    let cashOutflows = 0;
    let investmentFlows = 0;
    let transfers = 0;
    for (const t of filtered) {
      if (t.type === 'income') inflows += t.amount;
      else if (t.type === 'expense' || t.type === 'emi') cashOutflows += t.amount;
      else if (t.type === 'sip' || t.type === 'investment') investmentFlows += t.amount;
      else if (t.type === 'transfer') transfers += t.amount;
    }
    return { inflows, cashOutflows, investmentFlows, transfers };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const accountName = (id?: string) => accounts.find((a) => a.id === id)?.name ?? '—';

  const handleExportCSV = () => {
    exportToCSV(
      'my-finance-manager-transactions.csv',
      ['Transaction ID', 'Date', 'Title', 'Type', 'Category', 'Account', 'Payment Method', 'Status', 'Amount (INR)', 'Notes'],
      filtered.map((t) => [
        t.id,
        formatDateIN(t.date),
        t.title,
        TYPE_LABELS[t.type],
        t.categoryName,
        accountName(t.accountId),
        t.paymentMethod,
        t.status,
        t.amount,
        t.notes ?? '',
      ])
    );
    notify('success', `Exported ${filtered.length} transactions to CSV`);
  };

  return (
    <div className="space-y-6">
      {/* Separation Summary (No Double Counting) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Income Inflows</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatINR(totals.inflows)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Cash Outflows (Expenses + EMI)</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-red-700 dark:text-red-400">
            -{formatINR(totals.cashOutflows)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Investment Contributions (SIP + Inv)</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {formatINR(totals.investmentFlows)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Internal Transfers (Neutral)</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {formatINR(totals.transfers)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, ID, category, notes..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            aria-label="Filter by transaction type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Types</option>
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Categories</option>
            {allCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => {
              setAccountFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
            />
            <span className="text-slate-500">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
            />
            {(fromDate || toDate || search || typeFilter !== 'all' || categoryFilter !== 'all' || accountFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('all');
                  setCategoryFilter('all');
                  setAccountFilter('all');
                  setFromDate('');
                  setToDate('');
                  setPage(1);
                }}
                className="text-teal-700 dark:text-teal-400 hover:underline font-medium cursor-pointer ml-1"
              >
                Reset Filters
              </button>
            )}
          </div>
          <button type="button" onClick={handleExportCSV} className={secondaryBtnClassName}>
            <Download className="h-4 w-4" />
            <span>Export CSV ({filtered.length})</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      {paginated.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Try broadening your search, date range, or category filter."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Title · ID</th>
                  <th className="py-3 px-4">Type · Category</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {paginated.map((tx) => {
                  const amountTone =
                    tx.type === 'income'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : tx.type === 'transfer'
                        ? 'text-slate-600 dark:text-slate-300'
                        : tx.type === 'sip' || tx.type === 'investment'
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-red-700 dark:text-red-400';
                  const prefix = tx.type === 'income' ? '+' : tx.type === 'transfer' ? '' : '-';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatDateIN(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{tx.title}</div>
                        <div className="font-mono text-[11px] text-slate-400">{tx.id}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-medium">{TYPE_LABELS[tx.type]}</span> · {tx.categoryName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {accountName(tx.accountId)}
                        {tx.toAccountId ? ` → ${accountName(tx.toAccountId)}` : ''}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={tx.status} />
                      </td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${amountTone}`}>
                        {prefix}
                        {formatINR(tx.amount)}
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            confirmAction({
                              title: 'Delete transaction?',
                              message: `Permanently delete "${tx.title}" (${formatINR(tx.amount)})?`,
                              confirmLabel: 'Delete',
                              onConfirm: () => deleteTransaction(tx.id),
                            })
                          }
                          className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                          aria-label="Delete transaction"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-md border border-slate-300 dark:border-slate-700 p-1.5 disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-md border border-slate-300 dark:border-slate-700 p-1.5 disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
