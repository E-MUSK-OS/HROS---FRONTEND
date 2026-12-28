// HROS Service Worker - Production Real-Time & Web Push Notifications
/* eslint-disable no-restricted-globals */

const CACHE_NAME = 'hros-shell-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  console.log('[HROS SW] Service Worker installed.');
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.add(OFFLINE_URL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  console.log('[HROS SW] Service Worker activated.');
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Minimal fetch handler for PWA installability + offline fallback (never caches API responses or auth pages)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.status === 502 || res.status === 503 || res.status === 504) {
            const cachedOffline = await caches.match(OFFLINE_URL);
            if (cachedOffline) return cachedOffline;
          }
          return res;
        })
        .catch(async () => {
          const cachedOffline = await caches.match(OFFLINE_URL);
          return cachedOffline || Response.error();
        })
    );
  }
});

// In-memory cache for auth token, API base URL, and recently shown foreground notification tags
let cachedAuthToken = null;
let cachedApiBaseUrl = null;
const recentlyShownTags = new Map(); // tag -> timestamp (60s dedup against Socket.IO foreground alerts)

self.addEventListener('message', (event) => {
  if (event.data?.type === 'HROS_SET_AUTH_TOKEN') {
    if (event.data.token) cachedAuthToken = event.data.token;
    if (event.data.apiBaseUrl) cachedApiBaseUrl = event.data.apiBaseUrl;
    console.log('[HROS SW] Updated in-memory auth token and apiBaseUrl.');
  } else if (event.data?.type === 'HROS_NOTIF_SHOWN' && event.data.tag) {
    const now = Date.now();
    recentlyShownTags.set(event.data.tag, now);
    // Prune entries older than 60 seconds
    for (const [k, ts] of recentlyShownTags.entries()) {
      if (now - ts > 60000) recentlyShownTags.delete(k);
    }
  }
});

// Helper: Read stored JWT token from IndexedDB in Service Worker scope
function getStoredAuthToken() {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('hros_storage', 1);
      request.onerror = () => resolve(null);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('auth')) {
          db.createObjectStore('auth');
        }
      };
      request.onsuccess = (e) => {
        try {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('auth')) {
            return resolve(null);
          }
          const transaction = db.transaction(['auth'], 'readonly');
          const store = transaction.objectStore('auth');
          const getReq = store.get('token');
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

// Helper: Read stored API base URL from IndexedDB in Service Worker scope
function getStoredApiBaseUrl() {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open('hros_storage', 1);
      request.onerror = () => resolve(null);
      request.onsuccess = (e) => {
        try {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('auth')) {
            return resolve(null);
          }
          const transaction = db.transaction(['auth'], 'readonly');
          const store = transaction.objectStore('auth');
          const getReq = store.get('apiBaseUrl');
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      };
    } catch {
      resolve(null);
    }
  });
}

// Helper: Submit reply directly from Service Worker in the background
async function submitReplyFromServiceWorker(conversationId, replyText, notifData) {
  try {
    const token = notifData?.token || cachedAuthToken || (await getStoredAuthToken());
    const sameOriginUrl = `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`;

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Prefer same-origin URL first so first-party HTTP-only cookies are forwarded via Next.js rewrites
    console.log('[HROS SW] Submitting reply to same-origin:', sameOriginUrl);
    let response = await fetch(sameOriginUrl, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({ content: replyText }),
    }).catch(() => ({ ok: false, status: 0 }));

    // Fallback to configured backend URL (e.g. Render or localhost:5002) if same-origin failed
    if (!response.ok) {
      const configuredBase = notifData?.apiBaseUrl || cachedApiBaseUrl || (await getStoredApiBaseUrl());
      const fallbackUrl = configuredBase
        ? `${configuredBase.replace(/\/+$/, '')}/conversations/${encodeURIComponent(conversationId)}/messages`
        : `http://localhost:5002/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`;
      if (fallbackUrl !== sameOriginUrl) {
        console.log('[HROS SW] Retrying reply via fallback backend URL:', fallbackUrl);
        try {
          const fallbackRes = await fetch(fallbackUrl, {
            method: 'POST',
            headers,
            credentials: 'include',
            body: JSON.stringify({ content: replyText }),
          });
          if (fallbackRes.ok) {
            response = fallbackRes;
          }
        } catch (retryErr) {
          console.warn('[HROS SW] Fallback backend retry error:', retryErr);
        }
      }
    }

    if (response.ok) {
      const data = await response.json();
      console.log('[HROS SW] Reply sent successfully:', data);

      // 1. Notify open browser tabs to update chat in real time
      const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clientList) {
        client.postMessage({
          type: 'HROS_CHAT_REPLY_SENT',
          conversationId,
          content: replyText,
          message: data?.data?.message,
        });
      }

      // 2. Show brief confirmation toast
      const shortSnippet = replyText.length > 36 ? replyText.slice(0, 33) + '...' : replyText;
      await self.registration.showNotification('HROS Workspace', {
        body: `✓ Reply sent: "${shortSnippet}"`,
        icon: '/icon-192.png',
        badge: '/icon.png',
        tag: `hros-reply-confirm-${Date.now()}`,
        silent: true,
      });
      return;
    }

    const errText = await response.text().catch(() => '');
    throw new Error(`API returned ${response.status}: ${errText}`);
  } catch (err) {
    console.error('[HROS SW] Failed to submit reply:', err);

    // Show error notification with one-click button to open chat
    await self.registration.showNotification('Failed to Send Reply', {
      body: 'Your reply could not be sent in the background. Click here to open HROS and send.',
      icon: '/icon-192.png',
      badge: '/icon.png',
      tag: `hros-reply-failed-${Date.now()}`,
      data: {
        url: notifData?.url || `/chat?c=${conversationId}`,
      },
    });
  }
}

// Helper: Open or focus chat window
async function openOrFocusChatWindow(targetUrl) {
  const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clientList) {
    if ('focus' in client) {
      if (client.url.includes(self.location.origin)) {
        if ('navigate' in client) {
          await client.navigate(targetUrl);
        }
        return client.focus();
      }
    }
  }
  if (self.clients.openWindow) {
    return self.clients.openWindow(targetUrl);
  }
}

// Handle incoming background Web Push notifications
self.addEventListener('push', (event) => {
  console.log('[HROS SW] Push notification received.');

  let payload = {
    title: 'HROS Notification',
    body: 'You have a new update in your HROS workspace.',
    icon: '/icon-192.png',
    badge: '/icon.png',
    tag: 'hros-notification',
    data: {
      url: '/notifications',
    },
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = {
        title: data.title || payload.title,
        body: data.body || payload.body,
        icon: data.icon || payload.icon,
        badge: data.badge || payload.badge,
        tag: data.tag || payload.tag,
        data: data.data || payload.data,
      };
    } catch (e) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const isChatMessage =
    payload.data?.type === 'CHAT_MESSAGE' ||
    Boolean(payload.data?.conversationId) ||
    (payload.tag && payload.tag.startsWith('chat-'));

  const actions = isChatMessage
    ? [
        {
          action: 'reply',
          type: 'text',
          title: 'Reply',
          placeholder: 'Type a reply...',
        },
        {
          action: 'open',
          title: 'Open Chat',
        },
      ]
    : [
        {
          action: 'open',
          title: 'View Details',
        },
        {
          action: 'close',
          title: 'Dismiss',
        },
      ];

  const notifTag = payload.tag || `hros-push-${Date.now()}`;
  const notificationOptions = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    tag: notifTag,
    renotify: true,
    requireInteraction: false,
    vibrate: [150, 80, 150],
    data: payload.data || { url: payload.url || '/notifications' },
    actions,
  };

  event.waitUntil(
    (async () => {
      try {
        // Only suppress if an HROS window is BOTH visible AND focused
        const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const hasFocusedVisibleClient = clientList.some((c) => c.focused && c.visibilityState === 'visible');
        const isTestPush = payload.data?.isTestPush || notifTag === 'hros-test-push';
        const shownAt = recentlyShownTags.get(notifTag);
        const alreadyShownViaSocket = Boolean(shownAt && Date.now() - shownAt < 60000);

        if ((hasFocusedVisibleClient || alreadyShownViaSocket) && !isTestPush) {
          console.log('[HROS SW] Suppressed duplicate OS push (already handled in foreground/socket).');
          return;
        }

        await self.registration.showNotification(payload.title, notificationOptions);
      } catch (displayErr) {
        console.error('[HROS SW] Error displaying notification in push handler:', displayErr);
      }
    })()
  );
});

// Automatically re-sync subscription if browser rotates keys in the background
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const appServerKey = event.oldSubscription?.options?.applicationServerKey;
        const newSub = await self.registration.pushManager.subscribe(
          appServerKey
            ? { userVisibleOnly: true, applicationServerKey: appServerKey }
            : { userVisibleOnly: true }
        );
        const subJson = newSub.toJSON();
        if (subJson.endpoint && subJson.keys?.p256dh && subJson.keys?.auth) {
          await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              endpoint: subJson.endpoint,
              keys: { p256dh: subJson.keys.p256dh, auth: subJson.keys.auth },
              userAgent: self.navigator?.userAgent || 'service-worker',
            }),
          });
        }
      } catch (err) {
        console.error('[HROS SW] pushsubscriptionchange re-subscribe failed:', err);
      }
    })()
  );
});

// Handle notification click: reply or focus existing window
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const notifData = event.notification.data || {};
  const conversationId = notifData.conversationId;

  // Inline Reply Action from native desktop / mobile notification
  if (event.action === 'reply') {
    const replyText = event.reply;
    if (replyText && replyText.trim() && conversationId) {
      event.waitUntil(submitReplyFromServiceWorker(conversationId, replyText.trim(), notifData));
      return;
    }

    // Fallback: If user clicked 'Reply' button but did not enter text or OS didn't supply event.reply
    const targetUrl = notifData.url || `/chat?c=${conversationId}`;
    event.waitUntil(openOrFocusChatWindow(targetUrl));
    return;
  }

  // General click or 'open' action
  const targetUrl = notifData.url || (conversationId ? `/chat?c=${conversationId}` : '/notifications');
  event.waitUntil(openOrFocusChatWindow(targetUrl));
});

// Handle push subscription change
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[HROS SW] Push subscription expired or changed.');
  event.waitUntil(
    (async () => {
      try {
        const newSubscription = await self.registration.pushManager.subscribe(event.oldSubscription.options);
        const subJson = newSubscription.toJSON ? newSubscription.toJSON() : newSubscription;
        const token = cachedAuthToken || (await getStoredAuthToken());
        const apiBase = cachedApiBaseUrl || (await getStoredApiBaseUrl()) || '/api/v1';
        const url = `${apiBase.replace(/\/+$/, '')}/notifications/push/subscribe`;
        const headers = { 'Content-Type': 'application/json' };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        await fetch(url, {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: subJson.keys,
            deviceType: 'unknown',
          }),
        });
      } catch (err) {
        console.error('[HROS SW] Failed to re-subscribe push:', err);
      }
    })()
  );
});

