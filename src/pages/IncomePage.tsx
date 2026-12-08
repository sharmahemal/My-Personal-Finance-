import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { PaymentMethod, TransactionRecord } from '../types/finance';
import { formatDateIN, formatFullMonthYear, getTodayIST, isDateInMonth } from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Bank Transfer',
  'UPI',
  'Cash',
  'Net Banking',
  'Cheque',
  'Debit Card',
];

export const IncomePage: React.FC = () => {
  const {
    transactions,
    incomeCategories,
    accounts,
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
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionRecord | null>(null);
  const [newCatName, setNewCatName] = useState('');

  const [form, setForm] = useState({
    title: '',
    categoryId: incomeCategories[0]?.id ?? 'inc_cat_1',
    amount: 0,
    date: getTodayIST(),
    paymentMethod: 'Bank Transfer' as PaymentMethod,
    accountId: accounts[0]?.id ?? 'acc_salary',
    recurring: false,
    notes: '',
  });

  const incomeRows = useMemo(() => {
    return transactions
      .filter((t) => t.type === 'income')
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
          t.categoryName.toLowerCase().includes(search.toLowerCase())
      );
  }, [transactions, scope, selectedMonth, selectedYear, categoryFilter, search]);

  const totalIncome = incomeRows.reduce((s, r) => s + r.amount, 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      categoryId: incomeCategories[1]?.id ?? incomeCategories[0]?.id ?? 'inc_cat_2',
      amount: 0,
      date: getTodayIST(),
      paymentMethod: 'Bank Transfer',
      accountId: accounts[0]?.id ?? 'acc_salary',
      recurring: false,
      notes: '',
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
      recurring: tx.recurring,
      notes: tx.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = incomeCategories.find((c) => c.id === form.categoryId);
    await saveTransaction({
      id: editing?.id,
      title: form.title.trim(),
      type: 'income',
      categoryId: form.categoryId,
      categoryName: cat?.name ?? 'Other Income',
      amount: Number(form.amount),
      date: form.date,
      paymentMethod: form.paymentMethod,
      accountId: form.accountId,
      status: 'Paid',
      recurring: form.recurring,
      notes: form.notes,
      relatedSalaryId: editing?.relatedSalaryId,
    });
    notify('success', editing ? 'Income updated' : 'Income recorded');
    setModalOpen(false);
  };

  const handleQuickAddCategory = async () => {
    if (!newCatName.trim()) return;
    await saveCategory({
      name: newCatName.trim(),
      type: 'income',
      icon: 'PlusCircle',
      color: '#0F766E',
    });
    setNewCatName('');
  };

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? 'Account';

  return (
    <div className="space-y-6">
      {/* Toolbar */}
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
          <span>Add Income</span>
        </button>
      </div>

      {/* Filters + Total */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search income..."
              className={`${inputClassName} pl-9`}
            />
          </div>
          <select
            aria-label="Filter by income category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="all">All Categories</option>
            {incomeCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500 dark:text-slate-400">Filtered Total ({incomeRows.length} entries)</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totalIncome)}
          </div>
        </div>
      </div>

      {/* Table */}
      {incomeRows.length === 0 ? (
        <EmptyState
          title="No income entries found"
          description="Record salary, freelancing, rental, interest, or business income to keep cash flow reports accurate."
          actionLabel="Record Income"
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
                  <th className="py-3 px-4">Frequency</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {incomeRows.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatDateIN(tx.date)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      <div>{tx.title}</div>
                      {tx.notes && <div className="text-xs font-normal text-slate-500 truncate max-w-xs">{tx.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{tx.categoryName}</td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {accountName(tx.accountId)} · {tx.paymentMethod}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {tx.recurring ? 'Recurring' : 'One-time'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      +{formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(tx)}
                        className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                        aria-label="Edit income"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete income entry?',
                            message: `Delete "${tx.title}" (${formatINR(tx.amount)})? Account balance will recalculate automatically.`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteTransaction(tx.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete income"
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

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Income Entry' : 'Record Income'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClassName}>Income Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Consulting Retainer or FD Interest"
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
                {incomeCategories.map((c) => (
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
              <label className={labelClassName}>Deposit Account</label>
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
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.recurring}
                  onChange={(e) => setForm({ ...form, recurring: e.target.checked })}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>Recurring income</span>
              </label>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Quick add custom income category..."
              className={`${inputClassName} text-xs`}
            />
            <button type="button" onClick={handleQuickAddCategory} className={secondaryBtnClassName}>
              Add Category
            </button>
          </div>

          <div>
            <label className={labelClassName}>Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputClassName}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Income' : 'Save Income'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
