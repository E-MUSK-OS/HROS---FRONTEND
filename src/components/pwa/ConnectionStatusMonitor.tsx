'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { WifiOff, ServerCrash, Gauge, RefreshCw, X, CheckCircle2 } from 'lucide-react';
import { getApiBaseUrl } from '@/lib/api';

type ConnectionState = 'online' | 'offline' | 'server_down' | 'slow';

const NORMAL_CHECK_MS = 30_000;
const PROBLEM_CHECK_MS = 5_000;
const HEALTH_TIMEOUT_MS = 10_000;
const SLOW_THRESHOLD_MS = 3_000;

export function ConnectionStatusMonitor() {
  const [status, setStatus] = useState<ConnectionState>('online');
  const [checking, setChecking] = useState(false);
  const [slowDismissed, setSlowDismissed] = useState(false);
  const [showBackOnline, setShowBackOnline] = useState(false);

  const failCountRef = useRef(0);
  const slowCountRef = useRef(0);
  const prevStatusRef = useRef<ConnectionState>('online');
  const inFlightRef = useRef(false);
  const backOnlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickRecheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateStatus = useCallback((next: ConnectionState) => {
    const prev = prevStatusRef.current;
    if (prev !== next) {
      prevStatusRef.current = next;
      setStatus(next);
      if (next === 'online') {
        setSlowDismissed(false);
        if (prev === 'offline' || prev === 'server_down') {
          setShowBackOnline(true);
          if (backOnlineTimerRef.current) clearTimeout(backOnlineTimerRef.current);
          backOnlineTimerRef.current = setTimeout(() => setShowBackOnline(false), 3500);
        }
      }
    }
  }, []);

  const checkHealth = useCallback(
    async (isManualRetry = false) => {
      if (typeof window === 'undefined') return;
      if (document.visibilityState === 'hidden' && !isManualRetry) return;

      if (!navigator.onLine) {
        failCountRef.current = 0;
        slowCountRef.current = 0;
        updateStatus('offline');
        return;
      }

      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (isManualRetry) setChecking(true);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
      const startedAt = performance.now();

      try {
        const rootUrl = getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
        const res = await fetch(`${rootUrl}/api/health`, {
          method: 'GET',
          cache: 'no-store',
          mode: 'cors',
          signal: controller.signal,
        });
        const elapsedMs = performance.now() - startedAt;

        if (!navigator.onLine) {
          failCountRef.current = 0;
          slowCountRef.current = 0;
          updateStatus('offline');
          return;
        }

        if (res.status === 502 || res.status === 503 || res.status === 504 || !res.ok) {
          failCountRef.current += 1;
          slowCountRef.current = 0;
          if (failCountRef.current >= 2 || isManualRetry) {
            updateStatus('server_down');
          } else {
            if (quickRecheckTimerRef.current) clearTimeout(quickRecheckTimerRef.current);
            quickRecheckTimerRef.current = setTimeout(() => checkHealth(false), 150);
          }
          return;
        }

        failCountRef.current = 0;
        if (elapsedMs > SLOW_THRESHOLD_MS) {
          slowCountRef.current += 1;
          if (slowCountRef.current >= 2) {
            updateStatus('slow');
          } else {
            updateStatus('online');
            if (quickRecheckTimerRef.current) clearTimeout(quickRecheckTimerRef.current);
            quickRecheckTimerRef.current = setTimeout(() => checkHealth(false), 150);
          }
        } else {
          slowCountRef.current = 0;
          updateStatus('online');
        }
      } catch {
        if (!navigator.onLine) {
          failCountRef.current = 0;
          slowCountRef.current = 0;
          updateStatus('offline');
        } else {
          failCountRef.current += 1;
          slowCountRef.current = 0;
          if (failCountRef.current >= 2 || isManualRetry) {
            updateStatus('server_down');
          } else {
            if (quickRecheckTimerRef.current) clearTimeout(quickRecheckTimerRef.current);
            quickRecheckTimerRef.current = setTimeout(() => checkHealth(false), 150);
          }
        }
      } finally {
        clearTimeout(timeoutId);
        inFlightRef.current = false;
        if (isManualRetry) setChecking(false);
      }
    },
    [updateStatus]
  );

  // Initial check + browser online/offline/visibility listeners
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator.onLine) {
      updateStatus('offline');
    } else {
      checkHealth(false);
    }

    const handleOffline = () => {
      failCountRef.current = 0;
      slowCountRef.current = 0;
      updateStatus('offline');
    };
    const handleOnline = () => {
      checkHealth(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkHealth(false);
      }
    };

    const handleHealthTrigger = () => {
      checkHealth(false);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('hros_health_check_now', handleHealthTrigger);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('hros_health_check_now', handleHealthTrigger);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (backOnlineTimerRef.current) clearTimeout(backOnlineTimerRef.current);
      if (quickRecheckTimerRef.current) clearTimeout(quickRecheckTimerRef.current);
    };
  }, [checkHealth, updateStatus]);

  // Adaptive polling interval: 30s normal, 5s while there is a problem (paused when tab is hidden)
  useEffect(() => {
    const intervalMs = status === 'online' ? NORMAL_CHECK_MS : PROBLEM_CHECK_MS;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkHealth(false);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [status, checkHealth]);

  return (
    <>
      {/* Back Online Pill */}
      {showBackOnline && status === 'online' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-[10000] flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/95 text-emerald-800 dark:text-emerald-200 shadow-xl text-xs sm:text-sm font-semibold animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Back online</span>
        </div>
      )}

      {/* Slow Connection Dismissible Banner */}
      {status === 'slow' && !slowDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[10000] w-[calc(100vw-24px)] max-w-md flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-[#1E1605]/95 text-amber-900 dark:text-amber-200 shadow-lg text-xs sm:text-sm"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Gauge className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-medium truncate">
              Slow connection detected. Responses may take a moment.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSlowDismissed(true)}
            aria-label="Dismiss slow connection notice"
            className="p-1 rounded-lg hover:bg-amber-200/60 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Offline / Server Unavailable Popup Card (One at a time, never reloads page) */}
      {(status === 'offline' || status === 'server_down') && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="conn-alert-title"
          aria-describedby="conn-alert-desc"
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-[#021024]/75 backdrop-blur-sm select-none"
        >
          <div className="w-[calc(100vw-2rem)] sm:w-full max-w-sm sm:max-w-md lg:max-w-lg 2xl:max-w-xl rounded-2xl sm:rounded-3xl border border-[#C1E8FF] dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] text-[#021024] dark:text-white shadow-2xl p-5 sm:p-6 lg:p-7 2xl:p-8 space-y-4 sm:space-y-5">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <div
                className={`w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 border ${
                  status === 'offline'
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
                }`}
              >
                {status === 'offline' ? (
                  <WifiOff className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
                ) : (
                  <ServerCrash className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h2 id="conn-alert-title" className="text-base sm:text-lg lg:text-xl font-extrabold tracking-tight">
                  {status === 'offline' ? 'No internet connection' : 'Server is unavailable'}
                </h2>
                <p id="conn-alert-desc" className="text-xs sm:text-sm lg:text-base text-[#1E4D7B] dark:text-[#7DA0CA] mt-1 sm:mt-1.5 leading-relaxed">
                  {status === 'offline'
                    ? 'Check your Wi-Fi or mobile data.'
                    : "We can't reach our server. Please try again shortly."}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={checking}
                onClick={() => checkHealth(true)}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-[#052659] hover:bg-[#031C44] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs sm:text-sm lg:text-base font-bold shadow-md disabled:opacity-60 cursor-pointer transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                <span>{checking ? 'Checking...' : 'Retry'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
