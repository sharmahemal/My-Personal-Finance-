import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { SalaryRecord } from '../types/finance';
import {
  buildSafeDate,
  formatDateIN,
  formatMonthYear,
  getCurrentMonthYearIST,
  MONTHS_LIST,
} from '../utils/date';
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

const emptySalaryForm = (defaultAccountId: string) => {
  const { month, year } = getCurrentMonthYearIST();
  return {
    salaryName: 'Monthly Salary',
    employer: '',
    basicSalary: 0,
    hra: 0,
    specialAllowance: 0,
    otherAllowances: 0,
    incentives: 0,
    bonus: 0,
    pf: 0,
    professionalTax: 200,
    otherDeductions: 0,
    creditDate: buildSafeDate(year, month, 1),
    month,
    year,
    accountId: defaultAccountId,
    credited: true,
    notes: '',
  };
};

export const SalaryPage: React.FC = () => {
  const { salaryRecords, accounts, saveSalary, deleteSalary, confirmAction } = useFinance();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SalaryRecord | null>(null);
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [form, setForm] = useState(() => emptySalaryForm(accounts[0]?.id ?? 'acc_salary'));

  const openCreate = () => {
    const latest = salaryRecords[0];
    if (latest) {
      const { month, year } = getCurrentMonthYearIST();
      setForm({
        salaryName: latest.salaryName,
        employer: latest.employer,
        basicSalary: latest.basicSalary,
        hra: latest.hra,
        specialAllowance: latest.specialAllowance,
        otherAllowances: latest.otherAllowances,
        incentives: 0,
        bonus: 0,
        pf: latest.pf,
        professionalTax: latest.professionalTax,
        otherDeductions: latest.otherDeductions,
        creditDate: buildSafeDate(year, month, 1),
        month,
        year,
        accountId: latest.accountId || accounts[0]?.id || '',
        credited: true,
        notes: '',
      });
    } else {
      setForm(emptySalaryForm(accounts[0]?.id ?? ''));
    }
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (sal: SalaryRecord) => {
    setEditing(sal);
    setForm({
      salaryName: sal.salaryName,
      employer: sal.employer,
      basicSalary: sal.basicSalary,
      hra: sal.hra,
      specialAllowance: sal.specialAllowance,
      otherAllowances: sal.otherAllowances,
      incentives: sal.incentives,
      bonus: sal.bonus,
      pf: sal.pf,
      professionalTax: sal.professionalTax,
      otherDeductions: sal.otherDeductions,
      creditDate: sal.creditDate,
      month: sal.month,
      year: sal.year,
      accountId: sal.accountId,
      credited: sal.credited,
      notes: sal.notes ?? '',
    });
    setModalOpen(true);
  };

  const computedGross =
    Number(form.basicSalary || 0) +
    Number(form.hra || 0) +
    Number(form.specialAllowance || 0) +
    Number(form.otherAllowances || 0) +
    Number(form.incentives || 0) +
    Number(form.bonus || 0);

  const computedDeductions =
    Number(form.pf || 0) + Number(form.professionalTax || 0) + Number(form.otherDeductions || 0);

  const computedNet = Math.max(0, computedGross - computedDeductions);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSalary({
      id: editing?.id,
      ...form,
      basicSalary: Number(form.basicSalary || 0),
      hra: Number(form.hra || 0),
      specialAllowance: Number(form.specialAllowance || 0),
      otherAllowances: Number(form.otherAllowances || 0),
      incentives: Number(form.incentives || 0),
      bonus: Number(form.bonus || 0),
      pf: Number(form.pf || 0),
      professionalTax: Number(form.professionalTax || 0),
      otherDeductions: Number(form.otherDeductions || 0),
      totalDeductions: computedDeductions,
      grossSalary: computedGross,
      netSalary: computedNet,
    });
    setModalOpen(false);
  };

  const availableYears = useMemo(() => {
    const set = new Set(salaryRecords.map((s) => s.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [salaryRecords]);

  const filtered = useMemo(
    () =>
      salaryRecords.filter((s) => (yearFilter === 'all' ? true : s.year === Number(yearFilter))),
    [salaryRecords, yearFilter]
  );

  const totalAnnualGross = filtered.reduce((s, r) => s + r.grossSalary, 0);
  const totalAnnualNet = filtered.reduce((s, r) => s + r.netSalary, 0);
  const totalDeductions = filtered.reduce((s, r) => s + r.totalDeductions, 0);

  // Increment comparison (latest vs earliest basic salary)
  const sortedAsc = [...salaryRecords].sort((a, b) => a.year - b.year || a.month - b.month);
  const firstSal = sortedAsc[0];
  const latestSal = sortedAsc[sortedAsc.length - 1];
  const incrementPct =
    firstSal && latestSal && firstSal.id !== latestSal.id && firstSal.grossSalary > 0
      ? (((latestSal.grossSalary - firstSal.grossSalary) / firstSal.grossSalary) * 100).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track monthly payslips, allowances, deductions, increments, and automatic bank credits
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter salary by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button type="button" onClick={openCreate} className={primaryBtnClassName}>
            <Plus className="h-4 w-4" />
            <span>Add Salary Slip</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Gross Earnings</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums">{formatINR(totalAnnualGross)}</p>
          <p className="mt-1 text-xs text-slate-500">{filtered.length} salary slips</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Net In-Hand</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totalAnnualNet)}
          </p>
          <p className="mt-1 text-xs text-slate-500">After PF, Prof Tax & TDS</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Deductions</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {formatINR(totalDeductions)}
          </p>
          <p className="mt-1 text-xs text-slate-500">PF + Tax + Other</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Gross Salary Growth</p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {incrementPct !== null ? `${Number(incrementPct) >= 0 ? '+' : ''}${incrementPct}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {latestSal ? `Latest: ${formatINR(latestSal.netSalary)} net` : 'Add slips to track increments'}
          </p>
        </div>
      </div>

      {/* Salary History Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No salary records yet"
          description="Record your monthly payslip breakdown (Basic, HRA, allowances, PF, tax) to track net in-hand pay and salary increments."
          actionLabel="Add First Salary Slip"
          onAction={openCreate}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Month</th>
                  <th className="py-3 px-4">Employer & Title</th>
                  <th className="py-3 px-4 text-right">Basic + HRA</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Deductions</th>
                  <th className="py-3 px-4 text-right">Net In-Hand</th>
                  <th className="py-3 px-4">Credit Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((sal) => (
                  <tr key={sal.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5 font-medium whitespace-nowrap">
                      {formatMonthYear(sal.month, sal.year)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{sal.salaryName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{sal.employer || '—'}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {formatINR(sal.basicSalary + sal.hra)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(sal.grossSalary)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                      -{formatINR(sal.totalDeductions)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatINR(sal.netSalary)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDateIN(sal.creditDate)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={sal.credited ? 'Paid' : 'Upcoming'} />
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(sal)}
                        className="p-1.5 text-slate-500 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                        aria-label="Edit salary"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete salary record?',
                            message: `Delete salary slip for ${formatMonthYear(sal.month, sal.year)}? Any linked salary credit transaction will also be removed.`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteSalary(sal.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete salary"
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

      {/* Salary Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Salary Slip' : 'Add Monthly Salary Slip'}
        subtitle="Gross and net in-hand figures recalculate automatically."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Salary Title</label>
              <input
                type="text"
                required
                value={form.salaryName}
                onChange={(e) => setForm({ ...form, salaryName: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Employer</label>
              <input
                type="text"
                required
                value={form.employer}
                onChange={(e) => setForm({ ...form, employer: e.target.value })}
                placeholder="Company name"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Month</label>
              <select
                value={form.month}
                onChange={(e) => setForm({ ...form, month: Number(e.target.value) })}
                className={inputClassName}
              >
                {MONTHS_LIST.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Year</label>
              <input
                type="number"
                required
                value={form.year}
                onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                className={inputClassName}
              />
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">Earnings (₹)</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { key: 'basicSalary', label: 'Basic Salary' },
                { key: 'hra', label: 'HRA' },
                { key: 'specialAllowance', label: 'Special Allowance' },
                { key: 'otherAllowances', label: 'Other Allowances' },
                { key: 'incentives', label: 'Incentives' },
                { key: 'bonus', label: 'Bonus' },
              ].map((f) => (
                <div key={f.key}>
                  <label className={labelClassName}>{f.label}</label>
                  <input
                    type="number"
                    min="0"
                    value={form[f.key as keyof typeof form] as number}
                    onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
                    className={`${inputClassName} font-mono tabular-nums`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">Deductions (₹)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClassName}>Provident Fund (PF)</label>
                <input
                  type="number"
                  min="0"
                  value={form.pf}
                  onChange={(e) => setForm({ ...form, pf: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Professional Tax</label>
                <input
                  type="number"
                  min="0"
                  value={form.professionalTax}
                  onChange={(e) => setForm({ ...form, professionalTax: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>TDS & Other Deductions</label>
                <input
                  type="number"
                  min="0"
                  value={form.otherDeductions}
                  onChange={(e) => setForm({ ...form, otherDeductions: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
            </div>
          </div>

          {/* Live Calculated Totals */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-xs text-slate-500">Gross Salary</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums">{formatINR(computedGross)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Total Deductions</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums text-red-700 dark:text-red-400">
                -{formatINR(computedDeductions)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Net In-Hand</div>
              <div className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatINR(computedNet)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Salary Credit Date</label>
              <input
                type="date"
                required
                value={form.creditDate}
                onChange={(e) => setForm({ ...form, creditDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Credit Account</label>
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
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.credited}
              onChange={(e) => setForm({ ...form, credited: e.target.checked })}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span>Record net salary credit in ledger & selected bank account</span>
          </label>

          <div>
            <label className={labelClassName}>Notes (optional)</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="e.g. Q3 performance incentive included"
              className={inputClassName}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Salary Slip' : 'Save Salary Slip'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
