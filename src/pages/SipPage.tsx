import React, { useMemo, useState } from 'react';
import { CheckCircle2, Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { SipFrequency, SipPlanRecord } from '../types/finance';
import { buildSafeDate, formatDateIN, getCurrentMonthYearIST, getTodayIST } from '../utils/date';
import { calculateXIRR, formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

export const SipPage: React.FC = () => {
  const {
    sipPlans,
    sipTransactions,
    accounts,
    saveSipPlan,
    deleteSipPlan,
    recordSipInstallment,
    deleteSipTransaction,
    confirmAction,
  } = useFinance();

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editing, setEditing] = useState<SipPlanRecord | null>(null);
  const [installmentSip, setInstallmentSip] = useState<SipPlanRecord | null>(null);

  const { month, year } = getCurrentMonthYearIST();
  const [form, setForm] = useState({
    fundName: '',
    amcName: '',
    investmentType: 'Equity Mutual Fund',
    sipAmount: 10000,
    startDate: getTodayIST(),
    endDate: '',
    frequency: 'Monthly' as SipFrequency,
    installmentDay: 10,
    totalInstallments: 120,
    completedInstallments: 0,
    nextInstallmentDate: buildSafeDate(year, month, 10),
    folioNumber: '',
    platform: 'Coin by Zerodha',
    linkedAccountId: accounts[0]?.id ?? 'acc_salary',
    currentValuation: 0,
    reminderDaysBefore: 2,
    active: true,
    notes: '',
  });

  const [instForm, setInstForm] = useState({
    date: getTodayIST(),
    amount: 10000,
    nav: 0,
    units: 0,
    accountId: accounts[0]?.id ?? 'acc_salary',
    status: 'Paid' as 'Paid' | 'Skipped' | 'Missed',
    notes: '',
  });

  const sipStats = useMemo(() => {
    const map = new Map<string, { invested: number; count: number; xirr: number | null }>();
    const today = getTodayIST();
    for (const sip of sipPlans) {
      const txs = sipTransactions.filter((t) => t.sipId === sip.id && t.status === 'Paid');
      const invested = txs.reduce((s, t) => s + t.amount, 0);
      const cashflows = [
        ...txs.map((t) => ({ date: t.date, amount: -t.amount })),
        ...(sip.currentValuation > 0 ? [{ date: today, amount: sip.currentValuation }] : []),
      ];
      const xirr = calculateXIRR(cashflows);
      map.set(sip.id, { invested, count: txs.length, xirr });
    }
    return map;
  }, [sipPlans, sipTransactions]);

  const totalMonthlySip = sipPlans.filter((s) => s.active).reduce((s, p) => s + p.sipAmount, 0);
  const totalInvested = sipTransactions.filter((t) => t.status === 'Paid').reduce((s, t) => s + t.amount, 0);
  const totalValuation = sipPlans.reduce((s, p) => s + p.currentValuation, 0);
  const totalGain = totalValuation - totalInvested;

  const openAdd = () => {
    setEditing(null);
    setForm({
      fundName: '',
      amcName: '',
      investmentType: 'Equity Flexi Cap',
      sipAmount: 10000,
      startDate: getTodayIST(),
      endDate: '',
      frequency: 'Monthly',
      installmentDay: 10,
      totalInstallments: 120,
      completedInstallments: 0,
      nextInstallmentDate: buildSafeDate(year, month, 10),
      folioNumber: '',
      platform: 'Coin by Zerodha',
      linkedAccountId: accounts[0]?.id ?? 'acc_salary',
      currentValuation: 0,
      reminderDaysBefore: 2,
      active: true,
      notes: '',
    });
    setPlanModalOpen(true);
  };

  const openEdit = (sip: SipPlanRecord) => {
    setEditing(sip);
    setForm({
      fundName: sip.fundName,
      amcName: sip.amcName,
      investmentType: sip.investmentType,
      sipAmount: sip.sipAmount,
      startDate: sip.startDate,
      endDate: sip.endDate ?? '',
      frequency: sip.frequency,
      installmentDay: sip.installmentDay,
      totalInstallments: sip.totalInstallments,
      completedInstallments: sip.completedInstallments,
      nextInstallmentDate: sip.nextInstallmentDate,
      folioNumber: sip.folioNumber ?? '',
      platform: sip.platform,
      linkedAccountId: sip.linkedAccountId ?? accounts[0]?.id ?? '',
      currentValuation: sip.currentValuation,
      reminderDaysBefore: sip.reminderDaysBefore,
      active: sip.active,
      notes: sip.notes ?? '',
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSipPlan({
      id: editing?.id,
      fundName: form.fundName.trim(),
      amcName: form.amcName.trim(),
      investmentType: form.investmentType.trim(),
      sipAmount: Number(form.sipAmount),
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      frequency: form.frequency,
      installmentDay: Number(form.installmentDay),
      totalInstallments: Number(form.totalInstallments),
      completedInstallments: Number(form.completedInstallments),
      nextInstallmentDate: form.nextInstallmentDate,
      folioNumber: form.folioNumber.trim() || undefined,
      platform: form.platform.trim(),
      linkedAccountId: form.linkedAccountId || undefined,
      currentValuation: Number(form.currentValuation || 0),
      valuationSource: 'Manual',
      lastValuationDate: getTodayIST(),
      reminderDaysBefore: Number(form.reminderDaysBefore),
      active: form.active,
      notes: form.notes.trim() || undefined,
    });
    setPlanModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Record actual SIP installments rather than assuming automatic debits. Current valuations are manually maintained and labeled transparently.
        </p>
        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add SIP Plan</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Active Monthly SIP</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalMonthlySip)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Recorded Invested Capital</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(totalInvested)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Current Valuation (Manual)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {formatINR(totalValuation)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Unrealized Profit / Loss</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              totalGain >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
            }`}
          >
            {totalGain >= 0 ? '+' : ''}
            {formatINR(totalGain)}
          </p>
        </div>
      </div>

      {/* SIP Plans */}
      {sipPlans.length === 0 ? (
        <EmptyState
          title="No SIP plans configured"
          description="Add your mutual fund SIPs, track actual monthly contributions, update manual NAV valuations, and compute XIRR."
          actionLabel="Add SIP Plan"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sipPlans.map((sip) => {
            const st = sipStats.get(sip.id) ?? { invested: 0, count: 0, xirr: null };
            const pnl = sip.currentValuation - st.invested;
            const pnlPct = st.invested > 0 ? ((pnl / st.invested) * 100).toFixed(1) : '0.0';
            return (
              <div
                key={sip.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {sip.amcName} · {sip.investmentType} · {sip.platform}
                      {sip.folioNumber ? ` · Folio ${sip.folioNumber}` : ''}
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                      {sip.fundName}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(sip)}
                      className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                      aria-label="Edit SIP"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        confirmAction({
                          title: 'Delete SIP plan?',
                          message: `Delete "${sip.fundName}"? Past recorded SIP transactions will remain in history.`,
                          confirmLabel: 'Delete',
                          onConfirm: () => deleteSipPlan(sip.id),
                        })
                      }
                      className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                      aria-label="Delete SIP"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div>
                    <div className="text-slate-500">SIP ({sip.frequency})</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                      {formatINR(sip.sipAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Invested ({st.count} tx)</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums">
                      {formatINR(st.invested)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Manual Value</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                      {formatINR(sip.currentValuation)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">P/L · XIRR</div>
                    <div
                      className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                        pnl >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {pnl >= 0 ? '+' : ''}
                      {pnlPct}% {st.xirr !== null ? `(${st.xirr}%)` : ''}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500 tabular-nums">
                    Next Due: <strong className="font-mono text-slate-800 dark:text-slate-200">{formatDateIN(sip.nextInstallmentDate)}</strong> ·{' '}
                    {sip.completedInstallments}/{sip.totalInstallments} installments · {sip.active ? 'Active' : 'Paused'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setInstallmentSip(sip);
                      setInstForm({
                        date: getTodayIST(),
                        amount: sip.sipAmount,
                        nav: 0,
                        units: 0,
                        accountId: sip.linkedAccountId ?? accounts[0]?.id ?? '',
                        status: 'Paid',
                        notes: '',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Record Installment</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SIP Payment History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold">SIP Installment History</h3>
          <p className="text-xs text-slate-500">Verified SIP debits used for XIRR and invested capital calculations</p>
        </div>
        {sipTransactions.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">No SIP installments recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Fund</th>
                  <th className="py-3 px-4 text-right">NAV / Units</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {sipTransactions.slice(0, 25).map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-5 font-mono text-xs tabular-nums">{formatDateIN(tx.date)}</td>
                    <td className="py-3 px-4 font-medium">{tx.fundName}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500">
                      {tx.nav ? `₹${tx.nav.toFixed(2)}` : '—'}
                      {tx.units ? ` · ${tx.units} u` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-600 dark:text-slate-300">
                      {tx.status}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete SIP installment?',
                            message: `Remove installment of ${formatINR(tx.amount)} on ${formatDateIN(tx.date)}?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteSipTransaction(tx.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete SIP transaction"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit SIP Plan Modal */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={editing ? 'Edit SIP Plan' : 'Add SIP Plan'}
        size="lg"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClassName}>Fund Name</label>
              <input
                type="text"
                required
                value={form.fundName}
                onChange={(e) => setForm({ ...form, fundName: e.target.value })}
                placeholder="e.g. Parag Parikh Flexi Cap Fund Direct Growth"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>AMC Name</label>
              <input
                type="text"
                required
                value={form.amcName}
                onChange={(e) => setForm({ ...form, amcName: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Investment Type</label>
              <input
                type="text"
                value={form.investmentType}
                onChange={(e) => setForm({ ...form, investmentType: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>SIP Amount (₹)</label>
              <input
                type="number"
                required
                min="100"
                value={form.sipAmount}
                onChange={(e) => setForm({ ...form, sipAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Current Manual Valuation (₹)</label>
              <input
                type="number"
                min="0"
                value={form.currentValuation}
                onChange={(e) => setForm({ ...form, currentValuation: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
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
              <label className={labelClassName}>Next Installment Date</label>
              <input
                type="date"
                required
                value={form.nextInstallmentDate}
                onChange={(e) => setForm({ ...form, nextInstallmentDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Frequency</label>
              <select
                value={form.frequency}
                onChange={(e) => setForm({ ...form, frequency: e.target.value as SipFrequency })}
                className={inputClassName}
              >
                <option value="Monthly">Monthly</option>
                <option value="Weekly">Weekly</option>
                <option value="Quarterly">Quarterly</option>
              </select>
            </div>
            <div>
              <label className={labelClassName}>Installment Day (1–31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={form.installmentDay}
                onChange={(e) => setForm({ ...form, installmentDay: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Platform</label>
              <input
                type="text"
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Folio Number (optional)</label>
              <input
                type="text"
                value={form.folioNumber}
                onChange={(e) => setForm({ ...form, folioNumber: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Total Planned Installments</label>
              <input
                type="number"
                min="1"
                value={form.totalInstallments}
                onChange={(e) => setForm({ ...form, totalInstallments: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Reminder (Days Before)</label>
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

          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>SIP is currently active</span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setPlanModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update SIP' : 'Save SIP Plan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Actual Installment Modal */}
      <Modal
        open={!!installmentSip}
        onClose={() => setInstallmentSip(null)}
        title={installmentSip ? `Record Installment — ${installmentSip.fundName}` : ''}
      >
        {installmentSip && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await recordSipInstallment({
                sipId: installmentSip.id,
                date: instForm.date,
                amount: Number(instForm.amount),
                nav: instForm.nav > 0 ? Number(instForm.nav) : undefined,
                units: instForm.units > 0 ? Number(instForm.units) : undefined,
                accountId: instForm.accountId,
                status: instForm.status,
                notes: instForm.notes,
              });
              setInstallmentSip(null);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClassName}>Status</label>
                <select
                  value={instForm.status}
                  onChange={(e) => setInstForm({ ...instForm, status: e.target.value as 'Paid' | 'Skipped' | 'Missed' })}
                  className={inputClassName}
                >
                  <option value="Paid">Paid / Executed</option>
                  <option value="Skipped">Skipped</option>
                  <option value="Missed">Missed</option>
                </select>
              </div>
              <div>
                <label className={labelClassName}>Execution Date</label>
                <input
                  type="date"
                  required
                  value={instForm.date}
                  onChange={(e) => setInstForm({ ...instForm, date: e.target.value })}
                  className={inputClassName}
                />
              </div>
              <div>
                <label className={labelClassName}>Amount (₹)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={instForm.amount}
                  onChange={(e) => setInstForm({ ...instForm, amount: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Debit Account</label>
                <select
                  value={instForm.accountId}
                  onChange={(e) => setInstForm({ ...instForm, accountId: e.target.value })}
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
                <label className={labelClassName}>Purchase NAV (optional)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={instForm.nav || ''}
                  onChange={(e) => {
                    const nav = Number(e.target.value);
                    setInstForm({
                      ...instForm,
                      nav,
                      units: nav > 0 ? Number((instForm.amount / nav).toFixed(4)) : instForm.units,
                    });
                  }}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelClassName}>Allotted Units (optional)</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={instForm.units || ''}
                  onChange={(e) => setInstForm({ ...instForm, units: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setInstallmentSip(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Save Installment
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
