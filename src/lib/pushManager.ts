// HROS Client-Side Push Notification & Audio Manager

export interface PushSupportStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isIOS: boolean;
  isStandalone: boolean;
  requiresInstall: boolean;
  deviceType: 'desktop' | 'mobile' | 'tablet';
}

/**
 * Convert URL-safe base64 string to Uint8Array for VAPID applicationServerKey
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Detect device type based on user agent and screen metrics
 */
export function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
    return 'tablet';
  }
  if (/Mobile|Android|iP(hone|od)|IEMobile|BlackBerry|Kindle|Silk-Accelerated|(hpw|web)OS|Opera M(obi|ini)/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

/**
 * Check browser and device push capabilities
 */
export function getPushSupportStatus(): PushSupportStatus {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      permission: 'unsupported',
      isIOS: false,
      isStandalone: false,
      requiresInstall: false,
      deviceType: 'desktop',
    };
  }

  const hasServiceWorker = 'serviceWorker' in navigator;
  const hasPushManager = 'PushManager' in window;
  const hasNotification = 'Notification' in window;

  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as any).standalone);
  const deviceType = detectDeviceType();

  // On iOS (16.4+), Web Push requires the user to install the app to the Home Screen first
  const requiresInstall = isIOS && !isStandalone;

  const supported = hasServiceWorker && hasPushManager && hasNotification && (!isIOS || isStandalone);
  const permission = hasNotification ? Notification.permission : 'unsupported';

  return {
    supported,
    permission,
    isIOS,
    isStandalone,
    requiresInstall,
    deviceType,
  };
}

/**
 * Register Service Worker for push handling
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });
    await navigator.serviceWorker.ready;
    return registration;
  } catch (error) {
    console.error('[HROS Push] Service Worker registration failed:', error);
    return null;
  }
}

/**
 * Subscribe current device to Web Push
 */
export async function subscribeToPush(vapidPublicKey: string): Promise<PushSubscription | null> {
  const status = getPushSupportStatus();
  if (!status.supported) {
    if (status.requiresInstall) {
      throw new Error(
        'On iPhone & iPad, Web Push notifications require adding HROS to your Home Screen. Tap Share, then "Add to Home Screen".'
      );
    }
    throw new Error('Push notifications are not supported on this browser.');
  }

  // Request browser permission
  const permissionResult = await Notification.requestPermission();
  if (permissionResult !== 'granted') {
    throw new Error('Notification permission was denied. Please allow notifications in your browser settings.');
  }

  const registration = await registerServiceWorker();
  if (!registration) {
    throw new Error('Failed to register service worker.');
  }

  try {
    const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey as unknown as BufferSource,
    });
    return subscription;
  } catch (error: any) {
    console.error('[HROS Push] Failed to subscribe to pushManager:', error);
    throw new Error(error.message || 'Failed to subscribe device to push notifications.');
  }
}

/**
 * Retrieve current active push subscription from browser, if any
 */
export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Unsubscribe current device from Web Push
 */
export async function unsubscribeFromPush(): Promise<boolean> {
  try {
    const subscription = await getCurrentPushSubscription();
    if (subscription) {
      const successful = await subscription.unsubscribe();
      return successful;
    }
    return true;
  } catch (error) {
    console.error('[HROS Push] Error unsubscribing:', error);
    return false;
  }
}

/**
 * Automatically re-associate existing browser push subscription with current user on backend
 */
export async function syncExistingPushSubscriptionToBackend(): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }
  try {
    const { api } = await import('@/lib/api');
    let sub = await getCurrentPushSubscription();
    if (!sub) {
      const { publicKey } = await api.notifications.getVapidPublicKey();
      if (publicKey) {
        sub = await subscribeToPush(publicKey);
      }
    }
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
        localStorage.setItem('hros_push_enabled', 'true');
        console.log('[HROS Push] Existing push subscription seamlessly synchronized for authenticated user.');
      }
    }
  } catch (err) {
    console.warn('[HROS Push] Background push sync skipped:', err);
  }
}

/**
 * Synthesize a harmonic, pleasant two-tone chime using Web Audio API
 * Guaranteed to work without external mp3 files or network latency
 */
export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;

  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // First tone (E5 ~ 659.25 Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Second tone (A5 ~ 880 Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.12);
    gain2.gain.setValueAtTime(0.12, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.48);

    // Close audio context after playback
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch (err) {
    // Non-critical: ignore audio playback restrictions (e.g. user hasn't interacted yet)
  }
}

/**
 * Request desktop notification permissions and initialize services
 */
export async function requestDesktopNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      playNotificationChime();
      registerServiceWorker().catch(() => {});
      await showDesktopNotification('🔔 Live Desktop Notifications Enabled', {
        body: 'You will now receive instant desktop alerts for tasks, team chat messages, and workspace announcements!',
        tag: 'hros-welcome-alert',
        url: '/notifications',
      });
      return true;
    }
    return false;
  } catch (error) {
    console.warn('[HROS Push] Error requesting notification permission:', error);
    return false;
  }
}

function resolveApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL || '';
  if (typeof window !== 'undefined') {
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!isLocalHost && (!envUrl || envUrl.includes('localhost') || envUrl.includes('127.0.0.1'))) {
      return `${window.location.protocol}//${window.location.hostname}:5002/api/v1`;
    }
  }
  return envUrl || 'http://localhost:5002/api/v1';
}

/**
 * Persist user's JWT token in IndexedDB so the background Service Worker can authenticate offline/background replies
 */
export async function syncAuthTokenToIndexedDB(token: string | null): Promise<void> {
  if (typeof window === 'undefined') return;

  const resolvedToken = token || null;

  const apiBaseUrl = resolveApiBaseUrl();

  // 1. Post to active service worker controller immediately
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    try {
      navigator.serviceWorker.controller.postMessage({
        type: 'HROS_SET_AUTH_TOKEN',
        token: resolvedToken,
        apiBaseUrl,
      });
    } catch {}
  }

  // 2. Persist in IndexedDB
  if ('indexedDB' in window) {
    try {
      const request = indexedDB.open('hros_storage', 1);
      request.onupgradeneeded = (e: any) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('auth')) {
          db.createObjectStore('auth');
        }
      };
      request.onsuccess = (e: any) => {
        try {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('auth')) return;
          const tx = db.transaction(['auth'], 'readwrite');
          const store = tx.objectStore('auth');
          if (resolvedToken) {
            store.put(resolvedToken, 'token');
          } else {
            store.delete('token');
          }
          store.put(apiBaseUrl, 'apiBaseUrl');
        } catch {}
      };
    } catch (err) {
      console.warn('[HROS Push] Could not sync token to IndexedDB:', err);
    }
  }
}

export interface DesktopNotificationOptions {
  body?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  url?: string;
  requireInteraction?: boolean;
  silent?: boolean;
  conversationId?: string;
  senderName?: string;
  senderAvatarUrl?: string;
  isChat?: boolean;
}

const recentDesktopNotificationTags = new Map<string, number>();

/**
 * Display a desktop notification using native Notification API or Service Worker
 */
export async function showDesktopNotification(
  title: string,
  options?: DesktopNotificationOptions
): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }

  // Deduplicate identical desktop notifications fired within 10 seconds (in-memory + cross-tab)
  const dedupeKey = options?.tag || `${title}::${options?.body || ''}`;
  const nowMs = Date.now();
  const prevMs = recentDesktopNotificationTags.get(dedupeKey);
  if (prevMs && nowMs - prevMs < 10000) {
    return;
  }
  try {
    const lsKey = `hros_notif_dedupe_${dedupeKey}`;
    const storedTs = Number(localStorage.getItem(lsKey) || '0');
    if (storedTs && nowMs - storedTs < 10000) {
      return;
    }
    localStorage.setItem(lsKey, String(nowMs));
  } catch {
    // ignore storage errors
  }
  recentDesktopNotificationTags.set(dedupeKey, nowMs);
  if (recentDesktopNotificationTags.size > 100) {
    recentDesktopNotificationTags.forEach((ts, k) => {
      if (nowMs - ts > 15000) recentDesktopNotificationTags.delete(k);
    });
  }

  if (Notification.permission !== 'granted') {
    if (Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') return;
      } catch {
        return;
      }
    } else {
      return;
    }
  }

  const isChat = options?.isChat || Boolean(options?.conversationId);
  const targetUrl = options?.url || (options?.conversationId ? `/chat?c=${options.conversationId}` : '/notifications');
  const tag = options?.tag || (options?.conversationId ? `chat-${options.conversationId}` : `hros-${Date.now()}`);
  const notifData = {
    url: targetUrl,
    conversationId: options?.conversationId,
    senderName: options?.senderName,
    senderAvatarUrl: options?.senderAvatarUrl,
    type: isChat ? 'CHAT_MESSAGE' : 'GENERAL',
    apiBaseUrl: resolveApiBaseUrl(),
  };

  const isHidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';

  const sendViaServiceWorker = async (): Promise<boolean> => {
    if (!('serviceWorker' in navigator)) return false;
    const swBaseOptions: NotificationOptions = {
      body: options?.body || '',
      icon: options?.senderAvatarUrl || options?.icon || '/icon-192.png',
      badge: options?.badge || '/icon.png',
      tag,
      data: notifData,
      requireInteraction: options?.requireInteraction ?? false,
      silent: options?.silent ?? false,
    };

    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (reg && reg.showNotification) {
        try {
          await reg.showNotification(title, {
            ...swBaseOptions,
            actions: isChat
              ? [
                  { action: 'reply', type: 'text', title: 'Reply', placeholder: 'Type a reply...' },
                  { action: 'open', title: 'Open Chat' },
                ]
              : [
                  { action: 'open', title: 'View Details' },
                  { action: 'close', title: 'Dismiss' },
                ],
          } as any);
        } catch {
          await reg.showNotification(title, swBaseOptions);
        }
        setTimeout(async () => {
          try {
            const shown = await reg.getNotifications({ tag });
            shown.forEach((n) => n.close());
          } catch {}
        }, 3000);
        return true;
      }
    } catch (error) {
      console.warn('[HROS Push] Could not display SW notification:', error);
    }
    return false;
  };

  const sendViaNative = (): boolean => {
    try {
      const notif = new Notification(title, {
        body: options?.body || '',
        icon: options?.senderAvatarUrl || options?.icon || '/icon-192.png',
        badge: options?.badge || '/icon.png',
        tag,
        data: notifData,
        requireInteraction: options?.requireInteraction ?? false,
        silent: options?.silent ?? false,
      });
      setTimeout(() => {
        try {
          notif.close();
        } catch {}
      }, 3000);
      if (targetUrl) {
        notif.onclick = () => {
          try {
            window.focus();
            window.location.href = targetUrl;
          } catch {}
          notif.close();
        };
      }
      return true;
    } catch {
      return false;
    }
  };

  // Prefer Service Worker showNotification (most reliable for Windows/macOS OS Action Center & click handling),
  // falling back to native Notification API if Service Worker is not ready.
  if (await sendViaServiceWorker()) return;
  sendViaNative();
}

