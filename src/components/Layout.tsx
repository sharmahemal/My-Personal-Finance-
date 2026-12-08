import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  Cloud,
  CloudOff,
  CreditCard,
  FileSpreadsheet,
  FolderKanban,
  IndianRupee,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PieChart,
  RefreshCw,
  Repeat,
  Settings,
  Sun,
  Target,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { NavPage } from '../types/finance';
import { MONTHS_LIST } from '../utils/date';
import { OfflineIndicator, PWAInstallButton } from './PWAControls';

interface NavGroup {
  label: string;
  items: { id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Cash Flow',
    items: [
      { id: 'salary', label: 'Salary', icon: Briefcase },
      { id: 'income', label: 'Income', icon: ArrowDownCircle },
      { id: 'expenses', label: 'Expenses', icon: ArrowUpCircle },
      { id: 'accounts', label: 'Accounts', icon: Wallet },
      { id: 'transactions', label: 'Transactions', icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Liabilities & Wealth',
    items: [
      { id: 'loans', label: 'Loans', icon: Landmark },
      { id: 'emis', label: 'EMI Management', icon: CreditCard },
      { id: 'sips', label: 'SIP Management', icon: Repeat },
      { id: 'investments', label: 'Investments', icon: TrendingUp },
    ],
  },
  {
    label: 'Planning & System',
    items: [
      { id: 'budgets', label: 'Budgets', icon: PieChart },
      { id: 'goals', label: 'Financial Goals', icon: Target },
      { id: 'categories', label: 'Categories', icon: FolderKanban },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Financial Overview',
  salary: 'Salary Management',
  income: 'Income Tracker',
  expenses: 'Expense Tracker',
  loans: 'Loan Management',
  emis: 'EMI Schedule & Payments',
  sips: 'SIP Management',
  investments: 'Investment Portfolio',
  accounts: 'Accounts & Transfers',
  calendar: 'Financial Calendar',
  notifications: 'Notification Center',
  reports: 'Monthly & Yearly Reports',
  categories: 'Category Management',
  budgets: 'Category Budgets',
  goals: 'Financial Goals',
  transactions: 'Transaction Ledger',
  settings: 'Settings & Backup',
};

const MONTH_PICKER_PAGES: NavPage[] = ['dashboard', 'expenses', 'income', 'budgets', 'emis'];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    setActivePage,
    selectedMonth,
    selectedYear,
    setSelectedMonth,
    setSelectedYear,
    theme,
    toggleTheme,
    currentUser,
    isCloudUser,
    syncState,
    profile,
    settings,
    unreadNotificationsCount,
    signOut,
    signInWithGoogle,
    syncNow,
    clearSampleAndAllData,
    confirmAction,
  } = useFinance();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 4 + i);
  const showMonthFilter = MONTH_PICKER_PAGES.includes(activePage);

  const handleNav = (id: NavPage) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shrink-0">
            <IndianRupee className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            My Finance Manager
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-teal-700/10 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'notifications' && unreadNotificationsCount > 0 && (
                        <span className="font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          {unreadNotificationsCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {profile?.fullName ?? currentUser?.displayName ?? 'Local User'}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {isCloudUser
                ? currentUser?.email || 'Firebase Cloud Sync'
                : currentUser?.isDemo
                  ? 'Demo Workspace · Local'
                  : currentUser?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0"
            title="Switch account or sign out"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {!isCloudUser && (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Cloud className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
            <span>Connect Google Cloud Sync</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="h-full w-72 max-w-[85vw]">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64 pb-16 lg:pb-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-4 sm:px-6 h-14">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              {PAGE_TITLES[activePage]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {showMonthFilter && (
              <div className="hidden sm:flex items-center gap-1.5">
                <select
                  aria-label="Select reporting month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-teal-600 focus:outline-none cursor-pointer"
                >
                  {MONTHS_LIST.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select reporting year"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium font-mono tabular-nums text-slate-800 dark:text-slate-100 focus:border-teal-600 focus:outline-none cursor-pointer"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isCloudUser ? (
              <button
                type="button"
                onClick={() => void syncNow(false)}
                disabled={syncState.status === 'syncing'}
                title={
                  syncState.status === 'offline'
                    ? `Offline — ${syncState.pendingCount} pending local change(s)`
                    : syncState.status === 'error'
                      ? 'Sync error — click to retry'
                      : 'Sync local IndexedDB with Firebase Firestore'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {syncState.status === 'syncing' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-700 dark:text-teal-400" />
                ) : syncState.status === 'offline' ? (
                  <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                )}
                <span className="hidden md:inline">
                  {syncState.status === 'syncing'
                    ? 'Syncing...'
                    : syncState.status === 'offline'
                      ? `Offline (${syncState.pendingCount})`
                      : syncState.status === 'error'
                        ? 'Retry Sync'
                        : 'Sync Now'}
                </span>
              </button>
            ) : null}

            <PWAInstallButton compact={false} />

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Clearable Sample Data Notice (only visible while sample data is active) */}
        {settings?.sampleDataLoaded && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/60 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Demonstration dataset active (stored locally in IndexedDB). You can edit any record or start with a clean ledger.
            </span>
            <button
              type="button"
              onClick={() =>
                confirmAction({
                  title: 'Clear sample data?',
                  message:
                    'This removes all sample transactions, salaries, loans, EMIs, SIPs, investments, budgets, and goals while keeping default categories and accounts.',
                  confirmLabel: 'Clear Sample Data',
                  destructive: true,
                  onConfirm: clearSampleAndAllData,
                })
              }
              className="font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              Clear Sample Data
            </button>
          </div>
        )}

        {/* Mobile Month Selector Bar when applicable */}
        {showMonthFilter && (
          <div className="sm:hidden flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Reporting Period</span>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-medium"
              >
                {MONTHS_LIST.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.short}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-xs font-mono"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation (56px height, <=15% viewport) */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-5"
      >
        {[
          { id: 'dashboard' as NavPage, label: 'Home', icon: LayoutDashboard },
          { id: 'expenses' as NavPage, label: 'Expenses', icon: ArrowUpCircle },
          { id: 'loans' as NavPage, label: 'Loans', icon: Landmark },
          { id: 'reports' as NavPage, label: 'Reports', icon: BarChart3 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNav(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Menu className="h-4 w-4" />
          <span>More</span>
        </button>
      </nav>

      <OfflineIndicator />
    </div>
  );
};
