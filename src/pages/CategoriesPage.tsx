import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CategoryGroup, CategoryItem } from '../types/finance';
import {
  Modal,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

const CATEGORY_GROUPS: { id: CategoryGroup; label: string }[] = [
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
  { id: 'investment', label: 'Investment' },
  { id: 'loan', label: 'Loan' },
  { id: 'bills', label: 'Bills' },
  { id: 'other', label: 'Other' },
];

const COLOR_SWATCHES = ['#0F766E', '#0284C7', '#2563EB', '#7C3AED', '#DC2626', '#EA580C', '#D97706', '#16A34A', '#475569'];

export const CategoriesPage: React.FC = () => {
  const { allCategories, transactions, saveCategory, deleteCategory, notify } = useFinance();

  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [reassignTarget, setReassignTarget] = useState<{ cat: CategoryItem; count: number } | null>(null);
  const [reassignToId, setReassignToId] = useState<string>('');

  const [form, setForm] = useState({
    name: '',
    type: 'expense' as CategoryGroup,
    icon: 'Receipt',
    color: '#0F766E',
  });

  const usageCounts = useMemo(() => {
    const map = new Map<string, number>();
    transactions.forEach((t) => {
      map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + 1);
    });
    return map;
  }, [transactions]);

  const filtered = useMemo(
    () =>
      allCategories.filter((c) => (typeFilter === 'all' ? true : c.type === typeFilter)),
    [allCategories, typeFilter]
  );

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', type: 'expense', icon: 'Tag', color: '#0F766E' });
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditing(cat);
    setForm({ name: cat.name, type: cat.type, icon: cat.icon, color: cat.color });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCategory({
      id: editing?.id,
      name: form.name.trim(),
      type: form.type,
      icon: form.icon,
      color: form.color,
    });
    setModalOpen(false);
  };

  const handleRequestDelete = async (cat: CategoryItem) => {
    const res = await deleteCategory(cat);
    if (res.blocked) {
      const replacement = allCategories.find((c) => c.id !== cat.id && c.type === cat.type) ?? allCategories.find((c) => c.id !== cat.id);
      setReassignToId(replacement?.id ?? '');
      setReassignTarget({ cat, count: res.count });
    }
  };

  const handleConfirmReassignDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignTarget || !reassignToId) {
      notify('error', 'Select a replacement category first');
      return;
    }
    await deleteCategory(reassignTarget.cat, reassignToId);
    setReassignTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              typeFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All ({allCategories.length})
          </button>
          {CATEGORY_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setTypeFilter(g.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                typeFilter === g.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        <button type="button" onClick={openAdd} className={primaryBtnClassName}>
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((cat) => {
          const count = usageCounts.get(cat.id) ?? 0;
          return (
            <div
              key={cat.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="h-9 w-9 rounded-lg shrink-0 flex items-center justify-center text-white text-xs font-semibold"
                  style={{ backgroundColor: cat.color }}
                >
                  {cat.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                    {cat.name}
                  </div>
                  <div className="text-xs text-slate-500 capitalize">
                    {cat.type} · <span className="font-mono tabular-nums">{count}</span> linked tx
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  className="p-1.5 text-slate-500 hover:text-teal-700 cursor-pointer"
                  aria-label="Edit category"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestDelete(cat)}
                  className="p-1.5 text-slate-500 hover:text-red-600 cursor-pointer"
                  aria-label="Delete category"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Category Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Create Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelClassName}>Category Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Pet Care or Dividend Income"
              className={inputClassName}
            />
          </div>
          <div>
            <label className={labelClassName}>Category Type</label>
            <select
              value={form.type}
              disabled={!!editing}
              onChange={(e) => setForm({ ...form, type: e.target.value as CategoryGroup })}
              className={inputClassName}
            >
              {CATEGORY_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClassName}>Color Accent</label>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, color: hex })}
                  className={`h-7 w-7 rounded-md cursor-pointer ${
                    form.color === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Select color ${hex}`}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editing ? 'Update Category' : 'Save Category'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reassign Before Delete Modal */}
      <Modal
        open={!!reassignTarget}
        onClose={() => setReassignTarget(null)}
        title="Category In Use — Reassign Transactions"
        subtitle="Active categories cannot be deleted until their linked transactions are reassigned."
      >
        {reassignTarget && (
          <form onSubmit={handleConfirmReassignDelete} className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              <strong>{reassignTarget.cat.name}</strong> is currently referenced by{' '}
              <span className="font-mono font-semibold">{reassignTarget.count}</span> transaction
              {reassignTarget.count > 1 ? 's' : ''}. Choose a replacement category to migrate those records before deleting:
            </p>
            <div>
              <label className={labelClassName}>Reassign Transactions To</label>
              <select
                required
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                className={inputClassName}
              >
                {allCategories
                  .filter((c) => c.id !== reassignTarget.cat.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setReassignTarget(null)} className={secondaryBtnClassName}>
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer"
              >
                Reassign & Delete
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
