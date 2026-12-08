import React, { useState } from 'react';
import { Cloud, IndianRupee, Lock, ShieldCheck } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { inputClassName, labelClassName, primaryBtnClassName, secondaryBtnClassName } from '../components/ui/CommonUI';

export const AuthPage: React.FC = () => {
  const { signIn, signUp, signInWithGoogle, continueAsDemo } = useFinance();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [includeSample, setIncludeSample] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(displayName || 'Personal User', email, password, includeSample);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B1120] p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
        {/* Left Informational Panel */}
        <div className="p-8 sm:p-10 bg-slate-900 text-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
                <IndianRupee className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight">My Finance Manager</span>
            </div>

            <h1 className="mt-8 text-2xl sm:text-3xl font-bold leading-tight text-white">
              Complete personal finance ledger built for Indian households.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Track salary slips, monthly expenses, reducing-balance loans, EMIs, SIP XIRR returns, multi-asset investments, budgets, and April–March financial year reports — synced between local IndexedDB and Firebase Firestore.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 space-y-3 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <Cloud className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
              <span>Sign in with Google for automatic two-way sync across Firebase Firestore and offline IndexedDB.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
              <span>Offline-first local vault — keep recording expenses even without internet; pending edits sync automatically when back online.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
              <span>Export complete JSON backups or CSV/PDF statements anytime from Settings & Reports.</span>
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          {/* Primary Cloud Sync Auth */}
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Sign in to My Finance Manager
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Use Google for encrypted Firebase Cloud + local IndexedDB sync, or use a local-only vault on this device.
            </p>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className={`${primaryBtnClassName} w-full mt-4`}
            >
              <Cloud className="h-4 w-4" />
              <span>{googleLoading ? 'Connecting Google Account...' : 'Continue with Google (Cloud Sync)'}</span>
            </button>
          </div>

          <div className="relative my-4 flex items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              OR LOCAL-ONLY VAULT
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 w-fit mb-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Local Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Create Local Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className={labelClassName} htmlFor="auth-name">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Rohan Deshmukh"
                  className={inputClassName}
                />
              </div>
            )}

            <div>
              <label className={labelClassName} htmlFor="auth-email">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputClassName}
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="auth-pass">
                Password
              </label>
              <input
                id="auth-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className={inputClassName}
              />
            </div>

            {mode === 'register' && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSample}
                  onChange={(e) => setIncludeSample(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Pre-populate with sample Indian financial data (clearable anytime)</span>
              </label>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`${secondaryBtnClassName} w-full`}
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In Locally' : 'Create Local Workspace'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={continueAsDemo}
              className="w-full text-center text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Explore Demo Workspace (Offline Local Mode)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
