import React from 'react';
import { Bell, CheckCheck, RefreshCw, Trash2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatDateIN } from '../utils/date';
import {
  EmptyState,
  inputClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from '../components/ui/CommonUI';

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    settings,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    runNotificationScan,
    notify,
  } = useFinance();

  const browserSupported = typeof Notification !== 'undefined';
  const permission = browserSupported ? Notification.permission : 'denied';

  const handleEnableBrowserPush = async () => {
    if (!browserSupported) {
      notify('warning', 'Browser notifications are not supported on this device');
      return;
    }
    const res = await Notification.requestPermission();
    if (res === 'granted') {
      await updateSettings({ browserNotificationsEnabled: true });
      new Notification('My Finance Manager', {
        body: 'Browser payment reminders are now enabled for local sessions.',
        icon: '/pwa-192x192.png',
      });
      notify('success', 'Browser notifications enabled');
    } else {
      await updateSettings({ browserNotificationsEnabled: false });
      notify('warning', 'Notification permission was denied by the browser');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Deduplicated alerts for upcoming EMIs, SIP installments, insurance premiums, bills, and investment maturities.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const count = await runNotificationScan(true);
              notify(
                'info',
                count > 0 ? `Found ${count} new reminder${count > 1 ? 's' : ''}` : 'All reminders are up to date'
              );
            }}
            className={secondaryBtnClassName}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Check Reminders Now</span>
          </button>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className={primaryBtnClassName}
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All Read</span>
          </button>
        </div>
      </div>

      {/* Reminder Preferences */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Reminder Schedule & Delivery Preferences
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings?.reminder2DaysBefore ?? true}
              onChange={(e) => updateSettings({ reminder2DaysBefore: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>2 days before due date</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings?.reminder1DayBefore ?? true}
              onChange={(e) => updateSettings({ reminder1DayBefore: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>1 day before due date</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings?.reminderOnDueDate ?? true}
              onChange={(e) => updateSettings({ reminderOnDueDate: e.target.checked })}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>On due date</span>
          </label>
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500 whitespace-nowrap">Preferred Time:</label>
            <input
              type="time"
              value={settings?.customReminderTime ?? '09:00'}
              onChange={(e) => updateSettings({ customReminderTime: e.target.value })}
              className={`${inputClassName} py-1 font-mono`}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            Browser Notifications:{' '}
            <strong className="font-semibold">
              {permission === 'granted' && settings?.browserNotificationsEnabled ? 'Enabled' : permission === 'denied' ? 'Blocked in Browser' : 'Disabled'}
            </strong>
          </div>
          <div className="flex items-center gap-2">
            {settings?.browserNotificationsEnabled && permission === 'granted' ? (
              <button
                type="button"
                onClick={() => updateSettings({ browserNotificationsEnabled: false })}
                className={secondaryBtnClassName}
              >
                Disable Browser Alerts
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEnableBrowserPush}
                className={secondaryBtnClassName}
              >
                <Bell className="h-4 w-4" />
                <span>Enable Browser Notifications</span>
              </button>
            )}
          </div>
        </div>

        {/* Honest architectural disclosure on closed-browser push delivery */}
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <strong>Delivery Architecture Note:</strong> In Local-First mode, reminders are evaluated when the app is opened or refreshed (browser-only timers cannot reliably wake a closed browser). For guaranteed background push delivery while the browser is closed, deploy a scheduled Firebase Cloud Function + Cloud Scheduler dispatching Firebase Cloud Messaging (FCM) payloads using your VAPID key (Cloud Scheduler / scheduled Cloud Functions require Firebase Blaze pay-as-you-go billing).
        </p>
      </div>

      {/* Notification History */}
      {notifications.length === 0 ? (
        <EmptyState
          title="No alerts in your inbox"
          description="Upcoming EMIs, SIP installments, bills, and maturity reminders will appear here automatically."
          actionLabel="Scan Upcoming Payments"
          onAction={() => void runNotificationScan(false)}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex items-start justify-between gap-4 ${
                !n.read ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-teal-700 dark:text-teal-400">{n.type}</span>
                  <span>·</span>
                  <span className="font-mono">{n.dueDate ? `Due ${formatDateIN(n.dueDate)}` : formatDateIN(n.createdAt)}</span>
                  {!n.read && (
                    <>
                      <span>·</span>
                      <span className="font-semibold text-amber-700 dark:text-amber-400">Unread</span>
                    </>
                  )}
                </div>
                <h4 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {n.title}
                </h4>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id, !n.read)}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  {n.read ? 'Mark Unread' : 'Mark Read'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteNotification(n.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
