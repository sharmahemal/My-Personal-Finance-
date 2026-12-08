import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { BudgetRecord } from '../types/finance';
import { formatFullMonthYear, isDateInMonth } from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

export const BudgetsPage: React.FC = () => {
  const {
    budgets,
    expenseCategories,
    transactions,
    selectedMonth,
    selectedYear,
    saveBudget,
    deleteBudget,
    confirmAction,
  } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetRecord | null>(null);
  const [form, setForm] = useState({
    categoryId: expenseCategories[0]?.id ?? 'exp_cat_2',
    monthlyLimit: 10000,
    alertThresholdPercent: 80,
    notes: '',
  });

  const rows = useMemo(() => {
    const monthExpenses = transactions.filter(
      (t) => t.type === 'expense' && isDateInMonth(t.date, selectedMonth, selectedYear)
    );
    return budgets.map((b) => {
      const spent = monthExpenses
        .filter((t) => t.categoryId === b.categoryId || t.categoryName.toLowerCase() === b.categoryName.toLowerCase())
        .reduce((s, t) => s + t.amount, 0);
      const remaining = b.monthlyLimit - spent;
      const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
      const status = pct > 100 ? 'Exceeded' : pct >= b.alertThresholdPercent ? 'Near Limit' : 'On Track';
      return { ...b, spent, remaining, pct, status };
    });
  }, [budgets, transactions, selectedMonth, selectedYear]);

  const totalBudget = rows.reduce((s, r) => s + r.monthlyLimit, 0);
  const totalSpentAgainstBudgets = rows.reduce((s, r) => s + r.spent, 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      categoryId: expenseCategories[0]?.id ?? 'exp_cat_2',
      monthlyLimit: 10000,
      alertThresholdPercent: 80,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (b: BudgetRecord) => {
    setEditing(b);
    setForm({
      categoryId: b.categoryId,
      monthlyLimit: b.monthlyLimit,
      alertThresholdPercent: b.alertThresholdPercent,
      notes: b.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = expenseCategories.find((c) => c.id === form.categoryId);
    await saveBudget({
      id: editing?.id,
      categoryId: form.categoryId,
      categoryName: cat?.name ?? 'Category',
      monthlyLimit: Number(form.monthlyLimit),
      alertThresholdPercent: Number(form.alertThresholdPercent),
      notes: form.notes,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tracking category spending limits for {formatFullMonthYear(selectedMonth, selectedYear)}
          </p>
        </div>
        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add Budget Limit</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Monthly Budget</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalBudget)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Spent in Budgeted Categories</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {formatINR(totalSpentAgainstBudgets)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Remaining Headroom</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              totalBudget - totalSpentAgainstBudgets >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {formatINR(totalBudget - totalSpentAgainstBudgets)}
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No category budgets configured"
          description="Set monthly spending limits for groceries, dining, fuel, or shopping to receive real-time utilization alerts."
          actionLabel="Create First Budget"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((row) => (
            <div
              key={row.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {row.categoryName}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Alert at {row.alertThresholdPercent}% ·{' '}
                    <span
                      className={`font-semibold ${
                        row.status === 'Exceeded'
                          ? 'text-red-700 dark:text-red-400'
                          : row.status === 'Near Limit'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {row.status}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(row)}
                    className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                    aria-label="Edit budget"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      confirmAction({
                        title: 'Delete budget?',
                        message: `Remove monthly limit for ${row.categoryName}?`,
                        confirmLabel: 'Delete',
                        onConfirm: () => deleteBudget(row.id),
                      })
                    }
                    className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                    aria-label="Delete budget"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex items-baseline justify-between font-mono text-sm tabular-nums">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatINR(row.spent)}{' '}
                  <span className="text-xs font-normal text-slate-500">of {formatINR(row.monthlyLimit)}</span>
                </span>
                <span className="font-semibold">{row.pct}%</span>
              </div>

              <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    row.status === 'Exceeded'
                      ? 'bg-red-600'
                      : row.status === 'Near Limit'
                        ? 'bg-amber-500'
                        : 'bg-teal-600'
                  }`}
                  style={{ width: `${Math.min(100, row.pct)}%` }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>
                  {row.remaining >= 0
                    ? `Remaining: ${formatINR(row.remaining)}`
                    : `Over budget by ${formatINR(Math.abs(row.remaining))}`}
                </span>
                {row.notes && <span className="truncate max-w-[180px]">{row.notes}</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category Budget' : 'Create Category Budget'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClassName}>Expense Category</label>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Monthly Limit (₹)</label>
              <input
                type="number"
                required
                min="100"
                value={form.monthlyLimit}
                onChange={(e) => setForm({ ...form, monthlyLimit: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Alert Threshold (%)</label>
              <input
                type="number"
                required
                min="10"
                max="100"
                value={form.alertThresholdPercent}
                onChange={(e) => setForm({ ...form, alertThresholdPercent: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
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
              {editing ? 'Update Budget' : 'Save Budget'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
