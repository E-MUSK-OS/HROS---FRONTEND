'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useRouter } from 'next/navigation';
import { formatDateTime } from '@/lib/utils';
import {
  Bell,
  CheckCheck,
  Check,
  Trash2,
  ExternalLink,
  Sliders,
  Search,
  Filter,
  CheckSquare,
  FileText,
  Megaphone,
  MessageSquare,
  ShieldAlert,
  Clock,
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Laptop,
  Send,
  RefreshCw,
  CalendarClock,
  CheckCircle2,
  XCircle,
  UserPlus,
} from 'lucide-react';
import { NotificationSettingsModal } from '@/components/notifications/NotificationSettingsModal';
import { getPushSupportStatus, PushSupportStatus } from '@/lib/pushManager';

export default function NotificationsPage() {
  const router = useRouter();
  const { isSuperAdmin } = useAuth();
  const { success, error: toastError, info } = useToast();
  const { socket } = useSocket();

  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushSupportStatus | null>(null);

  // Filters & Pagination State
  const [activeTab, setActiveTab] = useState<'ALL' | 'UNREAD' | 'TASKS' | 'REPORTS' | 'ANNOUNCEMENTS' | 'REGISTRATIONS' | 'SYSTEM'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });

  const fetchNotifications = useCallback(async (targetPage = page) => {
    try {
      setLoading(true);

      const params: any = {
        page: targetPage,
        limit: 15,
        search: search.trim() || undefined,
      };

      if (activeTab === 'UNREAD') {
        params.unreadOnly = true;
      } else if (activeTab === 'REGISTRATIONS') {
        params.type = 'USER_REGISTRATION';
      } else if (activeTab === 'TASKS') {
        params.type = 'TASK_ASSIGNED';
      } else if (activeTab === 'REPORTS') {
        params.type = 'REPORT_SUBMITTED';
      } else if (activeTab === 'ANNOUNCEMENTS') {
        params.type = 'ANNOUNCEMENT';
      } else if (activeTab === 'SYSTEM') {
        params.type = 'SYSTEM_ALERT';
      }

      const res = await api.notifications.list(params);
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
      setPagination(res.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
      setUnreadCount(res.unreadCount || 0);
    } catch (err: any) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [page, activeTab, search, isSuperAdmin]);

  useEffect(() => {
    fetchNotifications(1);
    setPage(1);
    setPushStatus(getPushSupportStatus());
  }, [activeTab, search]);

  useEffect(() => {
    if (page > 1) {
      fetchNotifications(page);
    }
  }, [page]);

  // Real-time listener
  useEffect(() => {
    if (!socket) return;

    const handleNotif = (notif: any) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => (typeof notif?.unreadCount === 'number' ? notif.unreadCount : c + 1));
    };

    const handleUnreadCount = ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadCount(count);
    };

    const handleMessagesSeen = ({ conversationId }: { conversationId: string }) => {
      // Automatically remove any chat message notifications for this conversation since it was seen
      setNotifications((prev) =>
        prev.filter((n) => {
          if (n.type === 'CHAT_MESSAGE') {
            if (n.link?.includes(conversationId) || (n.metadata as any)?.conversationId === conversationId) {
              return false;
            }
          }
          return true;
        })
      );
    };

    socket.on('notification', handleNotif);
    socket.on('unread_count', handleUnreadCount);
    socket.on('messages_seen', handleMessagesSeen);

    return () => {
      socket.off('notification', handleNotif);
      socket.off('unread_count', handleUnreadCount);
      socket.off('messages_seen', handleMessagesSeen);
    };
  }, [socket]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      const targetNotif = notifications.find((n) => n.id === id);
      const res = await api.notifications.markRead(id);
      if (targetNotif?.type === 'CHAT_MESSAGE') {
        // Chat notifications are automatically deleted from notifications once seen
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      } else {
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      }
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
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
      success('All notifications marked as read.');
    } catch {
      toastError('Failed to mark all as read.');
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await api.notifications.delete(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      }
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      success('Notification removed.');
    } catch {
      toastError('Failed to delete notification.');
    }
  };

  const handleClearAllRead = async () => {
    if (!confirm('Are you sure you want to clear all read notifications?')) return;
    try {
      await api.notifications.clearAll();
      setNotifications((prev) => prev.filter((n) => !n.isRead));
      fetchNotifications(1);
      success('Read notifications cleared.');
    } catch {
      toastError('Failed to clear notifications.');
    }
  };

  const handleNotificationClick = async (notif: any) => {
    if (!notif.isRead) {
      await handleMarkAsRead(notif.id);
    }
    // Announcements redirect to /announcements, Calendar Reminders redirect to /calendar
    if (notif.type === 'ANNOUNCEMENT') {
      if (notif.metadata?.announcementId) {
        api.announcements.markRead(notif.metadata.announcementId).catch(() => {});
      }
      router.push('/announcements');
    } else if (notif.type === 'CALENDAR_REMINDER') {
      router.push('/calendar');
    } else if (notif.type === 'CHAT_MESSAGE') {
      // Automatically delete chat message notification when clicked to open chat
      api.notifications.delete(notif.id).catch(() => {});
      setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      router.push(notif.link || '/chat');
    } else if (notif.type.startsWith('LEAVE_')) {
      router.push('/leaves');
    } else if (notif.type === 'USER_REGISTRATION') {
      router.push('/master-admin');
    } else if (notif.link) {
      router.push(notif.link);
    }
  };

  const getCategoryIcon = (type: string) => {
    switch (type) {
      case 'USER_REGISTRATION':
        return <UserPlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'USER_APPROVED':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'LEAVE_REQUEST':
        return <CalendarClock className="w-5 h-5 text-amber-500" />;
      case 'LEAVE_APPROVED':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'LEAVE_REJECTED':
        return <XCircle className="w-5 h-5 text-rose-500" />;
      case 'TASK_ASSIGNED':
      case 'TASK_REASSIGNED':
      case 'TASK_STATUS_CHANGED':
      case 'TASK_OVERDUE':
      case 'DEADLINE_UPCOMING':
        return <CheckSquare className="w-5 h-5 text-brand-600 dark:text-brand-400" />;
      case 'REPORT_SUBMITTED':
      case 'REPORT_APPROVED':
      case 'REPORT_REJECTED':
      case 'REPORT_CHANGES_REQUESTED':
        return <FileText className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
      case 'ANNOUNCEMENT':
        return <Megaphone className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      case 'CHAT_MESSAGE':
        return <MessageSquare className="w-5 h-5 text-sky-600 dark:text-sky-400" />;
      case 'CALENDAR_REMINDER':
        return <Clock className="w-5 h-5 text-purple-600 dark:text-purple-400" />;
      case 'SYSTEM_ALERT':
      case 'SECURITY_ALERT':
        return <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
      default:
        return <Bell className="w-5 h-5 text-slate-500" />;
    }
  };

  const unreadAnnouncementNotifs = notifications.filter(
    (n) => n.type === 'ANNOUNCEMENT' && !n.isRead
  ).length;

  return (
    <div className="w-full space-y-6">
      {/* Top Banner & Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-xs font-bold text-brand-300">
              <Bell className="w-3.5 h-3.5" />
              <span>Notification Command Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Notifications & Workspace Alerts
            </h1>
            <p className="text-xs sm:text-sm text-[#EAF4FC] dark:text-[#BFDBFE] max-w-2xl font-medium leading-relaxed">
              Real-time delivery across desktop, mobile, and background push notifications.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              onClick={() => setIsSettingsOpen(true)}
              className="text-xs font-bold flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Configure Devices & Push</span>
            </Button>
            {unreadCount > 0 && (
              <Button
                variant="primary"
                onClick={handleMarkAllRead}
                className="text-xs font-bold flex items-center gap-1.5"
              >
                <CheckCheck className="w-4 h-4" />
                <span>Mark All as Read ({unreadCount})</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <Card className="space-y-5">
        {/* Search & Tabs Toolbar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0">
            {(isSuperAdmin
              ? [
                  { id: 'ALL', label: 'All Notifications' },
                  { id: 'UNREAD', label: `Unread (${unreadCount})` },
                  { id: 'REGISTRATIONS', label: 'Registration Requests' },
                  { id: 'SYSTEM', label: 'System & Security' },
                ]
              : [
                  { id: 'ALL', label: 'All Notifications' },
                  { id: 'UNREAD', label: `Unread (${unreadCount})` },
                  { id: 'TASKS', label: 'Tasks' },
                  { id: 'REPORTS', label: 'Reports' },
                  {
                    id: 'ANNOUNCEMENTS',
                    label: unreadAnnouncementNotifs > 0 ? `Announcements (${unreadAnnouncementNotifs})` : 'Announcements',
                  },
                  { id: 'SYSTEM', label: 'System & Security' },
                ]
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  activeTab === tab.id
                    ? 'notif-tab-active border-transparent shadow-sm'
                    : 'notif-tab-inactive'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Input & Clear Read Button */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search alerts..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/50"
              />
            </div>
            <button
              onClick={handleClearAllRead}
              title="Clear all read notifications"
              className="px-3 py-1.5 text-xs font-semibold rounded-xl text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 bg-white hover:bg-rose-50 dark:bg-slate-900 dark:hover:bg-rose-950/20 transition border border-slate-200 dark:border-slate-700/80 flex items-center gap-1 shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear Read</span>
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="space-y-3">
          {loading && (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-24 bg-slate-200/30 dark:bg-slate-800/40 rounded-xl animate-pulse" />
              ))}
            </div>
          )}

          {!loading && notifications.length === 0 && (
            <div className="text-center py-20 px-4">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 flex items-center justify-center mx-auto mb-4 text-slate-400 border border-slate-200 dark:border-slate-700 shadow-xs">
                <Bell className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">No notifications found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                {search
                  ? `No notifications matched your search query "${search}".`
                  : activeTab === 'UNREAD'
                  ? 'All clear! You have zero unread notifications.'
                  : 'You have no recorded notifications in this category.'}
              </p>
            </div>
          )}

          {!loading &&
            notifications.map((n) => {
              const isAnnouncement = n.type === 'ANNOUNCEMENT';
              const isReminder = n.type === 'CALENDAR_REMINDER';
              const isChat = n.type === 'CHAT_MESSAGE';
              const isTask = n.type.startsWith('TASK_') || n.type === 'DEADLINE_UPCOMING';
              const isReport = n.type.startsWith('REPORT_');
              const isLeave = n.type.startsWith('LEAVE_');
              const isRegistration = n.type === 'USER_REGISTRATION';
              const hasGenericLink = !isAnnouncement && !isReminder && !isChat && !isTask && !isReport && !isLeave && !isRegistration && Boolean(n.link);
              const isClickable = isAnnouncement || isReminder || isChat || isLeave || isRegistration || Boolean(n.link);

              return (
                <div
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  className={`group relative p-4 sm:p-5 rounded-2xl border transition-all ${
                    isClickable
                      ? 'cursor-pointer hover:border-brand-500 hover:shadow-xs'
                      : 'cursor-default'
                  } ${
                    n.isRead
                      ? 'bg-white dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 text-slate-600 dark:text-slate-400'
                      : 'bg-brand-50/40 dark:bg-slate-850/80 border-brand-300/80 dark:border-brand-500/40 text-slate-900 dark:text-slate-100 shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Category Icon */}
                    <div className="p-3 rounded-2xl bg-white dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700/80 shadow-xs">
                      {getCategoryIcon(n.type)}
                    </div>

                    {/* Body */}
                    <div className="flex-1 min-w-0 pr-10">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                          {n.title}
                        </h4>
                        {n.priority === 'URGENT' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40">
                            Urgent
                          </span>
                        )}
                        {!n.isRead && (
                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300 border border-brand-200 dark:border-brand-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-600 dark:bg-brand-400" />
                            Unread
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {n.message}
                      </p>

                      <div className="mt-3 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDateTime(n.createdAt)}
                        </span>
                        {isAnnouncement && (
                          <span className="text-brand-600 dark:text-brand-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            View Announcement <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isReminder && (
                          <span className="text-purple-600 dark:text-purple-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            Open Calendar <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isChat && (
                          <span className="text-sky-600 dark:text-sky-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            Open Chat <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isTask && n.link && (
                          <span className="text-emerald-600 dark:text-emerald-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            View Task <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isReport && n.link && (
                          <span className="text-indigo-600 dark:text-indigo-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            View Report <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isLeave && (
                          <span className="text-amber-600 dark:text-amber-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            View Leave Request <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {isRegistration && (
                          <span className="text-indigo-600 dark:text-indigo-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            Review Registration <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {hasGenericLink && (
                          <span className="text-slate-600 dark:text-slate-400 group-hover:underline flex items-center gap-1 font-bold text-xs cursor-pointer">
                            View Details <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Action Buttons */}
                  <div className="absolute top-4 right-4 flex items-center gap-1">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkAsRead(n.id, e)}
                        title="Mark as read"
                        className="p-1.5 rounded-lg text-brand-600 dark:text-brand-400 hover:text-brand-800 dark:hover:text-brand-200 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDelete(n.id, e)}
                      title="Delete notification"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
        </div>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> (
              {pagination.total} total)
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="text-xs py-1 px-2.5 flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </Button>
              <Button
                variant="secondary"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="text-xs py-1 px-2.5 flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Settings Modal */}
      <NotificationSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}

