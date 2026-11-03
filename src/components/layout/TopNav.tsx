'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Search, Menu, X, ShieldCheck, User, LogOut, ChevronDown, ChevronRight, Crown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { NotificationDrawer } from './NotificationDrawer';
import { api } from '@/lib/api';
import { useSocket } from '@/context/SocketContext';
import { getInitials } from '@/lib/utils';
import { APP_NAME, APP_TAGLINE } from '@/config/app';

import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function TopNav({ onMobileMenuToggle }: { onMobileMenuToggle?: () => void }) {
  const pathname = usePathname();
  const { user, isAdmin, isSuperAdmin, workspace, logout } = useAuth();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const { socket, isConnected } = useSocket();

  const fetchUnreadCount = async () => {
    try {
      const res = await api.notifications.list({ unreadOnly: true });
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchUnreadCount();
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNotif = (notif: any) => {
      if (typeof notif?.unreadCount === 'number') {
        setUnreadCount(notif.unreadCount);
      } else {
        setUnreadCount((c) => c + 1);
      }
    };
    const handleUnreadCount = ({ unreadCount: count }: { unreadCount: number }) => {
      setUnreadCount(count);
    };

    socket.on('notification', handleNotif);
    socket.on('unread_count', handleUnreadCount);

    return () => {
      socket.off('notification', handleNotif);
      socket.off('unread_count', handleUnreadCount);
    };
  }, [socket]);

  // Derive title from pathname
  const getPageTitle = () => {
    const clean = pathname.split('/')[1] || 'dashboard';
    switch (clean) {
      case 'master-admin':
      case 'master-portal':
        return 'Master Admin Command';
      case 'dashboard':
        return 'Workspace Dashboard';
      case 'projects':
        return 'Projects & Initiatives';
      case 'tasks':
        return 'Task Operations';
      case 'reports':
        return 'Progress Reports & Review';
      case 'team':
        return 'Team Directory';
      case 'invitations':
        return 'Employee Invitations';
      case 'chat':
        return 'Team Collaboration';
      case 'announcements':
        return 'Company Announcements';
      case 'notifications':
        return 'Notification Center';
      case 'calendar':
        return 'Calendar & Personal Schedule';
      case 'analytics':
        return 'Executive Analytics';
      case 'profile':
        return 'Account Settings';
      default:
        return 'HROS Workspace';
    }
  };

  return (
    <>
      <header className="h-16 bg-slate-900 border-b border-slate-800 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {onMobileMenuToggle && (
            <button
              onClick={onMobileMenuToggle}
              className="lg:hidden p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-slate-100 tracking-tight truncate">{getPageTitle()}</h1>
            <p className="text-[11px] text-slate-400 font-medium hidden sm:block truncate max-w-xs md:max-w-md">
              {workspace?.workspaceName || APP_NAME} &bull; {APP_TAGLINE}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Main Admin Badge */}
          {isSuperAdmin && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs text-amber-300 font-bold">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span>Main Admin</span>
            </div>
          )}

          {/* Workspace Real-Time Status Tag */}
          <div
            className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300 transition-colors"
            title={
              isConnected
                ? 'Socket.IO real-time sync is connected and active'
                : 'Connecting to Socket.IO real-time server...'
            }
          >
            <span
              className={`w-2 h-2 rounded-full transition-colors ${
                isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="font-semibold text-slate-100">
              {isConnected ? 'Live Workspace' : 'Syncing...'}
            </span>
          </div>

          {/* Theme Toggle Button */}
          <ThemeToggle />

          {/* Notifications Button */}
          <button
            onClick={() => {
              setIsNotifOpen(true);
              setUnreadCount(0);
            }}
            className="relative p-2.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 transition shadow-sm"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span
                className="notif-badge absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900 shadow-sm pointer-events-none"
                style={{ backgroundColor: '#EF4444', color: '#FFFFFF' }}
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {/* User Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setIsProfileOpen((prev) => !prev)}
              className={`group flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-2xl border transition-all duration-200 cursor-pointer select-none shadow-xs ${
                isProfileOpen
                  ? 'border-[#052659] dark:border-blue-500 ring-4 ring-brand-500/15 dark:ring-blue-500/20 bg-white dark:bg-slate-900 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-500/70 dark:hover:border-slate-700 hover:shadow-sm'
              }`}
              title="My Profile & Settings"
              aria-expanded={isProfileOpen}
            >
              <div className="relative shrink-0">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="w-8 h-8 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs"
                  />
                ) : (
                  <div
                    className="w-8 h-8 rounded-xl bg-[#052659] dark:bg-blue-600 flex items-center justify-center text-xs font-black shadow-xs tracking-wider"
                    style={{ color: '#FFFFFF' }}
                  >
                    {getInitials(user?.fullName || 'HR')}
                  </div>
                )}
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
              </div>

              <div className="hidden sm:flex flex-col text-left min-w-0 max-w-[120px]">
                <span className="text-xs font-black text-[#021024] dark:text-slate-100 truncate group-hover:text-brand-600 dark:group-hover:text-blue-400 transition-colors">
                  {user?.fullName?.split(' ')[0] || 'User'}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate -mt-0.5">
                  {isSuperAdmin ? 'Master Admin' : user?.role || 'Member'}
                </span>
              </div>

              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ease-out group-hover:text-brand-600 dark:group-hover:text-blue-400 ${
                  isProfileOpen ? 'rotate-180 text-brand-600 dark:text-blue-400' : ''
                }`}
              />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-3 w-80 rounded-2xl bg-white/98 dark:bg-slate-900/98 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-[0_20px_50px_-12px_rgba(5,38,89,0.18)] dark:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85)] p-2.5 z-50 animate-in fade-in-0 zoom-in-95 duration-150 origin-top-right">
                {/* User Profile Header Card */}
                <div className="p-3 rounded-xl bg-gradient-to-br from-slate-50 via-slate-50/80 to-slate-100/60 dark:from-slate-850 dark:via-slate-850 dark:to-slate-900 border border-slate-200/80 dark:border-slate-800 mb-2">
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      {user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.fullName}
                          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shadow-xs"
                        />
                      ) : (
                        <div
                          className="w-11 h-11 rounded-xl bg-[#052659] dark:bg-blue-600 flex items-center justify-center text-sm font-black shadow-xs tracking-wider"
                          style={{ color: '#FFFFFF' }}
                        >
                          {getInitials(user?.fullName || 'HR')}
                        </div>
                      )}
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 shadow-xs"
                        title="Online"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-black text-[#021024] dark:text-white truncate">
                        {user?.fullName}
                      </h4>
                      <p className="text-xs font-medium text-[#1E4D7B] dark:text-slate-400 truncate mt-0.5">
                        {user?.email}
                      </p>
                    </div>
                  </div>

                  {/* Badges Row */}
                  <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center gap-1.5">
                    {user?.isSuperAdmin ? (
                      <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                        <Crown className="w-3 h-3 text-amber-500" />
                        Master Admin
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-500/10 dark:bg-brand-600/15 text-brand-700 dark:text-brand-300 border border-brand-500/25">
                        {user?.role}
                      </span>
                    )}

                    {user?.userCode && !user?.isSuperAdmin && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                        {user.userCode}
                      </span>
                    )}

                    {user?.department && (
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        • {user.department}
                      </span>
                    )}
                  </div>
                </div>

                {/* Dropdown Navigation Links */}
                <div className="space-y-1 px-0.5">
                  {isSuperAdmin && (
                    <Link
                      href="/master-admin"
                      onClick={() => setIsProfileOpen(false)}
                      className="group flex items-center justify-between p-2 rounded-xl hover:bg-amber-50/80 dark:hover:bg-amber-950/20 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20 group-hover:scale-105 transition-transform">
                          <Crown className="w-4 h-4" />
                        </div>
                        <div className="text-left min-w-0">
                          <p className="text-xs font-bold text-[#021024] dark:text-slate-100 group-hover:text-amber-700 dark:group-hover:text-amber-300">
                            Master Admin Command
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Platform watch & approvals
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                    </Link>
                  )}

                  <Link
                    href="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="group flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-500/15 text-brand-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20 group-hover:scale-105 transition-transform">
                        <User className="w-4 h-4" />
                      </div>
                      <div className="text-left min-w-0">
                        <p className="text-xs font-bold text-[#021024] dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-blue-400">
                          My Account & Profile
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Personal details & preferences
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </Link>

                  <Link
                    href="/profile#password"
                    onClick={() => setIsProfileOpen(false)}
                    className="group flex items-center justify-between p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20 group-hover:scale-105 transition-transform">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div className="text-left min-w-0">
                        <p className="text-xs font-bold text-[#021024] dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                          Security & Password
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Credentials & active sessions
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </Link>
                </div>

                {/* Sign Out Action Button */}
                <div className="border-t border-slate-200/80 dark:border-slate-800/80 mt-2 pt-2 px-0.5">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      logout();
                    }}
                    className="group w-full flex items-center justify-between p-2 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-500/20 group-hover:scale-105 transition-transform">
                        <LogOut className="w-4 h-4" />
                      </div>
                      <div className="text-left">
                        <p className="text-xs font-bold">Sign Out</p>
                        <p className="text-[10px] text-rose-500/80 dark:text-rose-400/80">Log out of active session</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-rose-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <NotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        onUnreadChange={setUnreadCount}
      />
    </>
  );
}
