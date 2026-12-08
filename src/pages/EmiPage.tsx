import React, { useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { EmiScheduleRecord, PaymentStatus } from '../types/finance';
import {
  buildSafeDate,
  derivePaymentStatus,
  formatDateIN,
  formatFullMonthYear,
  getMonthKey,
  getTodayIST,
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

export const EmiPage: React.FC = () => {
  const {
    emiSchedules,
    loans,
    accounts,
    selectedMonth,
    selectedYear,
    generateEmisForMonth,
    saveEmi,
    updateEmiPaymentStatus,
    deleteEmi,
    confirmAction,
    notify,
  } = useFinance();

  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [loanFilter, setLoanFilter] = useState<string>('all');
  const [payModalEmi, setPayModalEmi] = useState<EmiScheduleRecord | null>(null);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  const [payForm, setPayForm] = useState({
    status: 'Paid' as PaymentStatus,
    paidAmount: 0,
    paymentDate: getTodayIST(),
    accountId: accounts[0]?.id ?? 'acc_salary',
    transactionRef: '',
    lateFee: 0,
    notes: '',
  });

  const [customForm, setCustomForm] = useState({
    loanId: loans[0]?.id ?? '',
    emiAmount: loans[0]?.emiAmount ?? 0,
    dueDate: buildSafeDate(selectedYear, selectedMonth, loans[0]?.emiDueDay ?? 5),
    reminderDaysBefore: 2,
    notes: '',
  });

  const monthKey = getMonthKey(selectedYear, selectedMonth);

  const rows = useMemo(() => {
    return emiSchedules
      .filter((e) => (scope === 'month' ? e.periodKey === monthKey : true))
      .filter((e) => (loanFilter === 'all' ? true : e.loanId === loanFilter))
      .map((e) => ({ ...e, computedStatus: derivePaymentStatus(e.dueDate, e.status) }));
  }, [emiSchedules, scope, monthKey, loanFilter]);

  const totalScheduled = rows.reduce((s, r) => s + r.emiAmount, 0);
  const totalPaid = rows.reduce((s, r) => s + r.paidAmount + (r.lateFee ?? 0), 0);
  const pendingCount = rows.filter((r) => r.computedStatus !== 'Paid').length;

  const openPayModal = (emi: EmiScheduleRecord) => {
    setPayModalEmi(emi);
    setPayForm({
      status: emi.status === 'Partial' ? 'Paid' : 'Paid',
      paidAmount: emi.emiAmount,
      paymentDate: emi.paymentDate ?? getTodayIST(),
      accountId: emi.accountId ?? accounts[0]?.id ?? 'acc_salary',
      transactionRef: emi.transactionRef ?? '',
      lateFee: emi.lateFee ?? 0,
      notes: emi.notes ?? '',
    });
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalEmi) return;
    await updateEmiPaymentStatus(payModalEmi.id, payForm.status, {
      paidAmount: Number(payForm.paidAmount),
      paymentDate: payForm.paymentDate,
      accountId: payForm.accountId,
      transactionRef: payForm.transactionRef,
      lateFee: Number(payForm.lateFee || 0),
      notes: payForm.notes,
    });
    setPayModalEmi(null);
  };

  const handleCreateCustomEmi = async (e: React.FormEvent) => {
    e.preventDefault();
    const loan = loans.find((l) => l.id === customForm.loanId);
    if (!loan) {
      notify('error', 'Please create a loan first before adding an EMI entry.');
      return;
    }
    try {
      const periodKey = customForm.dueDate.slice(0, 7);
      const monthlyRate = loan.interestRate / 12 / 100;
      const interestComp = Math.round(loan.outstandingPrincipal * monthlyRate);
      const principalComp = Math.max(0, Number(customForm.emiAmount) - interestComp);
      await saveEmi({
        loanId: loan.id,
        loanName: loan.loanName,
        installmentNumber: emiSchedules.filter((e) => e.loanId === loan.id).length + 1,
        periodKey,
        emiAmount: Number(customForm.emiAmount),
        paidAmount: 0,
        principalComponent: principalComp,
        interestComponent: interestComp,
        dueDate: customForm.dueDate,
        status: 'Upcoming',
        accountId: loan.linkedAccountId ?? accounts[0]?.id,
        lateFee: 0,
        reminderDaysBefore: Number(customForm.reminderDaysBefore),
        notes: customForm.notes,
      });
      setCustomModalOpen(false);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Duplicate EMI prevented');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setScope('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                scope === 'month'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {formatFullMonthYear(selectedMonth, selectedYear)}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                scope === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All History
            </button>
          </div>

          <select
            aria-label="Filter EMIs by loan"
            value={loanFilter}
            onChange={(e) => setLoanFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
          >
            <option value="all">All Loans</option>
            {loans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.loanName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => generateEmisForMonth(selectedMonth, selectedYear)}
            className={secondaryBtnClassName}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Generate {monthKey} EMIs</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const firstLoan = loans[0];
              setCustomForm({
                loanId: firstLoan?.id ?? '',
                emiAmount: firstLoan?.emiAmount ?? 0,
                dueDate: buildSafeDate(selectedYear, selectedMonth, firstLoan?.emiDueDay ?? 5),
                reminderDaysBefore: 2,
                notes: '',
              });
              setCustomModalOpen(true);
            }}
            className={primaryBtnClassName}
          >
            <Plus className="h-4 w-4" />
            <span>Add Custom EMI</span>
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Scheduled EMIs</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalScheduled)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Paid Amount (incl. Late Fees)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatINR(totalPaid)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Pending Installments</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{pendingCount}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No EMI entries for this period"
          description="Generate recurring monthly EMIs automatically from your active loans without creating duplicates."
          actionLabel={`Generate EMIs for ${monthKey}`}
          onAction={() => generateEmisForMonth(selectedMonth, selectedYear)}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Loan</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">EMI Amount</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4">Payment Date · Ref</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {rows.map((emi) => (
                  <tr key={emi.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{emi.loanName}</div>
                      <div className="text-xs text-slate-500">
                        Period {emi.periodKey} · Reminder {emi.reminderDaysBefore}d prior
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatDateIN(emi.dueDate)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-medium tabular-nums">
                      {formatINR(emi.emiAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {emi.paidAmount > 0 ? formatINR(emi.paidAmount) : '—'}
                      {emi.lateFee > 0 && (
                        <div className="text-[11px] text-red-600">+{formatINR(emi.lateFee)} fee</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {emi.paymentDate ? formatDateIN(emi.paymentDate) : '—'}
                      {emi.transactionRef ? ` · ${emi.transactionRef}` : ''}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={emi.computedStatus} />
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {emi.status !== 'Paid' ? (
                        <button
                          type="button"
                          onClick={() => openPayModal(emi)}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-600/30 bg-teal-600/10 px-2.5 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-600/20 cursor-pointer mr-1"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Record Pay</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateEmiPaymentStatus(emi.id, 'Upcoming')}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer mr-1"
                          title="Mark unpaid"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Unpaid</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete EMI entry?',
                            message: `Delete EMI schedule entry for ${emi.loanName} (${emi.periodKey})?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteEmi(emi.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete EMI"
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

      {/* Record EMI Payment / Partial Payment Modal */}
      <Modal
        open={!!payModalEmi}
        onClose={() => setPayModalEmi(null)}
        title={payModalEmi ? `Record EMI Payment — ${payModalEmi.loanName}` : ''}
        subtitle="Supports full or partial payments, late fees, and transaction references."
      >
        {payModalEmi && (
          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClassName}>Payment Status</label>
                <select
                  value={payForm.status}
                  onChange={(e) => setPayForm({ ...payForm, status: e.target.value as PaymentStatus })}
                  className={inputClassName}
                >
                  <option value="Paid">Paid in Full</option>
                  <option value="Partial">Partial Payment</option>
                </select>
              </div>
              <div>
                <label className={labelClassName}>Paid Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={payForm.paidAmount}
                  onChange={(e) => setPayForm({ ...payForm, paidAmount: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Payment Date</label>
                <input
                  type="date"
                  required
                  value={payForm.paymentDate}
                  onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                  className={inputClassName}
                />
              </div>
              <div>
                <label className={labelClassName}>Debit Account</label>
                <select
                  value={payForm.accountId}
                  onChange={(e) => setPayForm({ ...payForm, accountId: e.target.value })}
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
                <label className={labelClassName}>Late Fee (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={payForm.lateFee}
                  onChange={(e) => setPayForm({ ...payForm, lateFee: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Transaction Reference</label>
                <input
                  type="text"
                  value={payForm.transactionRef}
                  onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })}
                  placeholder="UTR / NACH Ref"
                  className={inputClassName}
                />
              </div>
            </div>
            <div>
              <label className={labelClassName}>Notes</label>
              <input
                type="text"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setPayModalEmi(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Save Payment
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Custom EMI Entry Modal */}
      <Modal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title="Add Custom EMI Schedule Entry"
      >
        <form onSubmit={handleCreateCustomEmi} className="space-y-4">
          <div>
            <label className={labelClassName}>Loan</label>
            <select
              required
              value={customForm.loanId}
              onChange={(e) => {
                const l = loans.find((x) => x.id === e.target.value);
                setCustomForm({
                  ...customForm,
                  loanId: e.target.value,
                  emiAmount: l?.emiAmount ?? customForm.emiAmount,
                });
              }}
              className={inputClassName}
            >
              {loans.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loanName} ({formatINR(l.emiAmount)})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>EMI Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                value={customForm.emiAmount}
                onChange={(e) => setCustomForm({ ...customForm, emiAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Custom Due Date</label>
              <input
                type="date"
                required
                value={customForm.dueDate}
                onChange={(e) => setCustomForm({ ...customForm, dueDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Reminder (Days Before)</label>
              <input
                type="number"
                min="0"
                max="15"
                value={customForm.reminderDaysBefore}
                onChange={(e) => setCustomForm({ ...customForm, reminderDaysBefore: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Notes</label>
              <input
                type="text"
                value={customForm.notes}
                onChange={(e) => setCustomForm({ ...customForm, notes: e.target.value })}
                className={inputClassName}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setCustomModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              Create EMI Entry
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
