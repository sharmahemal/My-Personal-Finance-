import { PaymentStatus } from '../types/finance';

export const INDIA_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's date in Asia/Kolkata as YYYY-MM-DD.
 */
export function getTodayIST(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? String(now.getFullYear());
  const m = parts.find((p) => p.type === 'month')?.value ?? String(now.getMonth() + 1).padStart(2, '0');
  const d = parts.find((p) => p.type === 'day')?.value ?? String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthYearIST(): { month: number; year: number } {
  const today = getTodayIST();
  const [y, m] = today.split('-').map(Number);
  return { month: m, year: y };
}

/**
 * Formats ISO YYYY-MM-DD into Indian DD-MM-YYYY format.
 */
export function formatDateIN(isoDate?: string | null): string {
  if (!isoDate) return '—';
  const clean = isoDate.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function formatMonthYear(month: number, year: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatFullMonthYear(month: number, year: number): string {
  const date = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function getDaysInMonth(year: number, month: number): number {
  // month is 1-indexed (1-12). Passing day 0 of next month handles leap years properly.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Builds a valid YYYY-MM-DD date clamping day to the month's maximum days
 * (handles Feb 28/29 leap years and 30-day months).
 */
export function buildSafeDate(year: number, month: number, day: number): string {
  const maxDay = getDaysInMonth(year, month);
  const clamped = Math.max(1, Math.min(day, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Adds months safely with day clamping.
 */
export function addMonthsSafe(isoDate: string, monthsToAdd: number, preferredDay?: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  return buildSafeDate(targetYear, targetMonth, preferredDay ?? d);
}

/**
 * Returns difference in calendar days (target - base).
 */
export function diffDays(targetIso: string, baseIso: string = getTodayIST()): number {
  const [ty, tm, td] = targetIso.slice(0, 10).split('-').map(Number);
  const [by, bm, bd] = baseIso.slice(0, 10).split('-').map(Number);
  const tUtc = Date.UTC(ty, tm - 1, td);
  const bUtc = Date.UTC(by, bm - 1, bd);
  return Math.round((tUtc - bUtc) / (1000 * 60 * 60 * 24));
}

export function derivePaymentStatus(dueDate: string, currentStatus?: PaymentStatus): PaymentStatus {
  if (currentStatus === 'Paid') return 'Paid';
  if (currentStatus === 'Partial') return 'Partial';
  const days = diffDays(dueDate, getTodayIST());
  if (days < 0) return 'Overdue';
  if (days <= 5) return 'Due Soon';
  return 'Upcoming';
}

/**
 * Indian Financial Year (April 1 to March 31).
 * For e.g. 2026-12-08 => FY startYear = 2026 (FY 2026-27: 2026-04-01 to 2027-03-31)
 * For e.g. 2026-02-15 => FY startYear = 2025 (FY 2025-26: 2025-04-01 to 2026-03-31)
 */
export function getFinancialYearStart(year: number, month: number): number {
  return month >= 4 ? year : year - 1;
}

export function getFinancialYearLabel(fyStartYear: number): string {
  return `FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`;
}

export function getFinancialYearRange(fyStartYear: number): { start: string; end: string } {
  return {
    start: `${fyStartYear}-04-01`,
    end: `${fyStartYear + 1}-03-31`,
  };
}

export function getCalendarYearRange(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  };
}

export function getPreviousMonthYear(month: number, year: number): { month: number; year: number } {
  if (month === 1) return { month: 12, year: year - 1 };
  return { month: month - 1, year };
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function isDateInMonth(isoDate: string, month: number, year: number): boolean {
  const key = getMonthKey(year, month);
  return isoDate.slice(0, 7) === key;
}

export function isDateInRange(isoDate: string, startIso: string, endIso: string): boolean {
  const d = isoDate.slice(0, 10);
  return d >= startIso && d <= endIso;
}

export const MONTHS_LIST = [
  { value: 1, label: 'January', short: 'Jan' },
  { value: 2, label: 'February', short: 'Feb' },
  { value: 3, label: 'March', short: 'Mar' },
  { value: 4, label: 'April', short: 'Apr' },
  { value: 5, label: 'May', short: 'May' },
  { value: 6, label: 'June', short: 'Jun' },
  { value: 7, label: 'July', short: 'Jul' },
  { value: 8, label: 'August', short: 'Aug' },
  { value: 9, label: 'September', short: 'Sep' },
  { value: 10, label: 'October', short: 'Oct' },
  { value: 11, label: 'November', short: 'Nov' },
  { value: 12, label: 'December', short: 'Dec' },
];
