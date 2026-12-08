import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AccountRecord, AccountType } from '../types/finance';
import { formatDateIN, getTodayIST } from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const ACCOUNT_TYPES: AccountType[] = [
  'Salary Account',
  'Savings Account',
  'Current Account',
  'Cash',
  'Credit Card',
  'Other',
];

export const AccountsPage: React.FC = () => {
  const {
    accounts,
    accountBalances,
    transactions,
    saveAccount,
    deleteAccount,
    recordTransfer,
    deleteTransaction,
    confirmAction,
    notify,
  } = useFinance();

  const [accModalOpen, setAccModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRecord | null>(null);

  const [accForm, setAccForm] = useState({
    name: '',
    accountType: 'Savings Account' as AccountType,
    institution: '',
    openingBalance: 0,
    accountNumberMasked: '',
    creditLimit: 0,
    dueDay: 18,
    notes: '',
  });

  const [xferForm, setXferForm] = useState({
    fromAccountId: accounts[0]?.id ?? '',
    toAccountId: accounts[1]?.id ?? accounts[0]?.id ?? '',
    amount: 0,
    date: getTodayIST(),
    title: 'Account Transfer',
    notes: '',
  });

  const totalCashAndBank = useMemo(
    () =>
      accounts
        .filter((a) => a.accountType !== 'Credit Card')
        .reduce((s, a) => s + (accountBalances[a.id] ?? 0), 0),
    [accounts, accountBalances]
  );

  const creditCardPayable = useMemo(
    () =>
      accounts
        .filter((a) => a.accountType === 'Credit Card')
        .reduce((s, a) => s + Math.abs(Math.min(0, accountBalances[a.id] ?? 0)), 0),
    [accounts, accountBalances]
  );

  const transfers = useMemo(
    () => transactions.filter((t) => t.type === 'transfer'),
    [transactions]
  );

  const openAddAcc = () => {
    setEditing(null);
    setAccForm({
      name: '',
      accountType: 'Savings Account',
      institution: '',
      openingBalance: 0,
      accountNumberMasked: '',
      creditLimit: 0,
      dueDay: 18,
      notes: '',
    });
    setAccModalOpen(true);
  };

  const openEditAcc = (acc: AccountRecord) => {
    setEditing(acc);
    setAccForm({
      name: acc.name,
      accountType: acc.accountType,
      institution: acc.institution ?? '',
      openingBalance: acc.openingBalance,
      accountNumberMasked: acc.accountNumberMasked ?? '',
      creditLimit: acc.creditLimit ?? 0,
      dueDay: acc.dueDay ?? 18,
      notes: acc.notes ?? '',
    });
    setAccModalOpen(true);
  };

  const handleSaveAcc = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveAccount({
      id: editing?.id,
      name: accForm.name.trim(),
      accountType: accForm.accountType,
      institution: accForm.institution.trim() || undefined,
      openingBalance: Number(accForm.openingBalance || 0),
      accountNumberMasked: accForm.accountNumberMasked.trim() || undefined,
      creditLimit: accForm.accountType === 'Credit Card' ? Number(accForm.creditLimit || 0) : undefined,
      dueDay: accForm.accountType === 'Credit Card' ? Number(accForm.dueDay || 18) : undefined,
      notes: accForm.notes.trim() || undefined,
    });
    setAccModalOpen(false);
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await recordTransfer({
        ...xferForm,
        amount: Number(xferForm.amount),
      });
      setTransferModalOpen(false);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Transfer failed');
    }
  };

  const getAccName = (id?: string) => accounts.find((a) => a.id === id)?.name ?? 'Unknown Account';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live balances calculated from opening balance + verified ledger transactions. Internal transfers never inflate income or expenses.
        </p>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setXferForm({
                fromAccountId: accounts[0]?.id ?? '',
                toAccountId: accounts[1]?.id ?? accounts[0]?.id ?? '',
                amount: 0,
                date: getTodayIST(),
                title: 'Internal Account Transfer',
                notes: '',
              });
              setTransferModalOpen(true);
            }}
            className={secondaryBtnClassName}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>Record Transfer</span>
          </button>
          <button type="button" onClick={openAddAcc} className={primaryBtnClassName}>
            <Plus className="h-4 w-4" />
            <span>Add Account</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Total Cash & Bank Balance</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-teal-700 dark:text-teal-400">
            {formatINR(totalCashAndBank)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Credit Card Outstanding</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700 dark:text-red-400">
            {formatINR(creditCardPayable)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500">Net Liquid Position</p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatINR(totalCashAndBank - creditCardPayable)}
          </p>
        </div>
      </div>

      {/* Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const bal = accountBalances[acc.id] ?? acc.openingBalance;
          const isCC = acc.accountType === 'Credit Card';
          return (
            <div
              key={acc.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {acc.accountType}
                    {acc.institution ? ` · ${acc.institution}` : ''}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {acc.name}
                  </h3>
                  {acc.accountNumberMasked && (
                    <p className="mt-0.5 font-mono text-xs text-slate-400">{acc.accountNumberMasked}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditAcc(acc)}
                    className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                    aria-label="Edit account"
                  >
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      confirmAction({
                        title: 'Delete account?',
                        message: `Delete "${acc.name}"? Accounts with existing transactions cannot be deleted until reassigned.`,
                        confirmLabel: 'Delete',
                        onConfirm: () => deleteAccount(acc.id),
                      })
                    }
                    className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                    aria-label="Delete account"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500">{isCC ? 'Net Card Balance' : 'Current Balance'}</div>
                <div
                  className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                    bal < 0 ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {formatINR(bal)}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                  <span>Opening: {formatINR(acc.openingBalance)}</span>
                  {isCC && acc.creditLimit ? <span>Limit: {formatINR(acc.creditLimit)}</span> : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Transfers Ledger */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Account Transfers History
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Internal movements between your own accounts (excluded from income/expense reports)
          </p>
        </div>
        {transfers.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No transfers recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">From → To</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {transfers.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-5 font-mono text-xs tabular-nums">{formatDateIN(tx.date)}</td>
                    <td className="py-3 px-4 font-medium">{tx.title}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {getAccName(tx.accountId)} → {getAccName(tx.toAccountId)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          confirmAction({
                            title: 'Delete transfer?',
                            message: `Reverse transfer of ${formatINR(tx.amount)}?`,
                            confirmLabel: 'Delete',
                            onConfirm: () => deleteTransaction(tx.id),
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                        aria-label="Delete transfer"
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

      {/* Account Modal */}
      <Modal
        open={accModalOpen}
        onClose={() => setAccModalOpen(false)}
        title={editing ? 'Edit Account' : 'Create Financial Account'}
      >
        <form onSubmit={handleSaveAcc} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Account Name</label>
              <input
                type="text"
                required
                value={accForm.name}
                onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
                placeholder="e.g. Kotak 811 Savings"
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Account Type</label>
              <select
                value={accForm.accountType}
                onChange={(e) => setAccForm({ ...accForm, accountType: e.target.value as AccountType })}
                className={inputClassName}
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClassName}>Bank / Institution</label>
              <input
                type="text"
                value={accForm.institution}
                onChange={(e) => setAccForm({ ...accForm, institution: e.target.value })}
                className={inputClassName}
              />
            </div>
            <div>
              <label className={labelClassName}>Opening Balance (₹)</label>
              <input
                type="number"
                required
                value={accForm.openingBalance}
                onChange={(e) => setAccForm({ ...accForm, openingBalance: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Masked Number (optional)</label>
              <input
                type="text"
                value={accForm.accountNumberMasked}
                onChange={(e) => setAccForm({ ...accForm, accountNumberMasked: e.target.value })}
                placeholder="XXXX 1234"
                className={inputClassName}
              />
            </div>
            {accForm.accountType === 'Credit Card' && (
              <div>
                <label className={labelClassName}>Credit Limit (₹)</label>
                <input
                  type="number"
                  value={accForm.creditLimit}
                  onChange={(e) => setAccForm({ ...accForm, creditLimit: Number(e.target.value) })}
                  className={`${inputClassName} font-mono tabular-nums`}
                />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setAccModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Account' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        title="Transfer Between Accounts"
        subtitle="Does not count as income or expense in financial reports."
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>From Account</label>
              <select
                value={xferForm.fromAccountId}
                onChange={(e) => setXferForm({ ...xferForm, fromAccountId: e.target.value })}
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
              <label className={labelClassName}>To Account</label>
              <select
                value={xferForm.toAccountId}
                onChange={(e) => setXferForm({ ...xferForm, toAccountId: e.target.value })}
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
              <label className={labelClassName}>Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                value={xferForm.amount || ''}
                onChange={(e) => setXferForm({ ...xferForm, amount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Transfer Date</label>
              <input
                type="date"
                required
                value={xferForm.date}
                onChange={(e) => setXferForm({ ...xferForm, date: e.target.value })}
                className={inputClassName}
              />
            </div>
          </div>
          <div>
            <label className={labelClassName}>Reference / Title</label>
            <input
              type="text"
              required
              value={xferForm.title}
              onChange={(e) => setXferForm({ ...xferForm, title: e.target.value })}
              className={inputClassName}
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setTransferModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              Record Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
