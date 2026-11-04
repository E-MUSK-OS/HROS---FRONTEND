'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  Bell,
  CheckCheck,
  Check,
  Trash2,
  ExternalLink,
  X,
  CheckSquare,
  FileText,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  Sliders,
  Clock,
  ArrowRight,
  Filter,
  UserPlus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { formatDateTime } from '@/lib/utils';
import { useSocket } from '@/context/SocketContext';
import { NotificationSettingsModal } from '../notifications/NotificationSettingsModal';
import {
  requestDesktopNotificationPermission,
  showDesktopNotification,
  playNotificationChime,
} from '@/lib/pushManager';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

export function NotificationDrawer({ isOpen, onClose, onUnreadChange }: NotificationDrawerProps) {
  const router = useRouter();
  const { isSuperAdmin } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ALL' | 'UNREAD' | 'TASKS' | 'REPORTS' | 'ANNOUNCEMENTS' | 'REGISTRATIONS' | 'SYSTEM'>('ALL');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [desktopPerm, setDesktopPerm] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const { socket } = useSocket();

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setDesktopPerm(Notification.permission);
    }
  }, [isOpen]);

  const handleEnableDesktop = async () => {
    const granted = await requestDesktopNotificationPermission();
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setDesktopPerm(Notification.permission);
    }
  };

  const handleTestDesktop = async () => {
    playNotificationChime();
    await showDesktopNotification('🎉 HROS Desktop Alert Test', {
      body: 'Live notifications are active! You will receive pop-ups on your desktop for tasks and messages.',
      tag: 'hros-test-drawer',
      url: '/notifications',
    });
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.notifications.list({ limit: 40 });
      let loaded = res.notifications || [];
      if (isSuperAdmin) {
        loaded = loaded.filter(
          (n: any) =>
            n.type !== 'ANNOUNCEMENT' &&
            !n.type.startsWith('LEAVE_') &&
            !n.type.startsWith('REPORT_') &&
            !n.type.startsWith('TASK_')
        );
      }
      setNotifications(loaded);
      const count = res.unreadCount || 0;
      setUnreadCount(count);
      onUnreadChange?.(count);
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!socket) return;

    const handleNotif = (notif: any) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => {
        const next = c + 1;
        onUnreadChange?.(next);
        return next;
      });
    };

    const handleUnreadCount = ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadCount(count);
      onUnreadChange?.(count);
    };

    socket.on('notification', handleNotif);
    socket.on('unread_count', handleUnreadCount);

    return () => {
      socket.off('notification', handleNotif);
      socket.off('unread_count', handleUnreadCount);
    };
  }, [socket, onUnreadChange]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const res = await api.notifications.markRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
        onUnreadChange?.(res.unreadCount);
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      onUnreadChange?.(0);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await api.notifications.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
        onUnreadChange?.(res.unreadCount);
      }
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (notif: any) => {
    if (!notif.isRead) {
      await handleMarkAsRead(notif.id);
    }
    if (notif.type === 'USER_REGISTRATION') {
      onClose();
      router.push('/master-admin');
    } else if (notif.type === 'ANNOUNCEMENT') {
      if (notif.metadata?.announcementId) {
        api.announcements.markRead(notif.metadata.announcementId).catch(() => {});
      }
      onClose();
      router.push('/announcements');
    } else if (notif.type === 'CALENDAR_REMINDER') {
      onClose();
      router.push('/calendar');
    } else if (notif.type === 'CHAT_MESSAGE' || notif.link) {
      onClose();
      router.push(notif.link || '/chat');
    }
  };

  // Filter based on active tab & user role
  const filteredNotifications = notifications.filter((n) => {
    if (isSuperAdmin) {
      if (
        n.type.startsWith('REPORT_') ||
        n.type.startsWith('TASK_') ||
        n.type.startsWith('LEAVE_') ||
        n.type === 'ANNOUNCEMENT'
      ) {
        return false;
      }
      if (activeTab === 'UNREAD') return !n.isRead;
      if (activeTab === 'REGISTRATIONS') {
        return n.type === 'USER_REGISTRATION' || n.type === 'USER_APPROVED';
      }
      if (activeTab === 'SYSTEM') {
        return n.type === 'SYSTEM_ALERT' || n.type === 'SECURITY_ALERT';
      }
      return true;
    }

    if (activeTab === 'UNREAD') return !n.isRead;
    if (activeTab === 'TASKS') {
      return (
        n.type === 'TASK_ASSIGNED' ||
        n.type === 'TASK_REASSIGNED' ||
        n.type === 'TASK_STATUS_CHANGED' ||
        n.type === 'DEADLINE_UPCOMING' ||
        n.type === 'TASK_OVERDUE'
      );
    }
    if (activeTab === 'REPORTS') {
      return (
        n.type === 'REPORT_SUBMITTED' ||
        n.type === 'REPORT_APPROVED' ||
        n.type === 'REPORT_REJECTED' ||
        n.type === 'REPORT_CHANGES_REQUESTED'
      );
    }
    if (activeTab === 'ANNOUNCEMENTS') return n.type === 'ANNOUNCEMENT';
    return true;
  });

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'USER_REGISTRATION':
        return <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
      case 'USER_APPROVED':
        return <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'TASK_ASSIGNED':
      case 'TASK_REASSIGNED':
      case 'TASK_STATUS_CHANGED':
      case 'TASK_OVERDUE':
      case 'DEADLINE_UPCOMING':
        return <CheckSquare className="w-4 h-4 text-brand-600 dark:text-brand-400" />;
      case 'REPORT_SUBMITTED':
      case 'REPORT_APPROVED':
      case 'REPORT_REJECTED':
      case 'REPORT_CHANGES_REQUESTED':
        return <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case 'ANNOUNCEMENT':
        return <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case 'CHAT_MESSAGE':
        return <MessageSquare className="w-4 h-4 text-sky-600 dark:text-sky-400" />;
      case 'CALENDAR_REMINDER':
        return <Clock className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case 'SYSTEM_ALERT':
      case 'SECURITY_ALERT':
        return <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      default:
        return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-150">
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} />
        <div className="fixed inset-y-0 right-0 max-w-md w-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  Notification Center
                  {unreadCount > 0 && (
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-extrabold shadow-sm"
                      style={{ backgroundColor: '#EF4444', color: '#FFFFFF' }}
                    >
                      {unreadCount} new
                    </span>
                  )}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Real-time alerts & workspace updates
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                title="Notification Settings"
                className="notif-btn-icon p-2 rounded-lg transition border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              >
                <Sliders className="w-4 h-4" />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  title="Mark all as read"
                  className="notif-btn-read p-2 rounded-lg border border-[#C1E8FF] dark:border-slate-700 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition flex items-center justify-center shadow-2xs"
                >
                  <CheckCheck className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="notif-btn-icon p-2 rounded-lg transition border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Desktop Notification Quick Access Bar */}
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-[#F0F8FF] dark:bg-slate-950/70 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  desktopPerm === 'granted' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              <span className="font-bold text-[#052659] dark:text-slate-200">
                {desktopPerm === 'granted'
                  ? 'Desktop Alerts Active'
                  : desktopPerm === 'denied'
                  ? 'Desktop Alerts Blocked'
                  : 'Desktop Alerts Off'}
              </span>
            </div>

            {desktopPerm === 'granted' ? (
              <button
                type="button"
                onClick={handleTestDesktop}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-brand-600 dark:text-brand-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-[11px] transition shadow-xs cursor-pointer"
              >
                Test Alert
              </button>
            ) : desktopPerm !== 'unsupported' ? (
              <button
                type="button"
                onClick={handleEnableDesktop}
                className="px-2.5 py-1 rounded-lg bg-[#052659] dark:bg-blue-600 text-white hover:bg-brand-700 dark:hover:bg-blue-500 font-bold text-[11px] transition shadow-xs cursor-pointer"
              >
                Enable Desktop Alerts
              </button>
            ) : null}
          </div>

          {/* Category Filter Pills */}
          <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-[#F0F8FF] dark:bg-slate-950/40 overflow-x-auto flex items-center gap-1.5 scrollbar-none">
            {(isSuperAdmin
              ? [
                  { id: 'ALL', label: 'All' },
                  { id: 'UNREAD', label: `Unread (${unreadCount})` },
                  { id: 'REGISTRATIONS', label: 'Registrations' },
                  { id: 'SYSTEM', label: 'System & Security' },
                ]
              : [
                  { id: 'ALL', label: 'All' },
                  { id: 'UNREAD', label: `Unread (${unreadCount})` },
                  { id: 'TASKS', label: 'Tasks' },
                  { id: 'REPORTS', label: 'Reports' },
                  {
                    id: 'ANNOUNCEMENTS',
                    label:
                      notifications.filter((n) => n.type === 'ANNOUNCEMENT' && !n.isRead).length > 0
                        ? `Announcements (${notifications.filter((n) => n.type === 'ANNOUNCEMENT' && !n.isRead).length})`
                        : 'Announcements',
                  },
                ]
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all border ${
                  activeTab === tab.id
                    ? 'notif-tab-active border-transparent shadow-sm'
                    : 'notif-tab-inactive'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 bg-slate-200/30 dark:bg-slate-800/50 rounded-xl animate-pulse" />
                ))}
              </div>
            )}

            {!loading && filteredNotifications.length === 0 && (
              <div className="text-center py-16 px-4">
                <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400 border border-slate-200 dark:border-slate-700 shadow-xs">
                  <Bell className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No notifications found</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeTab === 'UNREAD'
                    ? "You're all caught up! No unread notifications."
                    : 'There are no notifications in this category yet.'}
                </p>
              </div>
            )}

            {!loading &&
              filteredNotifications.map((n) => {
                const isAnnouncement = n.type === 'ANNOUNCEMENT';
                const isReminder = n.type === 'CALENDAR_REMINDER';
                const isRegistration = n.type === 'USER_REGISTRATION';
                const isClickable = isAnnouncement || isReminder || isRegistration || !!n.link;

                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`group relative p-3.5 rounded-xl border transition-all ${
                      isClickable
                        ? 'cursor-pointer hover:border-brand-500'
                        : 'cursor-default'
                    } ${
                      n.isRead
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 shadow-2xs'
                        : 'bg-brand-50/70 dark:bg-slate-850 border-brand-300 dark:border-brand-500/40 text-slate-900 dark:text-slate-100 shadow-sm'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Category Icon */}
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-800 shrink-0 mt-0.5 border border-slate-200 dark:border-slate-700 shadow-xs">
                        {getCategoryIcon(n.type)}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 pr-6">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-[210px]">
                            {n.title}
                          </h4>
                          {n.priority === 'URGENT' && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-extrabold uppercase bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                              Urgent
                            </span>
                          )}
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />
                          )}
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                          {n.message}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                            {formatDateTime(n.createdAt)}
                          </span>
                          {isAnnouncement && (
                            <span className="text-brand-600 dark:text-brand-400 group-hover:underline flex items-center gap-1 font-semibold text-[11px] cursor-pointer">
                              View Announcement <ExternalLink className="w-3 h-3" />
                            </span>
                          )}
                          {isReminder && (
                            <span className="text-purple-600 dark:text-purple-400 group-hover:underline flex items-center gap-1 font-semibold text-[11px] cursor-pointer">
                              Open Calendar <ExternalLink className="w-3 h-3" />
                            </span>
                          )}
                          {isRegistration && (
                            <span className="text-brand-600 dark:text-brand-400 group-hover:underline flex items-center gap-1 font-semibold text-[11px] cursor-pointer">
                              Review Request <ExternalLink className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Top-Right Quick Actions */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(n.id, e)}
                          title="Mark as read"
                          className="p-1 rounded-md text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-200 hover:bg-[#EAF4FC] dark:hover:bg-slate-700 transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDelete(n.id, e)}
                        title="Delete notification"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* Footer: View All Notifications Link */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-[#F0F8FF] dark:bg-slate-900/90 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Showing {filteredNotifications.length} of {notifications.length}
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push('/notifications');
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-slate-800 transition flex items-center gap-1"
            >
              <span>View All History</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      <NotificationSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </>
  );
}
