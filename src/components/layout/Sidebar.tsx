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
  Wallet,
  Settings,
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
  const { user, isAdmin, isSuperAdmin, isSupervisor, hasPermission, refreshUser, logout } = useAuth();
  const { socket } = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState<number>(0);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);
  const [unreadAnnouncementCount, setUnreadAnnouncementCount] = useState<number>(0);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);

  const fetchBadges = (force = false) => {
    api.notifications
      .badges(force)
      .then((res) => {
        setUnreadNotifCount(res.unreadNotifications ?? 0);
        setUnreadAnnouncementCount(res.unreadAnnouncements ?? 0);
        setUnreadChatCount(res.unreadChats ?? 0);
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
    fetchBadges();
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

    const handlePermissionsUpdated = () => {
      refreshUser().catch(() => {});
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
    socket.on('permissions_updated', handlePermissionsUpdated);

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
      socket.off('permissions_updated', handlePermissionsUpdated);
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
    { name: 'Profile', href: '/profile', icon: User },
  ];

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

  const renderCollapsedTooltip = (label: string) =>
    collapsed ? (
      <span
        role="tooltip"
        className="pointer-events-none hidden lg:block absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap bg-[#021024] text-white dark:bg-[#C1E8FF] dark:text-[#021024] border border-[#5483B3]/40 dark:border-white/50 shadow-xl opacity-0 -translate-x-1 group-hover/nav:opacity-100 group-hover/nav:translate-x-0 transition-all duration-75"
      >
        {label}
      </span>
    ) : null;

  return (
    <aside
      className={`relative flex flex-col hros-glass-nav border-r h-full transition-all duration-300 z-30 ${collapsed ? 'w-20' : 'w-full lg:w-64'
        }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-3.5 border-b border-[#C1E8FF]/50 dark:border-white/10 relative">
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
              className="absolute -right-3.5 top-1/2 -translate-y-1/2 bg-white dark:bg-slate-800 hover:bg-[#052659] dark:hover:bg-blue-600 border border-slate-200 dark:border-slate-700 hover:border-[#052659] dark:hover:border-blue-500 text-slate-700 dark:text-slate-200 hover:text-white dark:hover:text-white p-1.5 rounded-xl shadow-md hover:scale-110 active:scale-95 transition-all z-50 hidden lg:flex items-center justify-center cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Nav List */}
      <div className={`flex-1 px-3 py-4 space-y-6 ${collapsed ? 'overflow-visible' : 'overflow-y-auto'}`}>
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
                      className={`sidebar-liquid-item relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                          ? 'bg-[#C1E8FF]/85 dark:bg-[#2563EB]/25 text-[#021024] dark:text-white border border-[#5483B3]/60 dark:border-[#7DA0CA]/45 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                          : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                        } ${collapsed ? 'justify-center' : ''}`}
                    >
                      {active && !collapsed && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                        />
                      )}
                      <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                      {!collapsed && <span className="truncate">{item.name}</span>}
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
                        className={`sidebar-liquid-item relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                            ? 'bg-[#C1E8FF]/85 dark:bg-[#2563EB]/25 text-[#021024] dark:text-white border border-[#5483B3]/60 dark:border-[#7DA0CA]/45 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                            : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                          } ${collapsed ? 'justify-center' : ''}`}
                      >
                        {active && !collapsed && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                          />
                        )}
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                        {!collapsed && <span>{item.name}</span>}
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
                          className={`sidebar-liquid-item relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] hover:-translate-y-0.5 ${active
                              ? 'bg-[#C1E8FF]/85 dark:bg-[#2563EB]/25 text-[#021024] dark:text-white border border-[#5483B3]/60 dark:border-[#7DA0CA]/45 backdrop-blur-md font-bold shadow-[0_6px_18px_-6px_rgba(37,99,235,0.35)]'
                              : 'text-[#1E4D7B] dark:text-[#7DA0CA] font-medium hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/45 dark:hover:bg-white/10 hover:border-[#7DA0CA]/35 dark:hover:border-white/15 border border-transparent'
                            } ${collapsed ? 'justify-center' : ''}`}
                        >
                          {active && !collapsed && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-[#052659] dark:bg-[#C1E8FF]"
                            />
                          )}
                          <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#052659] dark:text-[#C1E8FF]' : ''}`} />
                          {!collapsed && <span>{item.name}</span>}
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
      <div className="p-3 border-t border-[#C1E8FF]/50 dark:border-white/10">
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
    </aside>
  );
}
