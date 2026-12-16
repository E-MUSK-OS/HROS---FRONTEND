'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { usePathname } from 'next/navigation';
import type { Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';
import { playNotificationChime, registerServiceWorker, showDesktopNotification, syncAuthTokenToIndexedDB } from '@/lib/pushManager';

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

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const socketRef = useRef<Socket | null>(null);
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

    // Already initialized for this authenticated session; keep live connection across route changes
    if (socketRef.current) {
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

    // Ensure "Syncing..." never lingers longer than 1.5s if the WebSocket server is slow or offline
    const syncFallbackTimer = setTimeout(() => {
      if (!cancelled) {
        setIsRealtimeEnabled(false);
      }
    }, 1500);

    registerServiceWorker().catch(() => {});

    (async () => {
      const { io } = await import('socket.io-client');
      if (cancelled) return;

      const newSocket = io(wsUrl, {
        withCredentials: true,
        transports: ['websocket', 'polling'],
        upgrade: true,
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 600,
        reconnectionDelayMax: 2000,
        timeout: 4000,
      });

      socketRef.current = newSocket;

      newSocket.on('connect', () => {
        clearTimeout(syncFallbackTimer);
        setIsRealtimeEnabled(true);
        setIsConnected(true);
        console.log(`[Socket.IO] Connected to HROS real-time service at ${wsUrl} (Socket ID: ${newSocket.id})`);
      });

      newSocket.on('connect_error', (err) => {
        clearTimeout(syncFallbackTimer);
        console.warn('[Socket.IO] Connection error:', err.message);
        setIsConnected(false);
        setIsRealtimeEnabled(false);
      });

      newSocket.io.on('reconnect_failed', () => {
        setIsRealtimeEnabled(false);
        setIsConnected(false);
      });

      newSocket.on('disconnect', (reason) => {
        console.log('[Socket.IO] Disconnected:', reason);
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
        if (typeof document === 'undefined') return true;
        const isVisible = document.visibilityState === 'visible';
        const isPushActive =
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator &&
          localStorage.getItem('hros_push_enabled') === 'true';
        // When tab is hidden and Web Push is active, sw.js displays the OS notification
        return isVisible || !isPushActive;
      };

      // Real-time notification toasts, desktop pop-ups, and audio chime
      newSocket.on('notification', (notif: { id?: string; title: string; message: string; type?: string; link?: string }) => {
        // Chat messages are handled by dedicated chat_notification handler to avoid double alert
        if (notif?.type === 'CHAT_MESSAGE') return;
        info(`${notif.title}: ${notif.message}`);
        triggerAudio();

        if (shouldShowForegroundDesktopNotif()) {
          // Native desktop notification (Windows / macOS / Linux Action Center)
          showDesktopNotification(notif.title, {
            body: notif.message,
            url: notif.link || '/notifications',
            tag: `notif-${notif.id || Date.now()}`,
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
          showDesktopNotification(notifTitle, {
            body: data.snippet,
            url: `/chat?c=${data.conversationId}`,
            tag: data.messageId
              ? `chat-${data.conversationId}-${data.messageId}`
              : `chat-${data.conversationId}-${data.senderName}-${data.snippet.slice(0, 32)}`,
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
