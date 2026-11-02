'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';
import { playNotificationChime, registerServiceWorker, showDesktopNotification } from '@/lib/pushManager';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  onlineUserIds: string[];
  isUserOnline: (userId: string) => boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  onlineUserIds: [],
  isUserOnline: () => false,
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const { info } = useToast();

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
        setOnlineUserIds([]);
      }
      return;
    }

    const token = typeof window !== 'undefined' ? localStorage.getItem('hros_token') : null;
    const rawApiUrl = process.env.NEXT_PUBLIC_API_URL || '';
    const deducedWsUrl = rawApiUrl ? rawApiUrl.replace(/\/api\/v1\/?$/, '') : '';

    const wsUrl =
      process.env.NEXT_PUBLIC_WS_URL ||
      deducedWsUrl ||
      (typeof window !== 'undefined'
        ? `${window.location.protocol}//${window.location.hostname}:5002`
        : 'http://localhost:5002');

    const newSocket = io(wsUrl, {
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      upgrade: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 10000,
      timeout: 20000,
    });

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log(`[Socket.IO] Connected to HROS real-time service at ${wsUrl} (Socket ID: ${newSocket.id})`);
    });

    newSocket.on('connect_error', (err) => {
      console.warn('[Socket.IO] Connection error:', err.message);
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

    // Real-time notification toasts and sounds
    newSocket.on('notification', (notif: { title: string; message: string; type?: string }) => {
      // Chat messages are handled by dedicated chat_notification handler to avoid double alert
      if (notif?.type === 'CHAT_MESSAGE') return;
      info(`${notif.title}: ${notif.message}`);
      triggerAudio();
    });

    newSocket.on('chat_notification', (data: { conversationId: string; senderName: string; snippet: string }) => {
      // Check if user is currently actively viewing this chat in the foreground
      const isVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true;
      const activeChatId = (typeof window !== 'undefined' && (window as any).__ACTIVE_CHAT_ID) || null;
      const isViewingActiveChat =
        typeof window !== 'undefined' &&
        window.location.pathname === '/chat' &&
        (activeChatId === data.conversationId || window.location.search.includes(data.conversationId)) &&
        isVisible;

      // If viewing active chat in foreground, don't interrupt with toast or desktop alert
      if (isViewingActiveChat) {
        return;
      }

      info(`💬 ${data.senderName}: ${data.snippet}`);
      triggerAudio();
      showDesktopNotification(`💬 ${data.senderName}`, {
        body: data.snippet,
        url: `/chat?c=${data.conversationId}`,
        tag: `chat-${data.conversationId}`,
      }).catch(() => {});
    });

    newSocket.on('new_announcement', (ann: { title: string; authorId?: string }) => {
      // Do not play audio or show toast if published by current user
      if (ann?.authorId && user?.id && ann.authorId === user.id) return;
      info(`📢 Announcement: ${ann.title}`);
      triggerAudio();
    });

    newSocket.on('calendar:reminder_due', (rem: { id: string; title: string; minutesText: string }) => {
      info(`⏰ Reminder: ${rem.title} (${rem.minutesText})`);
      triggerAudio();
      showDesktopNotification(`⏰ Reminder: ${rem.title}`, {
        body: rem.minutesText,
        url: '/calendar',
        tag: `reminder-${rem.id}`,
      }).catch(() => {});
    });

    // Register Service Worker in the background
    registerServiceWorker().catch(() => {});

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user]);

  const isUserOnline = useCallback(
    (userId: string) => {
      return onlineUserIds.includes(userId);
    },
    [onlineUserIds]
  );

  return (
    <SocketContext.Provider value={{ socket, isConnected, onlineUserIds, isUserOnline }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
