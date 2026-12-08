import React, { useState } from 'react';
import { Database, Download, Moon, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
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

      {/* Storage Mode & Optional Firebase Note */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2.5">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Storage Architecture (Local-First IndexedDB)
        </h3>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Active Storage: <strong>Local-Only IndexedDB Mode</strong> (<span className="font-mono">my_finance_manager_db</span> across 18 structured object stores). No sensitive credentials are hardcoded in the frontend bundle. To enable optional multi-device Firebase Firestore synchronization or FCM background notifications later, configure the <span className="font-mono">VITE_FIREBASE_*</span> environment variables documented in <span className="font-mono">.env.example</span> with your Firebase project.
        </p>
      </section>

      {/* Danger Zone */}
      <section className="rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-red-700 dark:text-red-400">
            Delete Local Account & Wipe Data
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Permanently deletes this local user profile and all associated financial records from IndexedDB.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            confirmAction({
              title: 'Delete account permanently?',
              message: 'This will permanently wipe your local account and every financial record in IndexedDB. Export a JSON backup first if needed.',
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
