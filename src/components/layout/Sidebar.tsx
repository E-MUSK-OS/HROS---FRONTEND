'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Logo } from '../ui/Logo';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  FileText,
  Calendar,
  CalendarClock,
  Users,
  UserPlus,
  MessageSquare,
  Megaphone,
  Bell,
  BarChart3,
  ShieldAlert,
  UserCheck,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  KeyRound,
  Building,
  Briefcase,
  Lock,
  X,
  ClipboardList,
  MessagesSquare,
  Wallet,
  Settings,
} from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { api } from '@/lib/api';
import { useSearchParams } from 'next/navigation';

export interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps = {}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');
  const { user, isAdmin, isSuperAdmin, isSupervisor, hasPermission, refreshUser, logout } = useAuth();
  const { socket } = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredTooltip, setHoveredTooltip] = useState<{ label: string; top: number; left: number } | null>(null);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [unreadAnnouncementCount, setUnreadAnnouncementCount] = useState<number>(0);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [unreadTaskCount, setUnreadTaskCount] = useState<number>(0);
  const [unreadTaskBoardCount, setUnreadTaskBoardCount] = useState<number>(0);
  const [unreadReportCount, setUnreadReportCount] = useState<number>(0);
  const [unreadLeaveCount, setUnreadLeaveCount] = useState<number>(0);
  const [unreadCalendarCount, setUnreadCalendarCount] = useState<number>(0);
  const [unreadTeamCount, setUnreadTeamCount] = useState<number>(0);
  const lastClearedPathRef = React.useRef<string>('');

  const fetchBadges = (force = false) => {
    api.notifications
      .badges(force)
      .then((res) => {
        setUnreadNotifCount(res.unreadNotifications ?? 0);
        setUnreadAnnouncementCount(res.unreadAnnouncements ?? 0);
        setUnreadChatCount(res.unreadChats ?? 0);
        setUnreadTaskCount(res.unreadTasks ?? 0);
        setUnreadTaskBoardCount(res.unreadTaskBoard ?? 0);
        setUnreadReportCount(res.unreadReports ?? 0);
        setUnreadLeaveCount(res.unreadLeaves ?? 0);
        setUnreadCalendarCount(res.unreadCalendar ?? 0);
        setUnreadTeamCount(res.unreadTeam ?? 0);
        if (isSuperAdmin) {
          setPendingApprovalsCount(res.pendingApprovals ?? 0);
        }
      })
      .catch(() => { });
  };

  const fetchUnreadChat = () => fetchBadges(true);
  const fetchUnreadNotifs = () => fetchBadges(true);
  const fetchUnreadAnnouncements = () => fetchBadges(true);
  const fetchPendingApprovals = () => {
    if (isSuperAdmin) fetchBadges(true);
  };

  useEffect(() => {
    setUnreadNotifCount(0);
    setUnreadAnnouncementCount(0);
    setUnreadChatCount(0);
    setUnreadTaskCount(0);
    setUnreadReportCount(0);
    setUnreadLeaveCount(0);
    setUnreadCalendarCount(0);
    setUnreadTeamCount(0);
    setPendingApprovalsCount(0);
    if (user?.id) {
      fetchBadges(true);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchBadges();
  }, [isSuperAdmin, currentTab, pathname]);

  // Auto-mark category notifications as read when the user opens that feature route
  useEffect(() => {
    if (!pathname) return;
    if (lastClearedPathRef.current === pathname) return;

    let categoryToClear: string | null = null;
    if (pathname.startsWith('/task-board/')) {
      lastClearedPathRef.current = pathname;
      fetchBadges(true);
    } else if (pathname === '/reports' || pathname.startsWith('/reports/')) {
      if (unreadReportCount > 0) {
        categoryToClear = 'reports';
        setUnreadReportCount(0);
      }
    } else if (pathname === '/leaves' || pathname.startsWith('/leaves/')) {
      if (unreadLeaveCount > 0) {
        categoryToClear = 'leaves';
        setUnreadLeaveCount(0);
      }
    } else if (pathname === '/announcements' || pathname.startsWith('/announcements/')) {
      if (unreadAnnouncementCount > 0) {
        categoryToClear = 'announcements';
        setUnreadAnnouncementCount(0);
      }
    } else if (pathname === '/team' || pathname.startsWith('/team/')) {
      if (unreadTeamCount > 0) {
        categoryToClear = 'team';
        setUnreadTeamCount(0);
      }
    } else if (pathname === '/notifications' || pathname.startsWith('/notifications/')) {
      if (unreadNotifCount > 0) {
        categoryToClear = 'all';
        setUnreadNotifCount(0);
        setUnreadTaskCount(0);
        setUnreadTaskBoardCount(0);
        setUnreadReportCount(0);
        setUnreadLeaveCount(0);
        setUnreadCalendarCount(0);
        setUnreadTeamCount(0);
      }
    } else {
      lastClearedPathRef.current = '';
    }

    if (categoryToClear) {
      lastClearedPathRef.current = pathname;
      api.notifications
        .markAllRead(categoryToClear)
        .then(() => fetchBadges(true))
        .catch(() => {});
    }
  }, [
    pathname,
    unreadTaskCount,
    unreadTaskBoardCount,
    unreadReportCount,
    unreadLeaveCount,
    unreadCalendarCount,
    unreadAnnouncementCount,
    unreadTeamCount,
    unreadNotifCount,
  ]);

  // Real-time live update for sidebar badges
  useEffect(() => {
    if (!socket) return;

    const handleUpdate = () => {
      fetchPendingApprovals();
    };

    const handleAnnouncementsUpdate = () => {
      fetchUnreadAnnouncements();
      fetchUnreadNotifs();
    };

    const handleNotifUpdate = (data: any) => {
      if (typeof data?.unreadCount === 'number') {
        setUnreadNotifCount(data.unreadCount);
      } else {
        setUnreadNotifCount((prev) => prev + 1);
      }
      fetchBadges(true);
    };

    const handleUnreadCount = ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadNotifCount(count);
      fetchBadges(true);
    };

    const handleChatUpdate = (data?: any) => {
      if (data?.senderId && data.senderId !== user?.id && pathname !== '/chat') {
        setUnreadChatCount((prev) => prev + 1);
      }
      fetchUnreadChat();
    };

    const handleSocketConnect = () => {
      fetchBadges(true);
    };

    const handlePermissionsUpdated = () => {
      refreshUser().catch(() => {});
    };

    const handleCalendarRefresh = () => {
      fetchBadges(true);
    };

    if (isSuperAdmin) {
      socket.on('admin_approval_requested', handleUpdate);
      socket.on('signup_request:resolved', handleUpdate);
    }
    socket.on('connect', handleSocketConnect);
    socket.on('notification', handleNotifUpdate);
    socket.on('unread_count', handleUnreadCount);
    socket.on('new_announcement', handleAnnouncementsUpdate);
    socket.on('chat_notification', handleChatUpdate);
    socket.on('new_message', handleChatUpdate);
    socket.on('chat_read', fetchUnreadChat);
    socket.on('permissions_updated', handlePermissionsUpdated);
    socket.on('calendar:event_created', handleCalendarRefresh);
    socket.on('calendar:event_updated', handleCalendarRefresh);
    socket.on('calendar:event_deleted', handleCalendarRefresh);
    socket.on('calendar:reminder_due', handleCalendarRefresh);
    socket.on('task_board_updated', handleCalendarRefresh);
    socket.on('task:created', handleCalendarRefresh);
    socket.on('task:updated', handleCalendarRefresh);
    socket.on('task:deleted', handleCalendarRefresh);

    const handleLocalChatRead = () => {
      fetchBadges(true);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('hros_chat_read', handleLocalChatRead);
      window.addEventListener('hros_calendar_updated', handleCalendarRefresh);
    }

    const calendarExpiryTimer = setInterval(() => {
      fetchBadges(true);
    }, 60000);

    return () => {
      clearInterval(calendarExpiryTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('hros_chat_read', handleLocalChatRead);
        window.removeEventListener('hros_calendar_updated', handleCalendarRefresh);
      }
      if (isSuperAdmin) {
        socket.off('admin_approval_requested', handleUpdate);
        socket.off('signup_request:resolved', handleUpdate);
      }
      socket.off('connect', handleSocketConnect);
      socket.off('notification', handleNotifUpdate);
      socket.off('unread_count', handleUnreadCount);
      socket.off('new_announcement', handleAnnouncementsUpdate);
      socket.off('task_board_updated', handleCalendarRefresh);
      socket.off('task:created', handleCalendarRefresh);
      socket.off('task:updated', handleCalendarRefresh);
      socket.off('task:deleted', handleCalendarRefresh);
      socket.off('chat_notification', handleChatUpdate);
      socket.off('new_message', handleChatUpdate);
      socket.off('chat_read', fetchUnreadChat);
      socket.off('permissions_updated', handlePermissionsUpdated);
      socket.off('calendar:event_created', handleCalendarRefresh);
      socket.off('calendar:event_updated', handleCalendarRefresh);
      socket.off('calendar:event_deleted', handleCalendarRefresh);
      socket.off('calendar:reminder_due', handleCalendarRefresh);
    };
  }, [socket, isSuperAdmin]);

  const masterNavigation = [
    { name: 'Company Admins & Teams', href: '/master-admin?tab=admins', icon: Building, tab: 'admins' },
    { name: 'All Platform Users', href: '/master-admin?tab=users', icon: Users, tab: 'users' },
    { name: 'Sign-up Approvals', href: '/master-admin?tab=approvals', icon: KeyRound, tab: 'approvals' },
    { name: 'Broadcast Announcements', href: '/master-admin?tab=broadcast', icon: Megaphone, tab: 'broadcast' },
    { name: 'Notifications', href: '/notifications', icon: Bell },
    { name: 'Create Master Admin', href: '/master-admin?tab=transfer', icon: Crown, tab: 'transfer' },
    { name: 'Profile Settings', href: '/profile', icon: User },
  ];


  const mainNavigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Projects', href: '/projects', icon: FolderKanban },
    { name: 'Tasks', href: '/tasks', icon: CheckSquare },
    { name: 'Task Board', href: '/task-board', icon: ClipboardList },
    { name: 'Reports', href: '/reports', icon: FileText },
    { name: 'Leaves & Permission', href: '/leaves', icon: CalendarClock },
    { name: 'Salary', href: '/salary', icon: Wallet },
    { name: 'Calendar', href: '/calendar', icon: Calendar },
    { name: 'Chat', href: '/chat', icon: MessageSquare },
    { name: 'Announcements', href: '/announcements', icon: Megaphone },
    { name: 'Notifications', href: '/notifications', icon: Bell },
    ...(!isAdmin && hasPermission('manage_team') ? [{ name: 'Team Members', href: '/team', icon: Users }] : []),
    ...(!isAdmin && hasPermission('manage_departments') ? [{ name: 'Departments', href: '/departments', icon: Building }] : []),
    ...(!isAdmin && (isSupervisor || hasPermission('manage_invitations')) ? [{ name: 'Invitations', href: '/invitations', icon: UserPlus }] : []),
    ...(!isAdmin && hasPermission('view_analytics') ? [{ name: 'Analytics', href: '/analytics', icon: BarChart3 }] : []),
    ...(!isAdmin && hasPermission('view_user_chats') ? [{ name: 'User Chats', href: '/user-chats', icon: MessagesSquare }] : []),
    { name: 'Profile', href: '/profile', icon: User },
  ];

  const getBadgeCountForHref = (href: string): number => {
    if (href === '/tasks') return unreadTaskCount;
    if (href === '/task-board') return unreadTaskBoardCount;
    if (href === '/reports') return unreadReportCount;
    if (href === '/leaves') return unreadLeaveCount;
    if (href === '/calendar') return unreadCalendarCount;
    if (href === '/chat') return unreadChatCount;
    if (href === '/announcements') return unreadAnnouncementCount;
    if (href === '/notifications') return unreadNotifCount;
    if (href === '/team') return unreadTeamCount;
    if (href === '/master-admin?tab=approvals') return pendingApprovalsCount;
    return 0;
  };

  const renderBadge = (count: number) => {
    if (!count || count <= 0) return null;
    if (collapsed) {
      return (
        <span
          aria-label={`${count} unread`}
          className="sidebar-notif-dot absolute top-1.5 right-2.5 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white dark:ring-slate-900 shadow-xs"
        />
      );
    }
    return (
      <span className="sidebar-notif-badge ml-auto px-1.5 py-0.5 min-w-[20px] text-center rounded-full text-[10px] font-bold bg-rose-600 text-white shadow-xs shrink-0">
        {count > 99 ? '99+' : count}
      </span>
    );
  };

  const adminNavigation = [
    { name: 'Team Members', href: '/team', icon: Users },
    { name: 'Departments', href: '/departments', icon: Building },
    { name: 'Invitations', href: '/invitations', icon: UserPlus },
    { name: 'Analytics', href: '/analytics', icon: BarChart3 },
    { name: 'User Chats', href: '/user-chats', icon: MessagesSquare },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  };

  const handleNavMouseEnter = (e: React.MouseEvent<HTMLElement>, label: string) => {
    if (!collapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  };

  const handleNavMouseLeave = () => {
    setHoveredTooltip(null);
  };

  const renderCollapsedTooltip = (_label: string) => null;

  return (
    <aside
      className={`relative flex flex-col hros-glass-nav border-r h-full min-h-0 transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] z-30 ${collapsed ? 'w-20' : 'w-full lg:w-64'
        }`}
    >
      {/* Brand Header */}
      <div className="h-16 shrink-0 flex items-center justify-between px-3.5 border-b border-[#C1E8FF]/50 dark:border-white/10 relative">
        <div className={`flex-1 min-w-0 flex items-center ${collapsed ? 'justify-center' : 'pr-2'}`}>
          <Logo size="md" href={isSuperAdmin ? '/master-admin' : '/dashboard'} iconOnly={collapsed} onClick={() => onClose?.()} />
        </div>
        {onClose ? (
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-xl border border-slate-700/60 bg-slate-800/40 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition shadow-sm shrink-0"
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => {
              setHoveredTooltip(null);
              setCollapsed((prev) => !prev);
            }}
            className="hidden lg:flex items-center justify-center absolute -right-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-800 hover:bg-[#052659] dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 hover:border-[#052659] dark:hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-white dark:hover:text-white p-1.5 rounded-xl shadow-md active:scale-95 transition-colors duration-300 z-50 cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <ChevronLeft
              className={`w-3.5 h-3.5 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                collapsed ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>
        )}
      </div>

      {/* Nav List */}
      <div
        className={`flex-1 min-h-0 px-3 py-4 space-y-6 overflow-y-auto overflow-x-hidden ${
          collapsed ? '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden' : ''
        }`}
      >
        {isSuperAdmin ? (
          <div>
            {!collapsed && (
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                Master Admin Control
              </p>
            )}
            <nav className="space-y-1">
              {masterNavigation.map((item) => {
                const Icon = item.icon;
                const active = item.tab
                  ? pathname === '/master-admin' && (currentTab === item.tab || (!currentTab && item.tab === 'admins'))
                  : pathname === item.href;

                return (
                  <div key={item.name} className="relative group/nav">
                    <Link
                      href={item.href}
                      onClick={() => onClose?.()}
                      className={`sidebar-liquid-item relative flex items-center px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                          ? 'bg-[#C1E8FF] dark:bg-[#2563EB]/30 text-[#021024] dark:text-white border border-[#5483B3]/70 dark:border-[#7DA0CA]/50 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                          : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                        } ${collapsed ? 'justify-center gap-0' : 'gap-3'}`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                        />
                      )}
                      <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                      {!collapsed && <span className="truncate">{item.name}</span>}
                      {renderBadge(getBadgeCountForHref(item.href))}
                    </Link>
                    {renderCollapsedTooltip(item.name)}
                  </div>
                );
              })}
            </nav>
          </div>
        ) : (
          <>
            <div>
              {!collapsed && (
                <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Workspace
                </p>
              )}
              <nav className="space-y-1">
                {mainNavigation.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <div key={item.name} className="relative group/nav">
                      <Link
                        href={item.href}
                        onClick={() => onClose?.()}
                        onMouseEnter={(e) => handleNavMouseEnter(e, item.name)}
                        onMouseLeave={handleNavMouseLeave}
                        className={`sidebar-liquid-item relative flex items-center px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                            ? 'bg-[#C1E8FF] dark:bg-[#2563EB]/30 text-[#021024] dark:text-white border border-[#5483B3]/70 dark:border-[#7DA0CA]/50 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                            : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                          } ${collapsed ? 'justify-center gap-0' : 'gap-3'}`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                          />
                        )}
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                        <span
                          className={`truncate transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden whitespace-nowrap ${
                            collapsed ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100'
                          }`}
                        >
                          {item.name}
                        </span>
                        {renderBadge(getBadgeCountForHref(item.href))}
                      </Link>
                      {renderCollapsedTooltip(item.name)}
                    </div>
                  );
                })}
              </nav>
            </div>

            {isAdmin && (
              <div>
                {!collapsed && (
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-brand-300 mb-2">
                    Administration
                  </p>
                )}
                <nav className="space-y-1">
                  {adminNavigation.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <div key={item.name} className="relative group/nav">
                        <Link
                          href={item.href}
                          onClick={() => onClose?.()}
                          onMouseEnter={(e) => handleNavMouseEnter(e, item.name)}
                          onMouseLeave={handleNavMouseLeave}
                          className={`sidebar-liquid-item relative flex items-center px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                              ? 'bg-[#C1E8FF] dark:bg-[#2563EB]/30 text-[#021024] dark:text-white border border-[#5483B3]/70 dark:border-[#7DA0CA]/50 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                              : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                            } ${collapsed ? 'justify-center gap-0' : 'gap-3'}`}
                        >
                          {active && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                            />
                          )}
                          <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                          <span
                            className={`truncate transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden whitespace-nowrap ${
                              collapsed ? 'max-w-0 opacity-0' : 'max-w-[160px] opacity-100'
                            }`}
                          >
                            {item.name}
                          </span>
                          {renderBadge(getBadgeCountForHref(item.href))}
                        </Link>
                        {renderCollapsedTooltip(item.name)}
                      </div>
                    );
                  })}
                </nav>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer Credit */}
      <div className="mt-auto shrink-0 p-3 border-t border-[#C1E8FF]/50 dark:border-white/10">
        <div className="rounded-xl px-3 py-2 text-center bg-[#F0F8FF] dark:bg-white/[0.04] border border-[#C1E8FF]/70 dark:border-white/10">
          {collapsed ? (
            <span className="text-[11px] font-extrabold tracking-wider !text-[#052659] dark:!text-[#C1E8FF]">
              NT
            </span>
          ) : (
            <p className="text-[11px] font-medium !text-[#1E4D7B] dark:!text-[#7DA0CA] truncate">
              Developed by{' '}
              <span className="font-bold !text-[#052659] dark:!text-white">
                Netu Techno
              </span>
            </p>
          )}
        </div>
      </div>
      {/* Floating Collapsed Tooltip (Portal to escape overflow clipping) */}
      {collapsed && hoveredTooltip && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="tooltip"
              style={{
                top: `${hoveredTooltip.top}px`,
                left: `${hoveredTooltip.left}px`,
              }}
              className="pointer-events-none fixed -translate-y-1/2 z-[9999] hidden lg:block px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap !bg-[#021024] !text-white dark:!bg-[#C1E8FF] dark:!text-[#021024] border border-[#5483B3]/40 dark:border-white/50 shadow-xl"
            >
              {hoveredTooltip.label}
            </div>,
            document.body
          )
        : null}
    </aside>
  );
}
