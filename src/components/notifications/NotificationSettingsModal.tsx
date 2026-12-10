'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import {
  X,
  Bell,
  Volume2,
  VolumeX,
  Smartphone,
  Laptop,
  CheckCircle2,
  AlertCircle,
  Send,
  Sliders,
  Share,
  PlusSquare,
  ShieldAlert,
} from 'lucide-react';
import {
  getPushSupportStatus,
  subscribeToPush,
  unsubscribeFromPush,
  getCurrentPushSubscription,
  playNotificationChime,
  PushSupportStatus,
} from '@/lib/pushManager';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationSettingsModal({ isOpen, onClose }: NotificationSettingsModalProps) {
  const { isAdmin, isSuperAdmin } = useAuth();
  const { success, error: toastError, info } = useToast();
  const [supportStatus, setSupportStatus] = useState<PushSupportStatus | null>(null);
  const [hasSubscription, setHasSubscription] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [isTestingPush, setIsTestingPush] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Preference categories
  const [prefs, setPrefs] = useState({
    taskUpdates: true,
    reportUpdates: true,
    announcements: true,
    chatMessages: true,
    systemAlerts: true,
    emailNotifications: true,
  });

  const loadStatus = async () => {
    const status = getPushSupportStatus();
    setSupportStatus(status);

    const sub = await getCurrentPushSubscription();
    setHasSubscription(Boolean(sub));

    if (typeof window !== 'undefined') {
      const isMuted = localStorage.getItem('hros_sound_muted') === 'true';
      setSoundEnabled(!isMuted);
    }

    try {
      const res = await api.notifications.getPreferences();
      if (res?.preferences) {
        setPrefs((prev) => ({
          ...prev,
          ...res.preferences,
        }));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadStatus();
    }
  }, [isOpen]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (typeof window !== 'undefined') {
      if (!next) {
        localStorage.setItem('hros_sound_muted', 'true');
      } else {
        localStorage.removeItem('hros_sound_muted');
        playNotificationChime();
      }
    }
  };

  const handleTogglePush = async () => {
    if (!supportStatus) return;

    if (hasSubscription) {
      // Unsubscribe
      try {
        setIsSubscribing(true);
        const sub = await getCurrentPushSubscription();
        if (sub) {
          await api.notifications.unsubscribePush(sub.endpoint);
        }
        await unsubscribeFromPush();
        setHasSubscription(false);
        success('Push notifications disabled for this device.');
      } catch (err: any) {
        toastError(err.message || 'Failed to disable push notifications');
      } finally {
        setIsSubscribing(false);
      }
    } else {
      // Subscribe
      try {
        setIsSubscribing(true);
        const { publicKey } = await api.notifications.getVapidPublicKey();
        if (!publicKey) {
          throw new Error('VAPID public key unavailable from server.');
        }

        const sub = await subscribeToPush(publicKey);
        if (sub) {
          const subJson = sub.toJSON();
          if (subJson.endpoint && subJson.keys) {
            await api.notifications.subscribePush({
              endpoint: subJson.endpoint,
              keys: {
                p256dh: subJson.keys.p256dh || '',
                auth: subJson.keys.auth || '',
              },
              userAgent: navigator.userAgent,
              deviceType: supportStatus.deviceType,
            });
            setHasSubscription(true);
            setSupportStatus(getPushSupportStatus());
            success('Push notifications enabled successfully! You will now receive background alerts.');
          }
        }
      } catch (err: any) {
        toastError(err.message || 'Failed to enable push notifications');
      } finally {
        setIsSubscribing(false);
      }
    }
  };

  const handleSendTestPush = async () => {
    try {
      setIsTestingPush(true);
      await api.notifications.sendTestPush();
      info('Test push dispatched! Check your device notification center.');
    } catch (err: any) {
      toastError(err.message || 'Failed to send test push notification.');
    } finally {
      setIsTestingPush(false);
    }
  };

  const handleSavePreferences = async () => {
    try {
      setSavingPrefs(true);
      await api.notifications.updatePreferences({
        ...prefs,
        soundEnabled,
      });
      success('Notification preferences saved successfully.');
      onClose();
    } catch (err: any) {
      toastError(err.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl sm:max-w-3xl lg:max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Notification Settings</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure real-time delivery, push alerts, and device preferences
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-6 overflow-y-auto">
          {/* Section 1: Device Push Notifications */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F0F8FF] dark:bg-slate-950/40 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {supportStatus?.deviceType === 'mobile' ? (
                    <Smartphone className="w-4 h-4" />
                  ) : (
                    <Laptop className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    System Push Notifications
                    {hasSubscription && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-500/40">
                        Active on this device
                      </span>
                    )}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Receive OS notifications when HROS is closed, minimized, or when working in other apps.
                  </p>
                </div>
              </div>
            </div>

            {/* iOS Add to Home Screen Helper */}
            {supportStatus?.requiresInstall && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5" /> iPhone / iPad Home Screen Setup Required
                </p>
                <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                  Apple requires Web Apps to be installed on your Home Screen to deliver push notifications.
                  Tap the Safari <strong>Share</strong> button, then select <strong>Add to Home Screen</strong> <PlusSquare className="inline w-3 h-3 mx-0.5" />.
                </p>
              </div>
            )}

            {/* Permission Denied Notice */}
            {supportStatus?.permission === 'denied' && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <div>
                  <p className="font-bold">Notifications Blocked by Browser</p>
                  <p className="text-[11px] mt-0.5">
                    Your browser has notifications set to blocked. Click the lock/info icon in the browser URL bar to change notification permission to "Allow".
                  </p>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isSubscribing || supportStatus?.permission === 'denied' || supportStatus?.requiresInstall}
                onClick={handleTogglePush}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm ${
                  hasSubscription
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-brand-600 hover:bg-brand-700 text-white'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                style={{ color: '#FFFFFF' }}
              >
                {isSubscribing ? (
                  <span>Processing...</span>
                ) : hasSubscription ? (
                  <span>Disable Push Notifications</span>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5" />
                    <span>Enable Push Notifications</span>
                  </>
                )}
              </button>

              {hasSubscription && (isAdmin || isSuperAdmin) && (
                <button
                  type="button"
                  disabled={isTestingPush}
                  onClick={handleSendTestPush}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 !text-[#052659] dark:!text-slate-200 border border-[#7DA0CA]/60 dark:border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  <span>{isTestingPush ? 'Sending...' : 'Send Test Notification'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Section 2: Notification Chime Sound */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F0F8FF] dark:bg-slate-950/40">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Audio Chime</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Play a pleasant harmonic chime when a notification arrives
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleSound}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                soundEnabled ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  soundEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Section 3: Notification Categories */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Notification Categories
            </h4>

            <div className="space-y-2">
              {[
                {
                  id: 'taskUpdates',
                  title: 'Task Assignments & Updates',
                  desc: 'When tasks are assigned, reassigned, started, or nearing deadline',
                },
                {
                  id: 'reportUpdates',
                  title: 'Progress Reports & Reviews',
                  desc: 'When reports are submitted, approved, rejected, or feedback provided',
                },
                {
                  id: 'announcements',
                  title: 'Company Announcements',
                  desc: 'Company-wide updates and leadership bulletins',
                },
                {
                  id: 'chatMessages',
                  title: 'Chat & Collaboration Messages',
                  desc: 'Direct messages and team channel mentions',
                },
                {
                  id: 'systemAlerts',
                  title: 'Governance & Security Alerts',
                  desc: 'Master admin notifications, role updates, and approvals',
                },
              ].map((cat) => {
                const isChecked = (prefs as any)[cat.id] !== false;
                return (
                  <label
                    key={cat.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 hover:bg-[#F0F8FF] dark:hover:bg-slate-800/40 cursor-pointer transition"
                  >
                    <div className="pr-3">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{cat.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{cat.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) =>
                        setPrefs((prev) => ({
                          ...prev,
                          [cat.id]: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 border-slate-300 dark:border-slate-700"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-[#F0F8FF] dark:bg-slate-900/90">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSavePreferences}
            disabled={savingPrefs}
            className="btn-primary px-5 py-2 text-xs font-bold rounded-xl bg-[#052659] hover:bg-[#0A2463] dark:bg-brand-600 dark:hover:bg-brand-700 !text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
            style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
          >
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

