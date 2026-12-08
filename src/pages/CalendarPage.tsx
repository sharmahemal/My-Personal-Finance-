import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit2, Plus, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { CalendarEventCategory, CalendarEventRecord, PaymentStatus } from '../types/finance';
import {
  buildSafeDate,
  formatDateIN,
  formatFullMonthYear,
  getCurrentMonthYearIST,
  getDaysInMonth,
  getTodayIST,
} from '../utils/date';
import { formatINR } from '../utils/finance';
import {
  Modal,
  StatusText,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

interface UnifiedCalEvent {
  id: string;
  title: string;
  category: CalendarEventCategory;
  date: string;
  amount?: number;
  status?: PaymentStatus;
  notes?: string;
  isCustom: boolean;
  rawCustom?: CalendarEventRecord;
}

const EVENT_COLORS: Record<CalendarEventCategory, string> = {
  EMI: '#DC2626',
  SIP: '#0F766E',
  'Credit Card': '#D97706',
  Insurance: '#7C3AED',
  'Recurring Bill': '#EA580C',
  Maturity: '#0284C7',
  Salary: '#16A34A',
  Custom: '#475569',
};

const ALL_CAL_CATEGORIES: CalendarEventCategory[] = [
  'EMI',
  'SIP',
  'Credit Card',
  'Insurance',
  'Recurring Bill',
  'Maturity',
  'Salary',
  'Custom',
];

export const CalendarPage: React.FC = () => {
  const {
    loans,
    emiSchedules,
    sipPlans,
    investments,
    salaryRecords,
    accounts,
    transactions,
    calendarEvents,
    saveCalendarEvent,
    deleteCalendarEvent,
    confirmAction,
  } = useFinance();

  const { month: initM, year: initY } = getCurrentMonthYearIST();
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'agenda'>('month');
  const [calMonth, setCalMonth] = useState(initM);
  const [calYear, setCalYear] = useState(initY);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeEvent, setActiveEvent] = useState<UnifiedCalEvent | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingCustom, setEditingCustom] = useState<CalendarEventRecord | null>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Custom' as CalendarEventCategory,
    date: getTodayIST(),
    amount: 0,
    status: 'Upcoming' as PaymentStatus,
    recurring: false,
    notes: '',
  });

  const unifiedEvents = useMemo<UnifiedCalEvent[]>(() => {
    const items: UnifiedCalEvent[] = [];
    const monthKey = `${calYear}-${String(calMonth).padStart(2, '0')}`;

    // 1. EMIs (scheduled or projected from active loans)
    const scheduledLoanIds = new Set<string>();
    emiSchedules
      .filter((e) => e.dueDate.slice(0, 7) === monthKey)
      .forEach((e) => {
        scheduledLoanIds.add(e.loanId);
        items.push({
          id: `cal_emi_${e.id}`,
          title: `${e.loanName} EMI`,
          category: 'EMI',
          date: e.dueDate,
          amount: e.emiAmount,
          status: e.status,
          notes: e.notes ?? `Installment #${e.installmentNumber}`,
          isCustom: false,
        });
      });

    loans
      .filter((l) => l.outstandingPrincipal > 0 && !scheduledLoanIds.has(l.id))
      .forEach((l) => {
        items.push({
          id: `cal_loan_proj_${l.id}_${monthKey}`,
          title: `${l.loanName} EMI (Scheduled)`,
          category: 'EMI',
          date: buildSafeDate(calYear, calMonth, l.emiDueDay),
          amount: l.emiAmount,
          status: 'Upcoming',
          notes: `Monthly EMI due on day ${l.emiDueDay}`,
          isCustom: false,
        });
      });

    // 2. Active SIPs
    sipPlans
      .filter((s) => s.active)
      .forEach((s) => {
        items.push({
          id: `cal_sip_${s.id}_${monthKey}`,
          title: `SIP: ${s.fundName.split(' ').slice(0, 3).join(' ')}`,
          category: 'SIP',
          date: buildSafeDate(calYear, calMonth, s.installmentDay),
          amount: s.sipAmount,
          status: 'Upcoming',
          notes: `${s.amcName} · ${s.platform}`,
          isCustom: false,
        });
      });

    // 3. Salary credit date
    const monthSalaries = salaryRecords.filter((s) => s.month === calMonth && s.year === calYear);
    if (monthSalaries.length > 0) {
      monthSalaries.forEach((s) => {
        items.push({
          id: `cal_sal_${s.id}`,
          title: s.salaryName,
          category: 'Salary',
          date: s.creditDate,
          amount: s.netSalary,
          status: s.credited ? 'Paid' : 'Upcoming',
          notes: s.employer,
          isCustom: false,
        });
      });
    } else if (salaryRecords[0]) {
      const day = Number(salaryRecords[0].creditDate.slice(8, 10)) || 1;
      items.push({
        id: `cal_sal_est_${monthKey}`,
        title: `${salaryRecords[0].salaryName} (Expected)`,
        category: 'Salary',
        date: buildSafeDate(calYear, calMonth, day),
        amount: salaryRecords[0].netSalary,
        status: 'Upcoming',
        notes: salaryRecords[0].employer,
        isCustom: false,
      });
    }

    // 4. Credit card due dates
    accounts
      .filter((a) => a.accountType === 'Credit Card' && a.dueDay)
      .forEach((cc) => {
        items.push({
          id: `cal_cc_${cc.id}_${monthKey}`,
          title: `${cc.name} Due Date`,
          category: 'Credit Card',
          date: buildSafeDate(calYear, calMonth, cc.dueDay!),
          status: 'Upcoming',
          notes: cc.institution,
          isCustom: false,
        });
      });

    // 5. Investment maturities in this month
    investments
      .filter((inv) => inv.maturityDate && inv.maturityDate.slice(0, 7) === monthKey)
      .forEach((inv) => {
        items.push({
          id: `cal_mat_${inv.id}`,
          title: `Maturity: ${inv.name}`,
          category: 'Maturity',
          date: inv.maturityDate!,
          amount: inv.currentValue,
          status: 'Upcoming',
          notes: `${inv.category} · ${inv.institution}`,
          isCustom: false,
        });
      });

    // 6. Recurring expense bills in this month
    transactions
      .filter((t) => t.type === 'expense' && t.recurring && t.date.slice(0, 7) === monthKey)
      .forEach((t) => {
        items.push({
          id: `cal_rec_${t.id}`,
          title: t.title,
          category: t.categoryName === 'Insurance' ? 'Insurance' : 'Recurring Bill',
          date: t.date,
          amount: t.amount,
          status: t.status,
          notes: t.categoryName,
          isCustom: false,
        });
      });

    // 7. Custom events
    calendarEvents
      .filter((ev) => ev.date.slice(0, 7) === monthKey)
      .forEach((ev) => {
        items.push({
          id: ev.id,
          title: ev.title,
          category: ev.category,
          date: ev.date,
          amount: ev.amount,
          status: ev.status,
          notes: ev.notes,
          isCustom: true,
          rawCustom: ev,
        });
      });

    return items
      .filter((e) => (selectedCategory === 'all' ? true : e.category === selectedCategory))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [
    calMonth,
    calYear,
    emiSchedules,
    loans,
    sipPlans,
    salaryRecords,
    accounts,
    investments,
    transactions,
    calendarEvents,
    selectedCategory,
  ]);

  const navigateMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  const daysInMonth = getDaysInMonth(calYear, calMonth);
  const firstWeekday = new Date(Date.UTC(calYear, calMonth - 1, 1)).getUTCDay(); // 0=Sun
  const today = getTodayIST();

  // Current week dates (Sunday to Saturday around today if same month, else first week of month)
  const weekDays = useMemo(() => {
    const anchor =
      today.slice(0, 7) === `${calYear}-${String(calMonth).padStart(2, '0')}`
        ? Number(today.slice(8, 10))
        : 1;
    const anchorDate = new Date(Date.UTC(calYear, calMonth - 1, anchor));
    const startOffset = anchorDate.getUTCDay();
    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(anchorDate);
      d.setUTCDate(anchorDate.getUTCDate() - startOffset + i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, [calMonth, calYear, today]);

  const openAddEvent = (defaultDate?: string) => {
    setEditingCustom(null);
    setForm({
      title: '',
      category: 'Custom',
      date: defaultDate ?? buildSafeDate(calYear, calMonth, Number(today.slice(8, 10))),
      amount: 0,
      status: 'Upcoming',
      recurring: false,
      notes: '',
    });
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEventRecord) => {
    setEditingCustom(ev);
    setForm({
      title: ev.title,
      category: ev.category,
      date: ev.date,
      amount: ev.amount ?? 0,
      status: ev.status ?? 'Upcoming',
      recurring: !!ev.recurring,
      notes: ev.notes ?? '',
    });
    setActiveEvent(null);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveCalendarEvent({
      id: editingCustom?.id,
      title: form.title.trim(),
      category: form.category,
      date: form.date,
      amount: form.amount > 0 ? Number(form.amount) : undefined,
      status: form.status,
      recurring: form.recurring,
      notes: form.notes.trim() || undefined,
    });
    setEventModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Calendar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateMonth(-1)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-[160px] text-center text-base font-semibold">
            {formatFullMonthYear(calMonth, calYear)}
          </h2>
          <button
            type="button"
            onClick={() => navigateMonth(1)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 p-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(['month', 'week', 'agenda'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  viewMode === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <select
            aria-label="Filter calendar events"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Event Types</option>
            {ALL_CAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => openAddEvent()} className={primaryBtnClassName}>
            <Plus className="h-4 w-4" />
            <span>Add Reminder</span>
          </button>
        </div>
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
        {ALL_CAL_CATEGORIES.map((c) => (
          <span key={c} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: EVENT_COLORS[c] }} />
            <span>{c}</span>
          </span>
        ))}
      </div>

      {/* Month View */}
      {viewMode === 'month' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`pad-${i}`} className="min-h-[96px] bg-slate-50/50 dark:bg-slate-950/40" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const iso = buildSafeDate(calYear, calMonth, day);
              const dayEvents = unifiedEvents.filter((e) => e.date === iso);
              const isToday = iso === today;
              return (
                <div
                  key={iso}
                  className={`min-h-[96px] p-1.5 sm:p-2 ${isToday ? 'bg-teal-50/60 dark:bg-teal-950/25' : ''}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'font-bold text-teal-700 dark:text-teal-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {day}
                    </span>
                    <button
                      type="button"
                      onClick={() => openAddEvent(iso)}
                      className="text-slate-300 hover:text-teal-700 dark:text-slate-600 dark:hover:text-teal-400 text-xs leading-none cursor-pointer"
                      title={`Add reminder on ${formatDateIN(iso)}`}
                    >
                      +
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setActiveEvent(ev)}
                        className="w-full text-left truncate rounded px-1.5 py-0.5 text-[11px] font-medium text-white cursor-pointer block hover:opacity-90"
                        style={{ backgroundColor: EVENT_COLORS[ev.category] }}
                      >
                        {ev.title}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-slate-500 px-1">+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Weekly View */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((iso) => {
            const dayEvents = unifiedEvents.filter((e) => e.date === iso);
            return (
              <div
                key={iso}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 min-h-[220px]"
              >
                <div className="text-xs font-mono font-semibold text-slate-700 dark:text-slate-300 pb-2 border-b border-slate-100 dark:border-slate-800">
                  {formatDateIN(iso)}
                </div>
                <div className="mt-2 space-y-2">
                  {dayEvents.length === 0 ? (
                    <p className="text-xs text-slate-400">No events</p>
                  ) : (
                    dayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setActiveEvent(ev)}
                        className="w-full text-left rounded-lg p-2 text-xs text-white cursor-pointer"
                        style={{ backgroundColor: EVENT_COLORS[ev.category] }}
                      >
                        <div className="font-semibold truncate">{ev.title}</div>
                        {ev.amount ? <div className="font-mono text-[11px] opacity-90">{formatINR(ev.amount)}</div> : null}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Agenda View */}
      {viewMode === 'agenda' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {unifiedEvents.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No financial events scheduled for {formatFullMonthYear(calMonth, calYear)}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {unifiedEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setActiveEvent(ev)}
                  className="w-full text-left px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-3 w-3 rounded-xs shrink-0"
                      style={{ backgroundColor: EVENT_COLORS[ev.category] }}
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                        {ev.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {ev.category} · {formatDateIN(ev.date)}
                        {ev.notes ? ` · ${ev.notes}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    {ev.status && <StatusText status={ev.status} />}
                    {ev.amount ? (
                      <span className="font-mono text-sm font-semibold tabular-nums">{formatINR(ev.amount)}</span>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Event Detail Modal */}
      <Modal
        open={!!activeEvent}
        onClose={() => setActiveEvent(null)}
        title={activeEvent?.title ?? 'Event Details'}
      >
        {activeEvent && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-500">Category</div>
                <div className="mt-0.5 font-semibold">{activeEvent.category}</div>
              </div>
              <div>
                <div className="text-slate-500">Scheduled Date</div>
                <div className="mt-0.5 font-mono font-semibold">{formatDateIN(activeEvent.date)}</div>
              </div>
              {activeEvent.amount ? (
                <div>
                  <div className="text-slate-500">Amount</div>
                  <div className="mt-0.5 font-mono font-semibold">{formatINR(activeEvent.amount)}</div>
                </div>
              ) : null}
              {activeEvent.status && (
                <div>
                  <div className="text-slate-500">Status</div>
                  <div className="mt-0.5">
                    <StatusText status={activeEvent.status} />
                  </div>
                </div>
              )}
            </div>
            {activeEvent.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                {activeEvent.notes}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {activeEvent.isCustom && activeEvent.rawCustom && (
                <>
                  <button
                    type="button"
                    onClick={() => openEditEvent(activeEvent.rawCustom!)}
                    className={secondaryBtnClassName}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeEvent.rawCustom!.id;
                      setActiveEvent(null);
                      confirmAction({
                        title: 'Delete reminder?',
                        message: `Delete "${activeEvent.title}" from your financial calendar?`,
                        confirmLabel: 'Delete',
                        onConfirm: () => deleteCalendarEvent(id),
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </>
              )}
              <button type="button" onClick={() => setActiveEvent(null)} className={primaryBtnClassName}>
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add/Edit Custom Calendar Event Modal */}
      <Modal
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={editingCustom ? 'Edit Calendar Event' : 'Add Financial Reminder'}
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label className={labelClassName}>Event Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Car Insurance Renewal or Advance Tax"
              className={inputClassName}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClassName}>Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as CalendarEventCategory })}
                className={inputClassName}
              >
                {ALL_CAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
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
              <label className={labelClassName}>Amount (₹, optional)</label>
              <input
                type="number"
                min="0"
                value={form.amount || ''}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelClassName}>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as PaymentStatus })}
                className={inputClassName}
              >
                <option value="Upcoming">Upcoming</option>
                <option value="Due Soon">Due Soon</option>
                <option value="Overdue">Overdue</option>
                <option value="Paid">Paid</option>
              </select>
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
            <button type="button" onClick={() => setEventModalOpen(false)} className={secondaryBtnClassName}>
              Cancel
            </button>
            <button type="submit" className={primaryBtnClassName}>
              {editingCustom ? 'Update Event' : 'Save Reminder'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
