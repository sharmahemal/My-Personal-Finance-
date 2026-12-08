import React, { useMemo, useState } from 'react';
import { Edit2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { InvestmentCategoryType, InvestmentRecord } from '../types/finance';
import { formatDateIN, getTodayIST } from '../utils/date';
import { computePortfolioTotals, formatINR } from '../utils/finance';
import {
  EmptyState,
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const INVESTMENT_CATEGORIES: InvestmentCategoryType[] = [
  'Mutual Funds',
  'Stocks',
  'Fixed Deposits',
  'Recurring Deposits',
  'Gold',
  'PPF',
  'EPF',
  'NPS',
  'Bonds',
  'Other Investments',
];

export const InvestmentsPage: React.FC = () => {
  const {
    investments,
    sipPlans,
    sipTransactions,
    saveInvestment,
    deleteInvestment,
    confirmAction,
  } = useFinance();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InvestmentRecord | null>(null);
  const [valuationTarget, setValuationTarget] = useState<InvestmentRecord | null>(null);
  const [newValuation, setNewValuation] = useState(0);

  const [form, setForm] = useState({
    name: '',
    category: 'Stocks' as InvestmentCategoryType,
    institution: '',
    investedAmount: 0,
    currentValue: 0,
    purchaseDate: getTodayIST(),
    maturityDate: '',
    units: 0,
    purchasePrice: 0,
    currentPrice: 0,
    expectedReturn: 0,
    notes: '',
  });

  const portfolio = useMemo(
    () => computePortfolioTotals(investments, sipPlans, sipTransactions),
    [investments, sipPlans, sipTransactions]
  );

  const filtered = useMemo(
    () =>
      investments.filter((inv) =>
        categoryFilter === 'all' ? true : inv.category === categoryFilter
      ),
    [investments, categoryFilter]
  );

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Stocks',
      institution: '',
      investedAmount: 0,
      currentValue: 0,
      purchaseDate: getTodayIST(),
      maturityDate: '',
      units: 0,
      purchasePrice: 0,
      currentPrice: 0,
      expectedReturn: 0,
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (inv: InvestmentRecord) => {
    setEditing(inv);
    setForm({
      name: inv.name,
      category: inv.category,
      institution: inv.institution,
      investedAmount: inv.investedAmount,
      currentValue: inv.currentValue,
      purchaseDate: inv.purchaseDate,
      maturityDate: inv.maturityDate ?? '',
      units: inv.units ?? 0,
      purchasePrice: inv.purchasePrice ?? 0,
      currentPrice: inv.currentPrice ?? 0,
      expectedReturn: inv.expectedReturn ?? 0,
      notes: inv.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveInvestment({
      id: editing?.id,
      name: form.name.trim(),
      category: form.category,
      institution: form.institution.trim(),
      investedAmount: Number(form.investedAmount),
      currentValue: Number(form.currentValue),
      valuationSource: 'Manual',
      lastValuationDate: getTodayIST(),
      purchaseDate: form.purchaseDate,
      maturityDate: form.maturityDate || undefined,
      units: form.units > 0 ? Number(form.units) : undefined,
      purchasePrice: form.purchasePrice > 0 ? Number(form.purchasePrice) : undefined,
      currentPrice: form.currentPrice > 0 ? Number(form.currentPrice) : undefined,
      expectedReturn: form.expectedReturn > 0 ? Number(form.expectedReturn) : undefined,
      notes: form.notes.trim() || undefined,
    });
    setModalOpen(false);
  };

  const handleValuationUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valuationTarget) return;
    await saveInvestment({
      ...valuationTarget,
      currentValue: Number(newValuation),
      valuationSource: 'Manual',
      lastValuationDate: getTodayIST(),
    });
    setValuationTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Valuations shown below are manually maintained entries (no simulated live market feeds).
        </p>
        <div className="flex items-center gap-2.5">
          <select
            aria-label="Filter by asset class"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Asset Classes</option>
            {INVESTMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="button" onClick={openAdd} className={primaryBtnClassName}>
            <Plus className="h-4 w-4" />
            <span>Add Investment</span>
          </button>
        </div>
      </div>

      {/* Portfolio Totals (Direct + SIP Combined) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Invested Capital (incl. SIPs)</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(portfolio.totalInvested)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Portfolio Value</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {formatINR(portfolio.totalCurrentValue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Unrealized Gain / Loss</p>
          <p
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              portfolio.gainLoss >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
            }`}
          >
            {portfolio.gainLoss >= 0 ? '+' : ''}
            {formatINR(portfolio.gainLoss)} ({portfolio.gainLossPercent}%)
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Direct Holdings Value</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">{formatINR(portfolio.directCurrent)}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">SIP Portfolio: {formatINR(portfolio.sipCurrent)}</p>
        </div>
      </div>

      {/* Holdings Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No investments in this category"
          description="Track stocks, fixed deposits, PPF, EPF, NPS, gold bonds, and mutual funds in one consolidated ledger."
          actionLabel="Add Investment"
          onAction={openAdd}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Investment</th>
                  <th className="py-3 px-4">Asset Class</th>
                  <th className="py-3 px-4">Purchase · Maturity</th>
                  <th className="py-3 px-4 text-right">Invested</th>
                  <th className="py-3 px-4 text-right">Current Value</th>
                  <th className="py-3 px-4 text-right">Gain / Loss</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filtered.map((inv) => {
                  const gain = inv.currentValue - inv.investedAmount;
                  const pct = inv.investedAmount > 0 ? ((gain / inv.investedAmount) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{inv.name}</div>
                        <div className="text-xs text-slate-500">
                          {inv.institution} · {inv.valuationSource} ({formatDateIN(inv.lastValuationDate)})
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">{inv.category}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-500">
                        <div>{formatDateIN(inv.purchaseDate)}</div>
                        {inv.maturityDate && (
                          <div className="text-amber-700 dark:text-amber-400">Mat: {formatDateIN(inv.maturityDate)}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatINR(inv.investedAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatINR(inv.currentValue)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-medium tabular-nums ${
                          gain >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {gain >= 0 ? '+' : ''}
                        {formatINR(gain)} ({pct}%)
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setValuationTarget(inv);
                            setNewValuation(inv.currentValue);
                          }}
                          className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                          title="Update manual valuation"
                          aria-label="Update valuation"
                        >
                          <RefreshCw className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(inv)}
                          className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                          aria-label="Edit investment"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            confirmAction({
                              title: 'Delete investment?',
                              message: `Remove "${inv.name}" from your portfolio?`,
                              confirmLabel: 'Delete',
                              onConfirm: () => deleteInvestment(inv.id),
                            })
                          }
                          className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                          aria-label="Delete investment"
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
        </div>
      )}

      {/* Add/Edit Investment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Investment' : 'Add Investment Holding'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Investment Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. SBI Fixed Deposit or Nifty ETF"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Asset Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as InvestmentCategoryType })}
                className={inputClassName}
              >
                {INVESTMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Institution / Platform</label>
              <input
                type="text"
                required
                value={form.institution}
                onChange={(e) => setForm({ ...form, institution: e.target.value })}
                placeholder="e.g. Zerodha, SBI, EPFO"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Expected Return % p.a. (optional)</label>
              <input
                type="number"
                step="0.1"
                value={form.expectedReturn || ''}
                onChange={(e) => setForm({ ...form, expectedReturn: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Invested Capital (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={form.investedAmount}
                onChange={(e) => setForm({ ...form, investedAmount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Current Market Value — Manual (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={form.currentValue}
                onChange={(e) => setForm({ ...form, currentValue: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Purchase Date</label>
              <input
                type="date"
                required
                value={form.purchaseDate}
                onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Maturity Date (optional)</label>
              <input
                type="date"
                value={form.maturityDate}
                onChange={(e) => setForm({ ...form, maturityDate: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Units / Quantity (optional)</label>
              <input
                type="number"
                step="any"
                value={form.units || ''}
                onChange={(e) => setForm({ ...form, units: Number(e.target.value) })}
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
              {editing ? 'Update Investment' : 'Save Investment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Manual Valuation Modal */}
      <Modal
        open={!!valuationTarget}
        onClose={() => setValuationTarget(null)}
        title={valuationTarget ? `Update Manual Valuation — ${valuationTarget.name}` : ''}
      >
        {valuationTarget && (
          <form onSubmit={handleValuationUpdate} className="space-y-4">
            <p className="text-xs text-slate-500">
              Invested Capital: <span className="font-mono font-semibold">{formatINR(valuationTarget.investedAmount)}</span> · Last updated {formatDateIN(valuationTarget.lastValuationDate)}
            </p>
            <div>
              <label className={labelClassName}>Latest Current Value (₹)</label>
              <input
                type="number"
                required
                min="0"
                value={newValuation}
                onChange={(e) => setNewValuation(Number(e.target.value))}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setValuationTarget(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button type="submit" className={primaryBtnClassName}>
                Save Manual Valuation
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
