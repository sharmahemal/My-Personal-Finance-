import React, { useMemo, useState } from 'react';
import { Calculator, Edit2, Plus, Scale, Table2, Trash2, TrendingDown } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { LoanRecord, LoanType } from '../types/finance';
import { addMonthsSafe, formatDateIN, getTodayIST } from '../utils/date';
import { calculateReducingBalanceEMI, formatINR, generateLoanAmortization } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const LOAN_TYPES: LoanType[] = [
  'Home Loan',
  'Home Loan Top-up',
  'Personal Loan',
  'Car Loan',
  'Education Loan',
  'Business Loan',
  'Other Loan',
];

export const LoansPage: React.FC = () => {
  const {
    loans,
    accounts,
    saveLoan,
    deleteLoan,
    addLoanPrepayment,
    reconcileLoanBalance,
    confirmAction,
  } = useFinance();

  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editing, setEditing] = useState<LoanRecord | null>(null);
  const [amortLoan, setAmortLoan] = useState<LoanRecord | null>(null);
  const [scenarioExtraMonthly, setScenarioExtraMonthly] = useState(5000);
  const [prepayLoan, setPrepayLoan] = useState<LoanRecord | null>(null);
  const [reconcileLoan, setReconcileLoan] = useState<LoanRecord | null>(null);

  const [form, setForm] = useState({
    loanName: '',
    loanType: 'Home Loan' as LoanType,
    lender: '',
    originalAmount: 2500000,
    outstandingPrincipal: 2500000,
    interestRate: 8.5,
    interestType: 'Floating' as 'Fixed' | 'Floating',
    startDate: getTodayIST(),
    tenureMonths: 180,
    emiAmount: 0,
    emiDueDay: 5,
    emiFrequency: 'Monthly' as 'Monthly' | 'Quarterly',
    accountRef: '',
    linkedAccountId: accounts[0]?.id ?? 'acc_salary',
    reminderDaysBefore: 2,
    notes: '',
  });

  const [prepayForm, setPrepayForm] = useState({
    date: getTodayIST(),
    amount: 50000,
    accountId: accounts[0]?.id ?? 'acc_savings',
    notes: '',
  });

  const [reconcileForm, setReconcileForm] = useState({
    date: getTodayIST(),
    lenderBalance: 0,
    notes: 'Synced with bank statement',
  });

  const totalOutstanding = loans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const totalOriginal = loans.reduce((s, l) => s + l.originalAmount, 0);
  const totalMonthlyEmi = loans.filter((l) => l.outstandingPrincipal > 0).reduce((s, l) => s + l.emiAmount, 0);
  const totalPrincipalPaid = Math.max(0, totalOriginal - totalOutstanding);

  const openAdd = () => {
    const start = getTodayIST();
    const emi = calculateReducingBalanceEMI(2500000, 8.5, 180);
    setEditing(null);
    setForm({
      loanName: '',
      loanType: 'Home Loan',
      lender: '',
      originalAmount: 2500000,
      outstandingPrincipal: 2500000,
      interestRate: 8.5,
      interestType: 'Floating',
      startDate: start,
      tenureMonths: 180,
      emiAmount: emi,
      emiDueDay: 5,
      emiFrequency: 'Monthly',
      accountRef: '',
      linkedAccountId: accounts[0]?.id ?? 'acc_salary',
      reminderDaysBefore: 2,
      notes: '',
    });
    setLoanModalOpen(true);
  };

  const openEdit = (l: LoanRecord) => {
    setEditing(l);
    setForm({
      loanName: l.loanName,
      loanType: l.loanType,
      lender: l.lender,
      originalAmount: l.originalAmount,
      outstandingPrincipal: l.outstandingPrincipal,
      interestRate: l.interestRate,
      interestType: l.interestType,
      startDate: l.startDate,
      tenureMonths: l.tenureMonths,
      emiAmount: l.emiAmount,
      emiDueDay: l.emiDueDay,
      emiFrequency: l.emiFrequency,
      accountRef: l.accountRef ?? '',
      linkedAccountId: l.linkedAccountId ?? accounts[0]?.id ?? '',
      reminderDaysBefore: l.reminderDaysBefore ?? 2,
      notes: l.notes ?? '',
    });
    setLoanModalOpen(true);
  };

  const handleRecalcEmi = () => {
    const emi = calculateReducingBalanceEMI(form.originalAmount, form.interestRate, form.tenureMonths);
    setForm((prev) => ({ ...prev, emiAmount: emi }));
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    const emi =
      form.emiAmount > 0
        ? Number(form.emiAmount)
        : calculateReducingBalanceEMI(form.originalAmount, form.interestRate, form.tenureMonths);
    const endDate = addMonthsSafe(form.startDate, form.tenureMonths, form.emiDueDay);
    await saveLoan({
      id: editing?.id,
      loanName: form.loanName.trim(),
      loanType: form.loanType,
      lender: form.lender.trim(),
      originalAmount: Number(form.originalAmount),
      outstandingPrincipal: Number(form.outstandingPrincipal),
      estimatedOutstandingPrincipal: editing?.estimatedOutstandingPrincipal ?? Number(form.outstandingPrincipal),
      interestRate: Number(form.interestRate),
      interestType: form.interestType,
      startDate: form.startDate,
      endDate,
      tenureMonths: Number(form.tenureMonths),
      emiAmount: emi,
      emiDueDay: Number(form.emiDueDay),
      emiFrequency: form.emiFrequency,
      accountRef: form.accountRef.trim() || undefined,
      linkedAccountId: form.linkedAccountId || undefined,
      reminderDaysBefore: Number(form.reminderDaysBefore),
      prepayments: editing?.prepayments ?? [],
      reconciliations: editing?.reconciliations ?? [],
      notes: form.notes.trim() || undefined,
    });
    setLoanModalOpen(false);
  };

  const amortBase = useMemo(
    () => (amortLoan ? generateLoanAmortization(amortLoan, getTodayIST(), 0) : null),
    [amortLoan]
  );

  const amortAccelerated = useMemo(
    () =>
      amortLoan && scenarioExtraMonthly > 0
        ? generateLoanAmortization(amortLoan, getTodayIST(), scenarioExtraMonthly)
        : null,
    [amortLoan, scenarioExtraMonthly]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Reducing-balance loan tracker distinguishing estimated amortization balances from actual lender-reconciled statements.
        </p>
        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add Loan</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Outstanding Principal (Actual)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {formatINR(totalOutstanding)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Principal Repaid</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totalPrincipalPaid)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Monthly EMI Obligation</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalMonthlyEmi)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Original Sanctioned Debt</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalOriginal)}</p>
        </div>
      </div>

      {/* Loan Cards */}
      {loans.length === 0 ? (
        <EmptyState
          title="No loans recorded"
          description="Track home loans, personal loans, car loans, or education loans with accurate amortization schedules and prepayment scenarios."
          actionLabel="Add First Loan"
          onAction={openAdd}
        />
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => {
            const amort = generateLoanAmortization(loan, getTodayIST());
            const paidPct =
              loan.originalAmount > 0
                ? Math.min(100, Math.round(((loan.originalAmount - loan.outstandingPrincipal) / loan.originalAmount) * 100))
                : 0;
            const variance = loan.outstandingPrincipal - amort.estimatedCurrentPrincipal;

            return (
              <div
                key={loan.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {loan.loanType} · {loan.lender} · {loan.interestRate}% ({loan.interestType})
                      {loan.accountRef ? ` · Ref ${loan.accountRef}` : ''}
                    </div>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {loan.loanName}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAmortLoan(loan);
                        setScenarioExtraMonthly(5000);
                      }}
                      className={secondaryBtnClassName}
                    >
                      <Table2 className="h-3.5 w-3.5" />
                      <span>Schedule & Scenarios</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrepayLoan(loan);
                        setPrepayForm({
                          date: getTodayIST(),
                          amount: 50000,
                          accountId: loan.linkedAccountId ?? accounts[0]?.id ?? '',
                          notes: '',
                        });
                      }}
                      className={secondaryBtnClassName}
                    >
                      <TrendingDown className="h-3.5 w-3.5" />
                      <span>Prepay Principal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReconcileLoan(loan);
                        setReconcileForm({
                          date: getTodayIST(),
                          lenderBalance: loan.outstandingPrincipal,
                          notes: 'Synced with latest lender statement',
                        });
                      }}
                      className={secondaryBtnClassName}
                    >
                      <Scale className="h-3.5 w-3.5" />
                      <span>Reconcile Lender</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(loan)}
                      className="p-2 text-slate-500 hover:text-teal-700 cursor-pointer"
                      aria-label="Edit loan"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        confirmAction({
                          title: 'Delete loan?',
                          message: `Delete "${loan.loanName}"? Existing EMI transactions remain in your transaction history.`,
                          confirmLabel: 'Delete',
                          onConfirm: () => deleteLoan(loan.id),
                        })
                      }
                      className="p-2 text-slate-500 hover:text-red-600 cursor-pointer"
                      aria-label="Delete loan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="text-[11px] text-slate-500">Actual Outstanding</div>
                    <div className="mt-0.5 font-mono text-base font-semibold tabular-nums text-red-700 dark:text-red-400">
                      {formatINR(loan.outstandingPrincipal)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Estimated (Amortization)</div>
                    <div className="mt-0.5 font-mono text-base font-medium tabular-nums text-slate-700 dark:text-slate-300">
                      {formatINR(amort.estimatedCurrentPrincipal)}
                    </div>
                    {Math.abs(variance) > 100 && (
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Diff: {variance > 0 ? '+' : ''}{formatINR(variance)}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Monthly EMI (Day {loan.emiDueDay})</div>
                    <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">
                      {formatINR(loan.emiAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Total Interest (Est.)</div>
                    <div className="mt-0.5 font-mono text-base font-medium tabular-nums">
                      {formatINR(amort.totalInterestPayable)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Remaining Tenure</div>
                    <div className="mt-0.5 font-mono text-base font-medium tabular-nums">
                      {amort.remainingMonthsFromToday} mos
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Est. Closure Date</div>
                    <div className="mt-0.5 font-mono text-sm font-medium tabular-nums">
                      {formatDateIN(amort.estimatedClosureDate)}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-500 mb-1 tabular-nums">
                    <span>Principal Repaid: {paidPct}% ({formatINR(loan.originalAmount - loan.outstandingPrincipal)} of {formatINR(loan.originalAmount)})</span>
                    <span>
                      {(loan.prepayments?.length ?? 0) > 0
                        ? `${loan.prepayments.length} extra prepayment${loan.prepayments.length > 1 ? 's' : ''}`
                        : 'No prepayments yet'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-teal-600" style={{ width: `${paidPct}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Loan Modal */}
      <Modal
        open={loanModalOpen}
        onClose={() => setLoanModalOpen(false)}
        title={editing ? 'Edit Loan Account' : 'Add Loan Account'}
        size="lg"
      >
        <form onSubmit={handleSaveLoan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Loan Name</label>
              <input
                type="text"
                required
                value={form.loanName}
                onChange={(e) => setForm({ ...form, loanName: e.target.value })}
                placeholder="e.g. HDFC Home Loan"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Loan Type</label>
              <select
                value={form.loanType}
                onChange={(e) => setForm({ ...form, loanType: e.target.value as LoanType })}
                className={inputClassName}
              >
                {LOAN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Bank / Lender</label>
              <input
                type="text"
                required
                value={form.lender}
                onChange={(e) => setForm({ ...form, lender: e.target.value })}
                placeholder="e.g. SBI, HDFC Bank"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Loan Account Ref (optional)</label>
              <input
                type="text"
                value={form.accountRef}
                onChange={(e) => setForm({ ...form, accountRef: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Original Loan Amount (₹)</label>
              <input
                type="number"
                required
                min="1000"
                value={form.originalAmount}
                onChange={(e) => setForm({ ...form, originalAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Current Outstanding Principal (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={form.outstandingPrincipal}
                onChange={(e) => setForm({ ...form, outstandingPrincipal: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Annual Interest Rate (%)</label>
              <input
                type="number"
                required
                step="0.05"
                min="0"
                value={form.interestRate}
                onChange={(e) => setForm({ ...form, interestRate: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Interest Type</label>
              <select
                value={form.interestType}
                onChange={(e) => setForm({ ...form, interestType: e.target.value as 'Fixed' | 'Floating' })}
                className={inputClassName}
              >
                <option value="Floating">Floating</option>
                <option value="Fixed">Fixed</option>
              </select>
            </div>
            <div>
              <label className={labelClassName}>Start Date</label>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Tenure (Months)</label>
              <input
                type="number"
                required
                min="1"
                max="480"
                value={form.tenureMonths}
                onChange={(e) => setForm({ ...form, tenureMonths: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Monthly EMI (₹)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  required
                  min="1"
                  value={form.emiAmount}
                  onChange={(e) => setForm({ ...form, emiAmount: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
                <button
                  type="button"
                  onClick={handleRecalcEmi}
                  className={secondaryBtnClassName}
                  title="Calculate standard reducing-balance EMI"
                >
                  <Calculator className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <label className={labelClassName}>EMI Due Day (1–31)</label>
              <input
                type="number"
                required
                min="1"
                max="31"
                value={form.emiDueDay}
                onChange={(e) => setForm({ ...form, emiDueDay: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Debit Account</label>
              <select
                value={form.linkedAccountId}
                onChange={(e) => setForm({ ...form, linkedAccountId: e.target.value })}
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
              <label className={labelClassName}>Reminder (Days Before Due)</label>
              <input
                type="number"
                min="0"
                max="15"
                value={form.reminderDaysBefore}
                onChange={(e) => setForm({ ...form, reminderDaysBefore: Number(e.target.value) })}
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
            <button type="button" onClick={() => setLoanModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Loan' : 'Save Loan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Amortization & Scenario Modal */}
      <Modal
        open={!!amortLoan}
        onClose={() => setAmortLoan(null)}
        title={amortLoan ? `${amortLoan.loanName} — Amortization & Scenarios` : ''}
        subtitle="Estimated reducing-balance schedule. Compare extra monthly principal contribution impact."
        size="xl"
      >
        {amortLoan && amortBase && (
          <div className="space-y-5">
            {/* Scenario Simulator */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Repayment Scenario Comparator
                  </h4>
                  <p className="text-xs text-slate-500">
                    Simulate paying extra principal every month alongside your regular EMI
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-600 dark:text-slate-300">Extra ₹/month:</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={scenarioExtraMonthly}
                    onChange={(e) => setScenarioExtraMonthly(Number(e.target.value))}
                    className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              {amortAccelerated && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                    <div className="text-slate-500">Baseline Interest</div>
                    <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
                      {formatINR(amortBase.totalInterestPayable)}
                    </div>
                    <div className="text-slate-400">Closes {formatDateIN(amortBase.estimatedClosureDate)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                    <div className="text-slate-500">With +{formatINR(scenarioExtraMonthly)}/mo</div>
                    <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatINR(amortAccelerated.totalInterestPayable)}
                    </div>
                    <div className="text-slate-400">Closes {formatDateIN(amortAccelerated.estimatedClosureDate)}</div>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                    <div className="text-slate-500">Estimated Interest Saved</div>
                    <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatINR(Math.max(0, amortBase.totalInterestPayable - amortAccelerated.totalInterestPayable))}
                    </div>
                    <div className="text-slate-400">
                      {Math.max(0, amortBase.rows.length - amortAccelerated.rows.length)} months earlier
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Amortization Table */}
            <div className="max-h-80 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Opening</th>
                    <th className="py-2.5 px-3 text-right">EMI</th>
                    <th className="py-2.5 px-3 text-right">Principal</th>
                    <th className="py-2.5 px-3 text-right">Interest</th>
                    <th className="py-2.5 px-3 text-right">Prepay</th>
                    <th className="py-2.5 px-3 text-right">Closing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
                  {amortBase.rows.map((r) => (
                    <tr key={r.installment}>
                      <td className="py-2 px-3 text-slate-500">{r.installment}</td>
                      <td className="py-2 px-3">{formatDateIN(r.date)}</td>
                      <td className="py-2 px-3 text-right">{formatINR(r.openingBalance)}</td>
                      <td className="py-2 px-3 text-right">{formatINR(r.emi)}</td>
                      <td className="py-2 px-3 text-right text-emerald-700 dark:text-emerald-400">
                        {formatINR(r.principalPaid)}
                      </td>
                      <td className="py-2 px-3 text-right text-red-700 dark:text-red-400">
                        {formatINR(r.interestPaid)}
                      </td>
                      <td className="py-2 px-3 text-right text-teal-700 dark:text-teal-400">
                        {r.extraPrepayment > 0 ? formatINR(r.extraPrepayment) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold">{formatINR(r.closingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>

      {/* Prepayment Modal */}
      <Modal
        open={!!prepayLoan}
        onClose={() => setPrepayLoan(null)}
        title={prepayLoan ? `Extra Principal Prepayment — ${prepayLoan.loanName}` : ''}
      >
        {prepayLoan && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await addLoanPrepayment(prepayLoan.id, {
                date: prepayForm.date,
                amount: Number(prepayForm.amount),
                accountId: prepayForm.accountId || undefined,
                notes: prepayForm.notes,
              });
              setPrepayLoan(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClassName}>Prepayment Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={prepayForm.amount}
                  onChange={(e) => setPrepayForm({ ...prepayForm, amount: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Payment Date</label>
                <input
                  type="date"
                  required
                  value={prepayForm.date}
                  onChange={(e) => setPrepayForm({ ...prepayForm, date: e.target.value })}
                  className={inputClassName}
                />
              </div>
            </div>
            <div>
              <label className={labelClassName}>Paid From Account</label>
              <select
                value={prepayForm.accountId}
                onChange={(e) => setPrepayForm({ ...prepayForm, accountId: e.target.value })}
                className={inputClassName}
              >
                <option value="">Do not create cash ledger debit</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Notes</label>
              <input
                type="text"
                value={prepayForm.notes}
                onChange={(e) => setPrepayForm({ ...prepayForm, notes: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setPrepayLoan(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Record Prepayment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Lender Reconciliation Modal */}
      <Modal
        open={!!reconcileLoan}
        onClose={() => setReconcileLoan(null)}
        title={reconcileLoan ? `Reconcile Lender Balance — ${reconcileLoan.loanName}` : ''}
        subtitle="Sync your tracked outstanding principal with your bank's official statement."
      >
        {reconcileLoan && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await reconcileLoanBalance(reconcileLoan.id, {
                date: reconcileForm.date,
                lenderBalance: Number(reconcileForm.lenderBalance),
                estimatedBalanceAtTime: reconcileLoan.estimatedOutstandingPrincipal,
                notes: reconcileForm.notes,
              });
              setReconcileLoan(null);
            }}
            className="space-y-4"
          >
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs flex justify-between">
              <span className="text-slate-500">Current Amortization Estimate:</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatINR(reconcileLoan.estimatedOutstandingPrincipal)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClassName}>Actual Lender Balance (₹)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={reconcileForm.lenderBalance}
                  onChange={(e) => setReconcileForm({ ...reconcileForm, lenderBalance: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Statement Date</label>
                <input
                  type="date"
                  required
                  value={reconcileForm.date}
                  onChange={(e) => setReconcileForm({ ...reconcileForm, date: e.target.value })}
                  className={inputClassName}
                />
              </div>
            </div>
            <div>
              <label className={labelClassName}>Statement Notes</label>
              <input
                type="text"
                value={reconcileForm.notes}
                onChange={(e) => setReconcileForm({ ...reconcileForm, notes: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setReconcileLoan(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Apply Reconciled Balance
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
