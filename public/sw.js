// HROS Service Worker - Production Real-Time & Web Push Notifications
/* eslint-disable no-restricted-globals */

self.addEventListener('install', (event) => {
  console.log('[HROS SW] Service Worker installed.');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[HROS SW] Service Worker activated.');
  event.waitUntil(self.clients.claim());
});

// In-memory cache for auth token and API base URL synchronized from client tabs
let cachedAuthToken = null;
let cachedApiBaseUrl = null;

self.addEventListener('message', (event) => {
  if (event.data?.type === 'HROS_SET_AUTH_TOKEN') {
    if (event.data.token) cachedAuthToken = event.data.token;
    if (event.data.apiBaseUrl) cachedApiBaseUrl = event.data.apiBaseUrl;
    console.log('[HROS SW] Updated in-memory auth token and apiBaseUrl.');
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
    let token = notifData?.token || cachedAuthToken || (await getStoredAuthToken());

    // Determine target API URL
    let apiUrl = null;
    if (notifData?.apiUrl) {
      apiUrl = notifData.apiUrl;
    } else if (notifData?.apiBaseUrl) {
      apiUrl = `${notifData.apiBaseUrl.replace(/\/+$/, '')}/conversations/${encodeURIComponent(conversationId)}/messages`;
    } else if (cachedApiBaseUrl) {
      apiUrl = `${cachedApiBaseUrl.replace(/\/+$/, '')}/conversations/${encodeURIComponent(conversationId)}/messages`;
    } else {
      const storedApiBase = await getStoredApiBaseUrl();
      if (storedApiBase) {
        apiUrl = `${storedApiBase.replace(/\/+$/, '')}/conversations/${encodeURIComponent(conversationId)}/messages`;
      } else {
        apiUrl = `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`;
      }
    }

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    console.log('[HROS SW] Submitting reply to:', apiUrl, '(token present:', Boolean(token), ')');

    let response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify({
        content: replyText,
      }),
    });

    // If initial attempt returned an error and URL was relative / on port 3000, attempt direct fallback to backend port 5002
    if (!response.ok && (apiUrl.startsWith('/') || apiUrl.includes('localhost:3000'))) {
      const directFallback = `http://localhost:5002/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`;
      console.log('[HROS SW] Retrying reply via direct backend URL:', directFallback);
      try {
        const fallbackRes = await fetch(directFallback, {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify({ content: replyText }),
        });
        if (fallbackRes.ok) {
          response = fallbackRes;
        }
      } catch (retryErr) {
        console.warn('[HROS SW] Direct backend retry error:', retryErr);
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

  const notificationOptions = {
    body: payload.body,
    icon: payload.icon,
    badge: payload.badge,
    tag: payload.tag,
    renotify: false,
    requireInteraction: false,
    vibrate: [150, 80, 150],
    data: payload.data || { url: '/notifications' },
    actions,
  };

  event.waitUntil(
    (async () => {
      try {
        // Deduplication check: When an HROS tab is open and visible in the foreground,
        // SocketContext already handles the live toast, chime, and desktop notification.
        const clientList = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const hasVisibleClient = clientList.some((c) => c.focused || c.visibilityState === 'visible');

        if (hasVisibleClient) {
          console.log('[HROS SW] Suppressed duplicate OS push notification: foreground HROS tab is visible.');
          return;
        }

        await self.registration.showNotification(payload.title, notificationOptions);
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const shown = await self.registration.getNotifications({ tag: payload.tag });
        shown.forEach((n) => n.close());
      } catch (displayErr) {
        console.error('[HROS SW] Error displaying notification in push handler:', displayErr);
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

