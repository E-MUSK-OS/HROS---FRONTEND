'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, Download, Share, X } from 'lucide-react';
import { detectDeviceType, subscribeToPush } from '@/lib/pushManager';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const SESSION_DISMISS_KEY = 'hros_pwa_install_dismissed_session';

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    nav.standalone === true
  );
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
}

export function PwaInstallPrompt() {
  const { user } = useAuth();
  const { error: toastError } = useToast();
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [showStandaloneNotifPrompt, setShowStandaloneNotifPrompt] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);

  const registerPushSubscription = async () => {
    if (!user?.id || typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
      }
      if (perm !== 'granted') return;

      let publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';
      if (!publicKey) {
        const res = await fetch('/api/v1/notifications/push/public-key', {
          credentials: 'include',
        });
        if (res.ok) {
          const json = await res.json();
          publicKey = json?.data?.publicKey || json?.publicKey || '';
        }
      }
      if (!publicKey) return;

      const reg = await navigator.serviceWorker?.ready;
      let sub = reg ? await reg.pushManager.getSubscription() : null;
      if (!sub) {
        sub = await subscribeToPush(publicKey);
      }
      if (!sub) return;
      const subJson = sub.toJSON();
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) return;

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: {
            p256dh: subJson.keys.p256dh,
            auth: subJson.keys.auth,
          },
          userAgent: navigator.userAgent,
          deviceType: detectDeviceType(),
        }),
      });
      if (!res.ok) {
        if (res.status === 401) return;
        const errText = await res.text().catch(() => '');
        console.error('[HROS Push] Failed to save push subscription:', res.status, errText);
        toastError(`Failed to register push notifications (${res.status}).`);
      }
    } catch (err: any) {
      console.error('[HROS Push] Error registering push subscription:', err);
    }
  };

  // Automatically verify/re-sync PushSubscription on app load whenever logged in and permission is granted
  useEffect(() => {
    if (!user?.id || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      registerPushSubscription();
    }
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 1. Register root-scope service worker on app load
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const standalone = isStandaloneMode();
    const ios = isIosDevice();

    // If running inside iOS/installed standalone app and notifications not yet granted, offer one-tap enable
    if (standalone && ios && 'Notification' in window && Notification.permission === 'default') {
      setShowStandaloneNotifPrompt(true);
    }

    if (standalone) return;

    const isDismissedThisSession = () => {
      try {
        return sessionStorage.getItem(SESSION_DISMISS_KEY) === 'true';
      } catch {
        return false;
      }
    };

    if (ios && !isDismissedThisSession()) {
      const timer = setTimeout(() => setShowIosGuide(true), 2500);
      return () => clearTimeout(timer);
    }

    const existingPrompt = (window as unknown as { __HROS_DEFERRED_INSTALL_PROMPT?: BeforeInstallPromptEvent })
      .__HROS_DEFERRED_INSTALL_PROMPT;
    if (existingPrompt) {
      deferredPromptRef.current = existingPrompt;
      if (!isDismissedThisSession()) {
        setCanInstall(true);
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      (window as unknown as { __HROS_DEFERRED_INSTALL_PROMPT?: BeforeInstallPromptEvent }).__HROS_DEFERRED_INSTALL_PROMPT =
        e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent('hros_install_prompt_ready'));
      if (!isDismissedThisSession()) {
        setCanInstall(true);
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      (window as unknown as { __HROS_DEFERRED_INSTALL_PROMPT?: null }).__HROS_DEFERRED_INSTALL_PROMPT = null;
      window.dispatchEvent(new CustomEvent('hros_install_prompt_ready'));
      setCanInstall(false);
      setShowIosGuide(false);
      // Immediately ask for notification permission after successful install
      registerPushSubscription();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) return;
    try {
      setInstalling(true);
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        setCanInstall(false);
        deferredPromptRef.current = null;
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleDismiss = () => {
    setCanInstall(false);
    setShowIosGuide(false);
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, 'true');
    } catch {}
  };

  const handleStandaloneEnableNotifs = async () => {
    try {
      setEnablingPush(true);
      await registerPushSubscription();
    } finally {
      setEnablingPush(false);
      setShowStandaloneNotifPrompt(false);
    }
  };

  if (!canInstall && !showIosGuide && !showStandaloneNotifPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[9990] sm:max-w-sm animate-in fade-in slide-in-from-bottom-3 duration-200">
      <div className="rounded-2xl bg-white dark:bg-[#052659] border border-[#C1E8FF] dark:border-blue-400/30 shadow-2xl p-4 flex items-start gap-3">
        <div className="avatar-badge w-10 h-10 rounded-xl bg-[#052659] dark:bg-blue-600 !text-white flex items-center justify-center shrink-0 font-black text-base shadow-sm">
          {showStandaloneNotifPrompt ? (
            <Bell className="w-5 h-5 !text-white" style={{ color: '#FFFFFF', stroke: '#FFFFFF' }} />
          ) : (
            <Download className="w-5 h-5 !text-white" style={{ color: '#FFFFFF', stroke: '#FFFFFF' }} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          {canInstall && (
            <>
              <h4 className="text-sm font-bold text-[#021024] dark:text-white">Install HROS</h4>
              <p className="text-xs text-[#1E4D7B] dark:text-slate-200 mt-0.5 leading-relaxed">
                Add HROS to your desktop or home screen for instant launch and live background alerts.
              </p>
              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={installing}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#052659] hover:bg-[#021024] dark:bg-blue-600 dark:hover:bg-blue-500 !text-white transition cursor-pointer disabled:opacity-60"
                  style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                >
                  {installing ? 'Installing...' : 'Install HROS'}
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1E4D7B] dark:text-slate-200 hover:bg-[#EAF4FC] dark:hover:bg-white/10 transition cursor-pointer"
                >
                  Not now
                </button>
              </div>
            </>
          )}

          {showIosGuide && !canInstall && (
            <>
              <h4 className="text-sm font-bold text-[#021024] dark:text-white">Install HROS on iPhone/iPad</h4>
              <p className="text-xs text-[#1E4D7B] dark:text-slate-200 mt-1 leading-relaxed flex items-center gap-1 flex-wrap">
                Tap <Share className="w-3.5 h-3.5 inline text-blue-600 dark:text-blue-300" />{' '}
                <strong>Share → Add to Home Screen</strong> to install and enable push alerts.
              </p>
            </>
          )}

          {showStandaloneNotifPrompt && (
            <>
              <h4 className="text-sm font-bold text-[#021024] dark:text-white">Enable Push Notifications</h4>
              <p className="text-xs text-[#1E4D7B] dark:text-slate-200 mt-0.5 leading-relaxed">
                Get live HROS alerts even when the app is closed.
              </p>
              <div className="flex items-center gap-2 mt-3">
                <button
                  type="button"
                  onClick={handleStandaloneEnableNotifs}
                  disabled={enablingPush}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#052659] hover:bg-[#021024] dark:bg-blue-600 dark:hover:bg-blue-500 !text-white transition cursor-pointer disabled:opacity-60"
                  style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                >
                  {enablingPush ? 'Enabling...' : 'Enable Notifications'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStandaloneNotifPrompt(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1E4D7B] dark:text-slate-200 hover:bg-[#EAF4FC] dark:hover:bg-white/10 transition cursor-pointer"
                >
                  Later
                </button>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={
            showStandaloneNotifPrompt
              ? () => setShowStandaloneNotifPrompt(false)
              : handleDismiss
          }
          aria-label="Close"
          className="p-1 rounded-lg text-[#1E4D7B] dark:text-slate-300 hover:bg-[#EAF4FC] dark:hover:bg-white/10 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
