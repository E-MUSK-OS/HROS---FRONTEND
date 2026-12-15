'use client';

import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle2, ShieldAlert, X, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import {
  requestDesktopNotificationPermission,
  showDesktopNotification,
  playNotificationChime,
  subscribeToPush,
  detectDeviceType,
} from '@/lib/pushManager';
import { api } from '@/lib/api';

export function DesktopNotificationPrompt() {
  const { success, error: toastError, info } = useToast();
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [dismissed, setDismissed] = useState(false);
  const [forcePromptAfterLogin, setForcePromptAfterLogin] = useState(false);
  const [enabling, setEnabling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return;
    }

    setPermission(Notification.permission);

    const shouldPromptLogin = localStorage.getItem('hros_prompt_push_on_login') === 'true';
    if (shouldPromptLogin) {
      setForcePromptAfterLogin(true);
      setDismissed(false);
      return;
    }

    const isDismissed = localStorage.getItem('hros_notif_prompt_dismissed') === 'true';
    if (isDismissed) {
      setDismissed(true);
    }
  }, []);

  const handleEnable = async () => {
    try {
      setEnabling(true);
      const granted = await requestDesktopNotificationPermission();
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPermission(Notification.permission);
      }

      if (granted) {
        try {
          const { publicKey } = await api.notifications.getVapidPublicKey();
          if (publicKey) {
            const sub = await subscribeToPush(publicKey);
            if (sub) {
              const subJson = sub.toJSON();
              if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
                await api.notifications.subscribePush({
                  endpoint: subJson.endpoint,
                  keys: {
                    p256dh: subJson.keys.p256dh,
                    auth: subJson.keys.auth,
                  },
                  userAgent: navigator.userAgent,
                  deviceType: detectDeviceType(),
                });
              }
            }
          }
        } catch {
          // Desktop notification still works even if VAPID push subscription fails
        }
        if (typeof window !== 'undefined') {
          localStorage.setItem('hros_push_enabled', 'true');
          localStorage.removeItem('hros_prompt_push_on_login');
          localStorage.removeItem('hros_notif_prompt_dismissed');
        }
        setForcePromptAfterLogin(false);
        success('Desktop notifications enabled! Check the bottom-right of your screen for the test alert.');
        setDismissed(true);
      } else {
        toastError(
          'Notification permission was not granted. Please check your browser address bar (lock/settings icon) to allow notifications.'
        );
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to request notification permission');
    } finally {
      setEnabling(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    setForcePromptAfterLogin(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('hros_prompt_push_on_login');
      localStorage.setItem('hros_notif_prompt_dismissed', 'true');
    }
  };

  const handleTestNotification = async () => {
    playNotificationChime();
    await showDesktopNotification('🎉 HROS Live Desktop Alert', {
      body: 'Live notifications are working perfectly on your desktop! You will receive alerts for tasks, messages, and updates.',
      tag: 'hros-test-alert',
      url: '/notifications',
    });
    info('Test alert sent to your desktop notification center.');
  };

  if (permission === 'unsupported' || dismissed) {
    return null;
  }

  // Show the prominent banner if permission is 'default' OR user logged out and just logged back in
  if (permission === 'default' || (permission === 'granted' && forcePromptAfterLogin)) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-slate-900 dark:bg-gradient-to-r dark:from-blue-900/40 dark:via-indigo-900/30 dark:to-slate-900 border border-slate-800 dark:border-blue-500/30 p-4 shadow-sm dark:shadow-lg animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-600/15 border border-brand-500/30 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-brand-500 animate-bounce" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                Enable Live Desktop Notifications
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-brand-600/15 text-brand-500 border border-brand-500/30 font-semibold">
                  Recommended
                </span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Receive instant pop-up alerts on your Windows desktop for new tasks, member mentions, chat messages, and reports.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-50 transition cursor-pointer"
            >
              Later
            </button>
            <Button
              size="sm"
              variant="primary"
              onClick={handleEnable}
              isLoading={enabling}
              className="text-xs font-semibold px-4"
            >
              <Bell className="w-3.5 h-3.5 mr-1.5" />
              Enable Notifications
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // If permission is denied, show helpful alert on how to unblock
  if (permission === 'denied') {
    return (
      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-200 font-medium">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Desktop notifications are currently blocked by your browser. Click the lock/settings icon next to the address bar to allow notifications.
          </span>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="text-amber-600 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 p-1 cursor-pointer"
          aria-label="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return null;
}
