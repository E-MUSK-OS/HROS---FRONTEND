'use client';

import React, { useState } from 'react';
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
  MessagesSquare,
} from 'lucide-react';
import { getInitials } from '@/lib/utils';
import { api } from '@/lib/api';
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

export interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps = {}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get('tab');
  const { user, isAdmin, isSuperAdmin, logout } = useAuth();
  const { socket } = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [unreadAnnouncementCount, setUnreadAnnouncementCount] = useState<number>(0);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);

  const fetchUnreadChat = () => {
    api.conversations
      .list()
      .then((res: any) => {
        if (typeof res?.totalUnread === 'number') {
          setUnreadChatCount(res.totalUnread);
        } else if (Array.isArray(res?.conversations)) {
          const total = res.conversations.reduce((sum: number, c: any) => sum + (c.unreadCount || 0), 0);
          setUnreadChatCount(total);
        }
      })
      .catch(() => {});
  };

  const fetchUnreadNotifs = () => {
    api.notifications
      .list({ unreadOnly: true })
      .then((res) => {
        if (typeof res?.unreadCount === 'number') {
          setUnreadNotifCount(res.unreadCount);
        }
      })
      .catch(() => {});
  };

  const fetchUnreadAnnouncements = () => {
    api.announcements
      .list()
      .then((res: any) => {
        if (typeof res?.unreadCount === 'number') {
          setUnreadAnnouncementCount(res.unreadCount);
        } else if (Array.isArray(res?.announcements)) {
          const unread = res.announcements.filter((a: any) => !a.isReadByMe).length;
          setUnreadAnnouncementCount(unread);
        }
      })
      .catch(() => {});
  };

  const fetchPendingApprovals = () => {
    if (isSuperAdmin) {
      api.masterAdmin
        .getPendingRequests()
        .then((res) => {
          if (res?.requests) setPendingApprovalsCount(res.requests.length);
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    fetchPendingApprovals();
    fetchUnreadNotifs();
    fetchUnreadAnnouncements();
    fetchUnreadChat();
  }, [isSuperAdmin, currentTab, pathname]);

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
    };

    const handleUnreadCount = ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadNotifCount(count);
    };

    const handleChatUpdate = () => {
      fetchUnreadChat();
    };

    if (isSuperAdmin) {
      socket.on('admin_approval_requested', handleUpdate);
      socket.on('signup_request:resolved', handleUpdate);
    }
    socket.on('notification', handleNotifUpdate);
    socket.on('unread_count', handleUnreadCount);
    socket.on('new_announcement', handleAnnouncementsUpdate);
    socket.on('chat_notification', handleChatUpdate);
    socket.on('new_message', handleChatUpdate);

    return () => {
      if (isSuperAdmin) {
        socket.off('admin_approval_requested', handleUpdate);
        socket.off('signup_request:resolved', handleUpdate);
      }
      socket.off('notification', handleNotifUpdate);
      socket.off('unread_count', handleUnreadCount);
      socket.off('new_announcement', handleAnnouncementsUpdate);
      socket.off('chat_notification', handleChatUpdate);
      socket.off('new_message', handleChatUpdate);
    };
  }, [socket, isSuperAdmin]);

  const masterNavigation = [
    { name: 'Company Admins & Teams', href: '/master-admin?tab=admins', icon: Building, tab: 'admins' },
    { name: 'All Platform Users', href: '/master-admin?tab=users', icon: Users, tab: 'users' },
    { name: 'Sign-up Approvals', href: '/master-admin?tab=approvals', icon: KeyRound, tab: 'approvals' },
    { name: 'System Watch Deck', href: '/master-admin?tab=watch', icon: Eye, tab: 'watch' },
    { name: 'Broadcast Announcements', href: '/master-admin?tab=broadcast', icon: Megaphone, tab: 'broadcast' },
    { name: 'Notifications', href: '/notifications', icon: Bell },
    { name: 'Create Master Admin', href: '/master-admin?tab=transfer', icon: Crown, tab: 'transfer' },
    { name: 'Profile Settings', href: '/profile', icon: User },
  ];


  const mainNavigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'Projects', href: '/projects', icon: FolderKanban },
    { name: 'Tasks', href: '/tasks', icon: CheckSquare },
    { name: 'Reports', href: '/reports', icon: FileText },
    { name: 'Leaves & Permission', href: '/leaves', icon: CalendarClock },
    { name: 'Calendar', href: '/calendar', icon: Calendar },
    { name: 'Chat', href: '/chat', icon: MessageSquare },
    { name: 'Announcements', href: '/announcements', icon: Megaphone },
    { name: 'Notifications', href: '/notifications', icon: Bell },
    { name: 'Profile', href: '/profile', icon: User },
  ];

  const adminNavigation = [
    { name: 'Team Members', href: '/team', icon: Users },
    { name: 'Departments', href: '/departments', icon: Building },
    { name: 'Invitations', href: '/invitations', icon: UserPlus },
    { name: 'Analytics', href: '/analytics', icon: BarChart3 },
    { name: 'User Chats', href: '/user-chats', icon: MessagesSquare },
  ];

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={`relative flex flex-col bg-slate-900 border-r border-slate-800 h-full lg:h-screen transition-all duration-300 z-30 ${
        collapsed ? 'w-20' : 'w-full lg:w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-slate-800 relative">
        {!collapsed ? (
          <>
            <div className="flex-1 min-w-0 pr-2">
              <Logo size="md" href={isSuperAdmin ? '/master-admin' : '/dashboard'} onClick={() => onClose?.()} />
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
                onClick={() => setCollapsed(true)}
                className="hidden lg:flex p-1.5 rounded-xl border border-slate-700/60 bg-slate-800/40 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition shadow-sm active:scale-95 shrink-0"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </>
        ) : (
          <>
            <div className="w-full flex items-center justify-center">
              <Logo size="md" href={isSuperAdmin ? '/master-admin' : '/dashboard'} iconOnly onClick={() => onClose?.()} />
            </div>
            <button
              onClick={() => setCollapsed(false)}
              className="absolute -right-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-800 hover:bg-[#052659] dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 hover:border-[#052659] dark:hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-white dark:hover:text-white p-1.5 rounded-full shadow-md hover:scale-110 active:scale-95 transition-all z-50 hidden lg:flex items-center justify-center cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Nav List */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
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
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => onClose?.()}
                    className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                      active
                        ? 'bg-brand-600 text-brand-text shadow-md font-semibold'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    } ${collapsed ? 'justify-center' : ''}`}
                    title={collapsed ? item.name : undefined}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                    {!collapsed && item.tab === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                        {pendingApprovalsCount}
                      </span>
                    )}
                    {collapsed && item.tab === 'approvals' && pendingApprovalsCount > 0 && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    )}
                    {!collapsed && item.href === '/notifications' && unreadNotifCount > 0 && (
                      <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500 text-white shadow-xs">
                        {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                      </span>
                    )}
                    {collapsed && item.href === '/notifications' && unreadNotifCount > 0 && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 animate-ping" />
                    )}
                  </Link>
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
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => onClose?.()}
                      className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                        active
                          ? 'bg-brand-600 text-brand-text shadow-md font-semibold'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                      } ${collapsed ? 'justify-center' : ''}`}
                      title={collapsed ? item.name : undefined}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      {!collapsed && <span>{item.name}</span>}
                      {!collapsed && item.href === '/chat' && unreadChatCount > 0 && (
                        <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-500 text-white shadow-xs animate-pulse">
                          {unreadChatCount > 99 ? '99+' : unreadChatCount}
                        </span>
                      )}
                      {collapsed && item.href === '/chat' && unreadChatCount > 0 && (
                        <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                      )}
                      {!collapsed && item.href === '/notifications' && unreadNotifCount > 0 && (
                        <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500 text-white shadow-xs">
                          {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                        </span>
                      )}
                      {collapsed && item.href === '/notifications' && unreadNotifCount > 0 && (
                        <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {isAdmin && (
              <div>
                {!collapsed && (
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-brand-300 mb-2 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-400"></span>
                    Administration
                  </p>
                )}
                <nav className="space-y-1">
                  {adminNavigation.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => onClose?.()}
                        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                          active
                            ? 'bg-brand-600 text-brand-text shadow-md font-semibold'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                        } ${collapsed ? 'justify-center' : ''}`}
                        title={collapsed ? item.name : undefined}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        {!collapsed && <span>{item.name}</span>}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            )}
          </>
        )}
      </div>

      {/* User Profile Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-900">
        <div
          className={`flex items-center gap-3 p-2 rounded-xl transition ${
            collapsed ? 'justify-center' : 'bg-slate-900/60 border border-slate-800/60'
          }`}
        >
          <Link href="/profile" onClick={() => onClose?.()} className="shrink-0" title="Profile Settings">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="w-9 h-9 rounded-xl object-cover border border-slate-700"
              />
            ) : (
              <div
                className="sidebar-avatar-box top-nav-avatar-box avatar-badge w-9 h-9 rounded-xl bg-[#052659] dark:bg-blue-600 border border-blue-400/30 flex items-center justify-center text-xs font-black shadow-xs tracking-wider shrink-0 !text-white text-white p-0.5"
                style={{ color: '#FFFFFF' }}
              >
                <svg className="w-full h-full select-none pointer-events-none" viewBox="0 0 36 36">
                  <text
                    x="50%"
                    y="53%"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#FFFFFF"
                    fontWeight="900"
                    fontSize="13px"
                    fontFamily="inherit"
                  >
                    {getInitials(user?.fullName || 'HR')}
                  </text>
                </svg>
              </div>
            )}
          </Link>

          {!collapsed && (
            <div className="flex-1 min-w-0">
              <Link href="/profile" onClick={() => onClose?.()} className="block group">
                <p className="sidebar-profile-name text-xs font-bold truncate group-hover:underline">
                  {user?.fullName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                      isSuperAdmin
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-500/40'
                        : isAdmin
                        ? 'bg-brand-600/15 text-brand-300 border border-brand-500/30'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {isSuperAdmin ? 'Main Admin' : user?.role}
                  </span>
                  <span className="sidebar-profile-role text-[10px] truncate">
                    {user?.department || user?.jobTitle}
                  </span>
                </div>
              </Link>
            </div>
          )}

          {!collapsed && (
            <div className="flex items-center shrink-0">
              <button
                onClick={() => logout()}
                title="Sign out"
                className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
