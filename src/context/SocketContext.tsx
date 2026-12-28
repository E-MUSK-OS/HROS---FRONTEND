'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import type { Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { getStoredAuthToken } from '@/lib/api';
import { useToast } from '../components/ui/Toast';
import { playNotificationChime, registerServiceWorker, showDesktopNotification } from '@/lib/pushManager';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  isRealtimeEnabled: boolean;
  onlineUserIds: string[];
  isUserOnline: (userId: string) => boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  isRealtimeEnabled: true,
  onlineUserIds: [],
  isUserOnline: () => false,
});

const isClientSocketDebug = (): boolean =>
  typeof process !== 'undefined' &&
  (process.env.NEXT_PUBLIC_SOCKET_DEBUG === 'true' || process.env.NODE_ENV !== 'production');

function clientSocketLog(event: string, meta: Record<string, unknown> = {}): void {
  if (!isClientSocketDebug()) return;
  console.info(`[${new Date().toISOString()}] [Socket.IO] ${event}`, meta);
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const socketRef = useRef<Socket | null>(null);
  const connectedUserIdRef = useRef<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isRealtimeEnabled, setIsRealtimeEnabled] = useState(true);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const { info } = useToast();

  // Disconnect on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      connectedUserIdRef.current = null;
      setSocket(null);
      setIsConnected(false);
      setOnlineUserIds([]);
      return;
    }

    // Skip connecting Socket.IO on public marketing/auth pages so they load instantly
    const publicPaths = ['/', '/login', '/signup', '/features', '/workspaces', '/why-hros', '/security', '/faq'];
    const currentPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    if (publicPaths.includes(currentPath)) {
      return;
    }

    // If user switched accounts without logging out first, disconnect old socket
    if (socketRef.current && connectedUserIdRef.current && connectedUserIdRef.current !== user.id) {
      socketRef.current.disconnect();
      socketRef.current = null;
      connectedUserIdRef.current = null;
    }

    // Already initialized for this authenticated session; keep live connection across route changes
    if (socketRef.current) {
      if (!socketRef.current.connected) {
        const latestToken = getStoredAuthToken();
        if (latestToken) {
          socketRef.current.auth = { token: latestToken };
        }
        socketRef.current.connect();
      }
      return;
    }

    const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || '';
    const deducedWsUrl = rawApiUrl ? rawApiUrl.replace(/\/api\/v1\/?$/, '') : '';

    let wsUrl = process.env.NEXT_PUBLIC_WS_URL || deducedWsUrl;

    if (typeof window !== 'undefined') {
      const isProduction =
        !window.location.hostname.includes('localhost') &&
        !window.location.hostname.includes('127.0.0.1');

      if (isProduction) {
        // If wsUrl points to localhost in production (e.g. bundled from .env), use deducedWsUrl
        if (!wsUrl || wsUrl.includes('localhost') || wsUrl.includes('127.0.0.1')) {
          wsUrl = deducedWsUrl;
        }

        // Enforce HTTPS/WSS when site is served over HTTPS to prevent Mixed Content blocking
        if (window.location.protocol === 'https:' && wsUrl.startsWith('http://')) {
          wsUrl = wsUrl.replace(/^http:\/\//i, 'https://');
        }
      } else {
        if (!wsUrl) {
          wsUrl = `${window.location.protocol}//${window.location.hostname}:5002`;
        }
      }
    }

    // Vercel Serverless does not support persistent Socket.IO WebSockets; skip polling storm when no dedicated WS URL is set
    const isVercelFrontend = typeof window !== 'undefined' && window.location.hostname.includes('.vercel.app');
    const isVercelServerlessBackend =
      !process.env.NEXT_PUBLIC_WS_URL &&
      (wsUrl.includes('.vercel.app') || (!wsUrl && isVercelFrontend));
    if (isVercelServerlessBackend) {
      setIsRealtimeEnabled(false);
      setIsConnected(false);
      return;
    }

    setIsRealtimeEnabled(true);
    let cancelled = false;

    // Ensure "Syncing..." never lingers longer than 3s if the WebSocket server is slow or offline
    const syncFallbackTimer = setTimeout(() => {
      if (!cancelled) {
        setIsRealtimeEnabled(false);
      }
    }, 3000);

    registerServiceWorker().catch(() => {});

    let handleVisibilityOrOnline: (() => void) | null = null;
    let handleTokenUpdated: ((e: Event) => void) | null = null;

    (async () => {
      const { io } = await import('socket.io-client');
      if (cancelled) return;

      const authToken = getStoredAuthToken();
      clientSocketLog('initializing', {
        wsUrl,
        userId: user.id,
        role: user.role,
        hasToken: Boolean(authToken),
      });
      const newSocket = io(wsUrl, {
        withCredentials: true,
        auth: authToken ? { token: authToken } : undefined,
        transports: ['polling', 'websocket'],
        upgrade: true,
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        timeout: 12000,
      });

      socketRef.current = newSocket;
      connectedUserIdRef.current = user.id;

      handleVisibilityOrOnline = () => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        const latestToken = getStoredAuthToken();
        if (latestToken) {
          newSocket.auth = { token: latestToken };
        }
        if (!newSocket.connected) {
          newSocket.connect();
        } else {
          newSocket.emit('get_online_users');
        }
      };

      handleTokenUpdated = (e: Event) => {
        const nextToken = (e as CustomEvent)?.detail?.token || getStoredAuthToken();
        if (nextToken) {
          newSocket.auth = { token: nextToken };
          if (!newSocket.connected) {
            console.log('[Socket.IO] Auth token updated; reconnecting socket...');
            newSocket.connect();
          }
        }
      };

      if (typeof window !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityOrOnline);
        window.addEventListener('online', handleVisibilityOrOnline);
        window.addEventListener('hros_auth_token_updated', handleTokenUpdated);
      }

      newSocket.on('connect', () => {
        clearTimeout(syncFallbackTimer);
        setIsRealtimeEnabled(true);
        setIsConnected(true);
        newSocket.emit('get_online_users');
        clientSocketLog('connected', {
          wsUrl,
          socketId: newSocket.id,
          userId: user.id,
          role: user.role,
          roomId: `user:${user.id}`,
          transport: newSocket.io.engine?.transport?.name || 'unknown',
        });
        newSocket.io.engine?.on('upgrade', (transport: any) => {
          clientSocketLog('transport_upgraded', {
            socketId: newSocket.id,
            transport: transport?.name || 'unknown',
          });
        });
        newSocket.io.engine?.on('close', (reason: string, details: any) => {
          console.warn(
            `[${new Date().toISOString()}] [Socket.IO] engine_closed`,
            { socketId: newSocket.id, reason, details: details || null }
          );
          if (typeof window !== 'undefined' && reason !== 'forced close') {
            window.dispatchEvent(new CustomEvent('hros_health_check_now'));
          }
        });
      });

      newSocket.onAny((eventName, ...args) => {
        const payload = (args[0] && typeof args[0] === 'object' ? args[0] : {}) as Record<string, unknown>;
        clientSocketLog(`event_in:${eventName}`, {
          socketId: newSocket.id,
          userId: user.id,
          conversationId: payload.conversationId,
          senderId: payload.senderId,
          recipientId: payload.recipientId,
          readerId: payload.readerId,
          unreadCount: payload.unreadCount,
        });
      });

      if (typeof newSocket.onAnyOutgoing === 'function') {
        newSocket.onAnyOutgoing((eventName, ...args) => {
          const first = args[0];
          const payload = (first && typeof first === 'object' ? first : {}) as Record<string, unknown>;
          clientSocketLog(`event_out:${eventName}`, {
            socketId: newSocket.id,
            userId: user.id,
            conversationId: typeof first === 'string' ? first : payload.conversationId,
          });
        });
      }

      newSocket.on('connect_error', (err) => {
        clearTimeout(syncFallbackTimer);
        console.warn(
          `[${new Date().toISOString()}] [Socket.IO] connect_error`,
          { wsUrl, userId: user.id, message: err.message }
        );
        setIsConnected(false);
        setIsRealtimeEnabled(false);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('hros_health_check_now'));
        }
      });

      newSocket.io.on('reconnect_attempt', (attempt) => {
        const latestToken = getStoredAuthToken();
        if (latestToken) {
          newSocket.auth = { token: latestToken };
        }
        clientSocketLog('reconnect_attempt', { attempt, wsUrl, userId: user.id });
      });

      newSocket.io.on('reconnect', (attempt) => {
        clientSocketLog('reconnected', { attempt, socketId: newSocket.id, userId: user.id });
        setIsRealtimeEnabled(true);
        setIsConnected(true);
        newSocket.emit('get_online_users');
      });

      newSocket.io.on('reconnect_error', (err) => {
        console.warn(
          `[${new Date().toISOString()}] [Socket.IO] reconnect_error`,
          { wsUrl, userId: user.id, message: err.message }
        );
      });

      newSocket.io.on('reconnect_failed', () => {
        console.error(
          `[${new Date().toISOString()}] [Socket.IO] reconnect_failed`,
          { wsUrl, userId: user.id }
        );
        setIsRealtimeEnabled(false);
        setIsConnected(false);
      });

      newSocket.on('error', (err) => {
        console.error(
          `[${new Date().toISOString()}] [Socket.IO] socket_error`,
          { socketId: newSocket.id, userId: user.id, error: err }
        );
      });

      newSocket.on('disconnect', (reason) => {
        clientSocketLog('disconnected', { socketId: newSocket.id, userId: user.id, reason });
        setIsConnected(false);
      });

      // Real-time online presence
      newSocket.on('online_users', (userIds: string[]) => {
        setOnlineUserIds(userIds);
      });

      newSocket.on('user_online', ({ userId }: { userId: string; fullName: string }) => {
        setOnlineUserIds((prev) => Array.from(new Set([...prev, userId])));
      });

      newSocket.on('user_offline', ({ userId }: { userId: string }) => {
        setOnlineUserIds((prev) => prev.filter((id) => id !== userId));
      });

      const markSenderOnline = (senderId?: string) => {
        if (!senderId || senderId === user.id) return;
        setOnlineUserIds((prev) => (prev.includes(senderId) ? prev : [...prev, senderId]));
      };

      newSocket.on('new_message', (msg: any) => {
        markSenderOnline(msg?.senderId);
      });

      newSocket.on('user_typing', (data: any) => {
        markSenderOnline(data?.userId);
      });

      // Helper to play chime if sound is enabled
      const triggerAudio = () => {
        try {
          const isMuted = typeof window !== 'undefined' && localStorage.getItem('hros_sound_muted') === 'true';
          if (!isMuted) {
            playNotificationChime();
          }
        } catch {
          // ignore
        }
      };

      const shouldShowForegroundDesktopNotif = () => {
        return typeof Notification !== 'undefined' && Notification.permission === 'granted';
      };

      // Real-time notification toasts, desktop pop-ups, and audio chime
      newSocket.on('notification', (notif: { id?: string; title: string; message: string; type?: string; link?: string }) => {
        // Chat messages are handled by dedicated chat_notification handler to avoid double alert
        if (notif?.type === 'CHAT_MESSAGE') return;
        info(`${notif.title}: ${notif.message}`);
        triggerAudio();

        if (shouldShowForegroundDesktopNotif()) {
          const tag = `notif-${notif.id || Date.now()}`;
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.controller?.postMessage({ type: 'HROS_NOTIF_SHOWN', tag });
          }
          // Native desktop notification (Windows / macOS / Linux Action Center)
          showDesktopNotification(notif.title, {
            body: notif.message,
            url: notif.link || '/notifications',
            tag,
          }).catch(() => {});
        }
      });

      newSocket.on('chat_notification', (data: {
        conversationId: string;
        messageId?: string;
        senderName: string;
        snippet: string;
        senderAvatarUrl?: string;
        title?: string;
        type?: string;
        isReply?: boolean;
        isForwarded?: boolean;
      }) => {
        // Check if user is currently actively viewing this chat in the foreground
        const isVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
        const activeChatId = (typeof window !== 'undefined' && (window as any).__ACTIVE_CHAT_ID) || null;
        const isViewingActiveChat =
          typeof window !== 'undefined' &&
          window.location.pathname === '/chat' &&
          (activeChatId === data.conversationId || window.location.search.includes(data.conversationId)) &&
          isVisible;

        // Reactions, direct replies, and pinned alerts notify the user even if they are in the active conversation
        const isPriorityAlert = data.isReply || data.type === 'REACTION' || data.type === 'PIN';

        // If viewing active chat in foreground and not a high-priority reaction/reply/pin, don't interrupt
        if (isViewingActiveChat && !isPriorityAlert) {
          return;
        }

        const notifTitle = data.title || `💬 ${data.senderName}`;
        info(`${notifTitle}: ${data.snippet}`);
        triggerAudio();

        if (shouldShowForegroundDesktopNotif()) {
          const tag = data.messageId
            ? `chat-${data.conversationId}-${data.messageId}`
            : `chat-${data.conversationId}-${data.senderName}-${data.snippet.slice(0, 32)}`;
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.controller?.postMessage({ type: 'HROS_NOTIF_SHOWN', tag });
          }
          showDesktopNotification(notifTitle, {
            body: data.snippet,
            url: `/chat?c=${data.conversationId}`,
            tag,
            conversationId: data.conversationId,
            senderName: data.senderName,
            senderAvatarUrl: data.senderAvatarUrl,
            isChat: true,
          }).catch(() => {});
        }
      });

      // Note: Announcement toast, chime, and desktop alert are already delivered via the 'notification' event
      // from NotificationService.notifyMany, so we avoid firing a duplicate desktop alert on 'new_announcement'.

      newSocket.on('calendar:reminder_due', (rem: { id: string; title: string; minutesText: string }) => {
        info(`⏰ Reminder: ${rem.title} (${rem.minutesText})`);
        triggerAudio();
        if (shouldShowForegroundDesktopNotif()) {
          showDesktopNotification(`⏰ Reminder: ${rem.title}`, {
            body: rem.minutesText,
            url: '/calendar',
            tag: `reminder-${rem.id}`,
          }).catch(() => {});
        }
      });

      setSocket(newSocket);
    })();

    return () => {
      cancelled = true;
      clearTimeout(syncFallbackTimer);
      if (handleVisibilityOrOnline && typeof window !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityOrOnline);
        window.removeEventListener('online', handleVisibilityOrOnline);
      }
      if (handleTokenUpdated && typeof window !== 'undefined') {
        window.removeEventListener('hros_auth_token_updated', handleTokenUpdated);
      }
    };
  }, [user, pathname]);

  const isUserOnline = useCallback(
    (userId: string) => {
      return onlineUserIds.includes(userId);
    },
    [onlineUserIds]
  );

  return (
    <SocketContext.Provider value={{ socket, isConnected, isRealtimeEnabled, onlineUserIds, isUserOnline }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
