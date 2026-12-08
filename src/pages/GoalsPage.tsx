import React, { useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { FinancialGoalRecord } from '../types/finance';
import { addMonthsSafe, formatDateIN, getTodayIST } from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const GOAL_CATEGORIES = [
  'Emergency Fund',
  'Loan-Free Goal',
  'Home Renovation',
  'Child Education',
  'Vacation',
  'Retirement',
  'Vehicle Purchase',
  'Other',
];

export const GoalsPage: React.FC = () => {
  const { financialGoals, saveGoal, deleteGoal, confirmAction } = useFinance();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FinancialGoalRecord | null>(null);
  const [contributeGoal, setContributeGoal] = useState<FinancialGoalRecord | null>(null);
  const [contributionAmount, setContributionAmount] = useState(10000);

  const [form, setForm] = useState({
    name: '',
    category: 'Emergency Fund',
    targetAmount: 500000,
    currentSavedAmount: 0,
    targetDate: addMonthsSafe(getTodayIST(), 24),
    monthlyContribution: 15000,
    notes: '',
  });

  const totalTarget = financialGoals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = financialGoals.reduce((s, g) => s + g.currentSavedAmount, 0);
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Emergency Fund',
      targetAmount: 500000,
      currentSavedAmount: 0,
      targetDate: addMonthsSafe(getTodayIST(), 24),
      monthlyContribution: 15000,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g: FinancialGoalRecord) => {
    setEditing(g);
    setForm({
      name: g.name,
      category: g.category,
      targetAmount: g.targetAmount,
      currentSavedAmount: g.currentSavedAmount,
      targetDate: g.targetDate,
      monthlyContribution: g.monthlyContribution,
      notes: g.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveGoal({
      id: editing?.id,
      name: form.name.trim(),
      category: form.category,
      targetAmount: Number(form.targetAmount),
      currentSavedAmount: Number(form.currentSavedAmount),
      targetDate: form.targetDate,
      monthlyContribution: Number(form.monthlyContribution),
      notes: form.notes.trim() || undefined,
    });
    setModalOpen(false);
  };

  const handleAddContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributeGoal) return;
    await saveGoal({
      ...contributeGoal,
      currentSavedAmount: contributeGoal.currentSavedAmount + Number(contributionAmount),
    });
    setContributeGoal(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Track savings milestones and projected completion dates based on monthly contributions.
        </p>
        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add Financial Goal</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Goal Targets</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalTarget)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Saved Across Goals</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totalSaved)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Overall Completion</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {overallPct}%
          </p>
        </div>
      </div>

      {financialGoals.length === 0 ? (
        <EmptyState
          title="No financial goals created"
          description="Set targets for your emergency fund, home loan freedom, child education, or retirement."
          actionLabel="Create First Goal"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {financialGoals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentSavedAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentSavedAmount);
            const monthsNeeded =
              remaining === 0
                ? 0
                : goal.monthlyContribution > 0
                  ? Math.ceil(remaining / goal.monthlyContribution)
                  : null;
            const estDate =
              monthsNeeded === 0
                ? 'Achieved'
                : monthsNeeded !== null
                  ? formatDateIN(addMonthsSafe(getTodayIST(), monthsNeeded))
                  : 'Set monthly contribution';

            return (
              <div
                key={goal.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      {goal.category} · Target Date {formatDateIN(goal.targetDate)}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {goal.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(goal)}
                      className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                      aria-label="Edit goal"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        confirmAction({
                          title: 'Delete financial goal?',
                          message: `Delete "${goal.name}"?`,
                          confirmLabel: 'Delete',
                          onConfirm: () => deleteGoal(goal.id),
                        })
                      }
                      className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between font-mono text-sm tabular-nums">
                    <span className="font-semibold">
                      {formatINR(goal.currentSavedAmount)}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        / {formatINR(goal.targetAmount)}
                      </span>
                    </span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400">{pct}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500 tabular-nums">
                    Monthly: <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{formatINR(goal.monthlyContribution)}</span> · Est. Completion: <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{estDate}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setContributeGoal(goal);
                      setContributionAmount(goal.monthlyContribution || 5000);
                    }}
                    className="rounded-lg border border-teal-600/30 bg-teal-600/10 px-3 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-600/20 cursor-pointer"
                  >
                    + Add Savings
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Financial Goal' : 'Create Financial Goal'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClassName}>Goal Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. 6-Month Emergency Fund"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClassName}
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Target Date</label>
              <input
                type="date"
                required
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Target Amount (₹)</label>
              <input
                type="number"
                required
                min="1000"
                value={form.targetAmount}
                onChange={(e) => setForm({ ...form, targetAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Current Saved Amount (₹)</label>
              <input
                type="number"
                min="0"
                value={form.currentSavedAmount}
                onChange={(e) => setForm({ ...form, currentSavedAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Planned Monthly Contribution (₹)</label>
              <input
                type="number"
                min="0"
                value={form.monthlyContribution}
                onChange={(e) => setForm({ ...form, monthlyContribution: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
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
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Goal' : 'Save Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Contribution Modal */}
      <Modal
        open={!!contributeGoal}
        onClose={() => setContributeGoal(null)}
        title={contributeGoal ? `Log Contribution — ${contributeGoal.name}` : ''}
      >
        {contributeGoal && (
          <form onSubmit={handleAddContribution} className="space-y-4">
            <div>
              <label className={labelClassName}>Contribution Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                value={contributionAmount}
                onChange={(e) => setContributionAmount(Number(e.target.value))}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setContributeGoal(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Add to Goal
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
