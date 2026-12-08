import React, { useState } from 'react';
import { Cloud, CloudOff, Database, Download, Moon, RefreshCw, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { PWAInstallButton } from '../components/PWAControls';
import {
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    currentUser,
    isCloudUser,
    syncState,
    syncNow,
    signInWithGoogle,
    theme,
    toggleTheme,
    updateProfile,
    exportJSONBackup,
    restoreJSONBackup,
    loadSampleDataset,
    clearSampleAndAllData,
    deleteCurrentAccount,
    confirmAction,
    notify,
  } = useFinance();

  const [fullName, setFullName] = useState(profile?.fullName ?? currentUser?.displayName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [occupation, setOccupation] = useState(profile?.occupation ?? '');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      occupation: occupation.trim() || undefined,
    });
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : '';
        await restoreJSONBackup(text);
      } catch (err) {
        notify('error', 'Backup restore failed', err instanceof Error ? err.message : 'Invalid JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Profile Settings */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Profile & Regional Configuration
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Currency: INR (₹) · Timezone: Asia/Kolkata · Date Format: DD-MM-YYYY · Financial Year: April to March
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClassName}>Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClassName}
            />
          </div>
          <div>
            <label className={labelClassName}>Email</label>
            <input
              type="email"
              disabled
              value={profile?.email ?? currentUser?.email ?? ''}
              className={`${inputClassName} opacity-70`}
            />
          </div>
          <div>
            <label className={labelClassName}>Phone (optional)</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className={inputClassName}
            />
          </div>
          <div>
            <label className={labelClassName}>Occupation (optional)</label>
            <input
              type="text"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              placeholder="e.g. Senior Software Engineer"
              className={inputClassName}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" className={primaryBtnClassName}>
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* Appearance & PWA */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance & Progressive Web App
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Switch between Light and Dark themes or install My Finance Manager for offline home-screen access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton />
          <button type="button" onClick={toggleTheme} className={secondaryBtnClassName}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          </button>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Data Backup, Restore & Sample Dataset
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Export your entire IndexedDB vault (all 18 stores) to JSON or restore from an existing backup file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={exportJSONBackup} className={primaryBtnClassName}>
            <Download className="h-4 w-4" />
            <span>Export JSON Backup</span>
          </button>

          <label className={`${secondaryBtnClassName} cursor-pointer`}>
            <Upload className="h-4 w-4" />
            <span>Restore from JSON</span>
            <input type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() =>
              confirmAction({
                title: 'Load sample Indian finance dataset?',
                message: 'This replaces your current local records with demonstration data (6 months of salaries, expenses, loans, EMIs, SIPs, investments, budgets, and goals).',
                confirmLabel: 'Load Sample Data',
                destructive: false,
                onConfirm: loadSampleDataset,
              })
            }
            className={secondaryBtnClassName}
          >
            <Database className="h-4 w-4" />
            <span>Load Sample Data</span>
          </button>

          <button
            type="button"
            onClick={() =>
              confirmAction({
                title: 'Clear all financial records?',
                message: 'Removes all transactions, salaries, loans, EMIs, SIPs, investments, budgets, and goals while keeping default categories and accounts.',
                confirmLabel: 'Clear All Data',
                destructive: true,
                onConfirm: clearSampleAndAllData,
              })
            }
            className={secondaryBtnClassName}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Clear All Financial Data</span>
          </button>
        </div>
      </section>

      {/* Firebase Cloud Sync & Local-First IndexedDB */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Firebase Cloud Sync & Local IndexedDB
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
              {isCloudUser
                ? 'Two-way offline-first synchronization is active. Every change is saved instantaneously to local IndexedDB and automatically mirrored to your private Firebase Firestore database.'
                : 'Currently running in Local-Only IndexedDB Mode. Sign in with Google to enable automatic two-way sync across Firebase Firestore and local IndexedDB.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isCloudUser ? (
              <button
                type="button"
                onClick={() => void syncNow(false)}
                disabled={syncState.status === 'syncing'}
                className={primaryBtnClassName}
              >
                <RefreshCw className={`h-4 w-4 ${syncState.status === 'syncing' ? 'animate-spin' : ''}`} />
                <span>{syncState.status === 'syncing' ? 'Syncing...' : 'Sync Now'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className={primaryBtnClassName}
              >
                <Cloud className="h-4 w-4" />
                <span>Sign in with Google for Cloud Sync</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Storage Mode</p>
            <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              {isCloudUser ? (
                <>
                  {syncState.status === 'offline' ? (
                    <CloudOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <Cloud className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  )}
                  <span>Firebase Cloud + IndexedDB</span>
                </>
              ) : (
                <span>Local-Only IndexedDB</span>
              )}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Pending Offline Queue</p>
            <p className="mt-0.5 font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              {isCloudUser ? `${syncState.pendingCount} item(s)` : 'Local only'}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Last Cloud Sync</p>
            <p className="mt-0.5 font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
              {syncState.lastSyncedAt
                ? new Date(syncState.lastSyncedAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : isCloudUser
                  ? 'Pending initial sync'
                  : 'Not connected'}
            </p>
          </div>
        </div>

        {syncState.errorMessage && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            Last sync notice: {syncState.errorMessage}. Local IndexedDB remains unaffected — click Sync Now to retry.
          </div>
        )}
      </section>

      {/* Danger Zone */}
      <section className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-red-700 dark:text-red-400">
            {isCloudUser ? 'Delete Cloud & Local Financial Data' : 'Delete Local Account & Wipe Data'}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {isCloudUser
              ? 'Permanently deletes all your synced financial records from both Firebase Firestore and local IndexedDB, then signs you out.'
              : 'Permanently deletes this local user profile and all associated financial records from IndexedDB.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            confirmAction({
              title: 'Delete account data permanently?',
              message: isCloudUser
                ? 'This will permanently wipe your synced records in Firebase Firestore and local IndexedDB. Export a JSON backup first if needed.'
                : 'This will permanently wipe your local account and every financial record in IndexedDB. Export a JSON backup first if needed.',
              confirmLabel: 'Delete Account & Data',
              destructive: true,
              onConfirm: deleteCurrentAccount,
            })
          }
          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="h-4 w-4" />
          <span>Delete Account</span>
        </button>
      </section>
    </div>
  );
};
