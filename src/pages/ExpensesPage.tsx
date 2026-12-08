import React, { useMemo, useState } from 'react';
import { Edit2, Paperclip, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { PaymentMethod, PaymentStatus, TransactionRecord } from '../types/finance';
import { formatDateIN, formatFullMonthYear, getTodayIST, isDateInMonth } from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  StatusText,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Bank Transfer',
  'Cash',
  'Net Banking',
  'Auto Debit (NACH)',
];

export const ExpensesPage: React.FC = () => {
  const {
    transactions,
    expenseCategories,
    accounts,
    budgets,
    selectedMonth,
    selectedYear,
    saveTransaction,
    deleteTransaction,
    saveCategory,
    confirmAction,
    notify,
  } = useFinance();

  const [scope, setScope] = useState<'month' | 'year' | 'all'>('month');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionRecord | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{ name: string; dataUrl: string } | null>(null);
  const [newCatName, setNewCatName] = useState('');

  const [form, setForm] = useState({
    title: '',
    categoryId: expenseCategories[0]?.id ?? 'exp_cat_2',
    amount: 0,
    date: getTodayIST(),
    paymentMethod: 'UPI' as PaymentMethod,
    accountId: accounts[0]?.id ?? 'acc_salary',
    status: 'Paid' as PaymentStatus,
    recurring: false,
    description: '',
    receiptName: '',
    receiptDataUrl: '',
  });

  const expenseRows = useMemo(() => {
    const list = transactions
      .filter((t) => t.type === 'expense')
      .filter((t) => {
        if (scope === 'month') return isDateInMonth(t.date, selectedMonth, selectedYear);
        if (scope === 'year') return Number(t.date.slice(0, 4)) === selectedYear;
        return true;
      })
      .filter((t) => (categoryFilter === 'all' ? true : t.categoryId === categoryFilter))
      .filter(
        (t) =>
          !search.trim() ||
          t.title.toLowerCase().includes(search.toLowerCase()) ||
          t.categoryName.toLowerCase().includes(search.toLowerCase()) ||
          (t.description ?? '').toLowerCase().includes(search.toLowerCase())
      );

    return list.sort((a, b) =>
      sortBy === 'amount' ? b.amount - a.amount : b.date.localeCompare(a.date)
    );
  }, [transactions, scope, selectedMonth, selectedYear, categoryFilter, search, sortBy]);

  const totalSpent = expenseRows.reduce((s, r) => s + r.amount, 0);

  // Category spending for selected month vs budgets
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    expenseRows.forEach((tx) => {
      map.set(tx.categoryName, (map.get(tx.categoryName) ?? 0) + tx.amount);
    });
    return Array.from(map.entries())
      .map(([name, amount]) => {
        const budget = budgets.find((b) => b.categoryName.toLowerCase() === name.toLowerCase());
        const utilPct = budget && budget.monthlyLimit > 0 ? Math.round((amount / budget.monthlyLimit) * 100) : null;
        return { name, amount, budget, utilPct };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [expenseRows, budgets]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      categoryId: expenseCategories[1]?.id ?? expenseCategories[0]?.id ?? 'exp_cat_2',
      amount: 0,
      date: getTodayIST(),
      paymentMethod: 'UPI',
      accountId: accounts[0]?.id ?? 'acc_salary',
      status: 'Paid',
      recurring: false,
      description: '',
      receiptName: '',
      receiptDataUrl: '',
    });
    setModalOpen(true);
  };

  const openEdit = (tx: TransactionRecord) => {
    setEditing(tx);
    setForm({
      title: tx.title,
      categoryId: tx.categoryId,
      amount: tx.amount,
      date: tx.date,
      paymentMethod: tx.paymentMethod,
      accountId: tx.accountId,
      status: tx.status,
      recurring: tx.recurring,
      description: tx.description ?? tx.notes ?? '',
      receiptName: tx.receiptName ?? '',
      receiptDataUrl: tx.receiptDataUrl ?? '',
    });
    setModalOpen(true);
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notify('warning', 'Receipt too large', 'Please select an image or PDF smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        receiptName: file.name,
        receiptDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = expenseCategories.find((c) => c.id === form.categoryId);
    await saveTransaction({
      id: editing?.id,
      title: form.title.trim(),
      type: 'expense',
      categoryId: form.categoryId,
      categoryName: cat?.name ?? 'Other Expenses',
      amount: Number(form.amount),
      date: form.date,
      paymentMethod: form.paymentMethod,
      accountId: form.accountId,
      status: form.status,
      recurring: form.recurring,
      recurrenceDay: form.recurring ? Number(form.date.slice(8, 10)) : undefined,
      description: form.description,
      notes: form.description,
      receiptName: form.receiptName || undefined,
      receiptDataUrl: form.receiptDataUrl || undefined,
    });
    notify('success', editing ? 'Expense updated' : 'Expense recorded');
    setModalOpen(false);
  };

  const handleQuickAddCategory = async () => {
    if (!newCatName.trim()) return;
    await saveCategory({
      name: newCatName.trim(),
      type: 'expense',
      icon: 'Receipt',
      color: '#DC2626',
    });
    setNewCatName('');
  };

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Account';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
          {(['month', 'year', 'all'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                scope === s
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {s === 'month' ? formatFullMonthYear(selectedMonth, selectedYear) : s === 'year' ? `Year ${selectedYear}` : 'All Time'}
            </button>
          ))}
        </div>
        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add Expense</span>
        </button>
      </div>

      {/* Category Spending & Budget Utilization Strip */}
      {scope === 'month' && categoryBreakdown.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {categoryBreakdown.slice(0, 4).map((c) => {
            const exceeded = c.utilPct !== null && c.utilPct > 100;
            const warning = c.utilPct !== null && c.budget && c.utilPct >= c.budget.alertThresholdPercent && !exceeded;
            return (
              <div
                key={c.name}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300 truncate">{c.name}</span>
                  {c.utilPct !== null && (
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        exceeded
                          ? 'text-red-700 dark:text-red-400'
                          : warning
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {c.utilPct}%
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatINR(c.amount)}
                </div>
                {c.budget ? (
                  <div className="mt-2">
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          exceeded ? 'bg-red-600' : warning ? 'bg-amber-500' : 'bg-teal-600'
                        }`}
                        style={{ width: `${Math.min(100, c.utilPct ?? 0)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                      Limit: {formatINR(c.budget.monthlyLimit)}
                      {exceeded ? ' · Exceeded' : warning ? ' · Near limit' : ''}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-400">No monthly budget set</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            aria-label="Filter by expense category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="all">All Categories</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort expenses"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'date' | 'amount')}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="date">Sort: Latest Date</option>
            <option value="amount">Sort: Highest Amount</option>
          </select>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500">Total ({expenseRows.length} entries)</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {formatINR(totalSpent)}
          </div>
        </div>
      </div>

      {/* Expense Table */}
      {expenseRows.length === 0 ? (
        <EmptyState
          title="No expenses match this view"
          description="Log daily groceries, utility bills, rent, dining, or recurring household expenses."
          actionLabel="Add Expense"
          onAction={openAdd}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Account · Method</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {expenseRows.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatDateIN(tx.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                        <span>{tx.title}</span>
                        {tx.receiptDataUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setReceiptPreview({
                                name: tx.receiptName ?? 'Receipt',
                                dataUrl: tx.receiptDataUrl!,
                              })
                            }
                            className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                            title="View attached receipt"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {tx.description && (
                        <div className="text-xs text-slate-500 truncate max-w-xs">{tx.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {tx.categoryName}
                      {tx.recurring ? ' · Recurring' : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {accountName(tx.accountId)} · {tx.paymentMethod}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={tx.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-red-700 dark:text-red-400">
                      -{formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(tx)}
                        className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                        aria-label="Edit expense"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete expense?',
                            message: `Delete "${tx.title}" (${formatINR(tx.amount)})?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteTransaction(tx.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete expense"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Expense' : 'Record Expense'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClassName}>Expense Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Monthly Groceries or Electricity Bill"
              className={inputClassName}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Category</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className={inputClassName}
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={form.amount || ''}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Payment Method</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })}
                className={inputClassName}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Paid From Account</label>
              <select
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
                className={inputClassName}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Payment Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PaymentStatus })}
                className={inputClassName}
              >
                <option value="Paid">Paid</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Due Soon">Due Soon</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.recurring}
              onChange={(e) => setForm({ ...form, recurring: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>Recurring monthly bill or expense</span>
          </label>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Quick add custom expense category..."
              className={`${inputClassName} text-xs`}
            />
            <button type="button" onClick={handleQuickAddCategory} className={secondaryBtnClassName}>
              Add Category
            </button>
          </div>

          <div>
            <label className={labelClassName}>Description / Notes</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={inputClassName}
            />
          </div>

          <div>
            <label className={labelClassName}>Receipt Attachment (optional, max 1.5 MB)</label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleReceiptChange}
              className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border file:border-slate-300 dark:file:border-slate-700 file:bg-slate-50 dark:file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 dark:file:text-slate-200 cursor-pointer"
            />
            {form.receiptName && (
              <p className="mt-1 text-xs text-teal-700 dark:text-teal-400">Attached: {form.receiptName}</p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Expense' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview Modal */}
      <Modal
        open={!!receiptPreview}
        onClose={() => setReceiptPreview(null)}
        title={receiptPreview?.name ?? 'Receipt'}
      >
        {receiptPreview && (
          <div className="space-y-4">
            {receiptPreview.dataUrl.startsWith('data:image/') ? (
              <img
                src={receiptPreview.dataUrl}
                alt={receiptPreview.name}
                className="max-h-[65vh] w-auto mx-auto rounded-lg border border-slate-200 dark:border-slate-800"
              />
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Document attached ({receiptPreview.name}). Use the download button below to open it.
              </p>
            )}
            <div className="flex justify-end">
              <a
                href={receiptPreview.dataUrl}
                download={receiptPreview.name}
                className={primaryBtnClassName}
              >
                Download Receipt
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
