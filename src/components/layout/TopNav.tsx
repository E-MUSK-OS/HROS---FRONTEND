'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Search, Menu, X, ShieldCheck, User, LogOut, ChevronDown, Crown } from 'lucide-react';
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
              className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-500/50 dark:hover:border-slate-700 shadow-sm transition"
              title="My Profile & Settings"
            >
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="w-7 h-7 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div
                  className="w-7 h-7 rounded-lg bg-brand-600 avatar-badge flex items-center justify-center text-xs font-bold shadow-sm"
                  style={{ color: '#FFFFFF' }}
                >
                  {getInitials(user?.fullName || 'HR')}
                </div>
              )}
              <span className="hidden sm:inline-block text-xs font-bold text-[#021024] dark:text-slate-100 max-w-[110px] truncate">
                {user?.fullName?.split(' ')[0] || 'User'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#052659] dark:text-slate-400 transition-transform duration-200 ${
                  isProfileOpen ? 'rotate-180 text-brand-600 dark:text-brand-400' : ''
                }`}
              />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-white/98 dark:bg-slate-900/98 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-[0_20px_45px_-12px_rgba(0,0,0,0.18)] dark:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.75)] p-2.5 z-50 animate-in fade-in-0 zoom-in-95 duration-150 origin-top-right">
                {/* User Info Header */}
                <div className="p-2 border-b border-slate-100 dark:border-slate-800/80 mb-1">
                  <div className="flex items-center gap-2.5">
                    {user?.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-xl bg-brand-600 avatar-badge flex items-center justify-center text-xs font-bold shadow-sm"
                        style={{ color: '#FFFFFF' }}
                      >
                        {getInitials(user?.fullName || 'HR')}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[#021024] dark:text-slate-100 truncate">{user?.fullName}</p>
                      <p className="text-[11px] text-[#1E4D7B] dark:text-slate-400 truncate">{user?.email}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {user?.userCode && !user?.isSuperAdmin && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/30">
                        {user.userCode}
                      </span>
                    )}
                    {user?.isSuperAdmin && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        Master Admin
                      </span>
                    )}
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-500/10 dark:bg-brand-600/15 text-brand-800 dark:text-brand-300 border border-brand-500/20 dark:border-brand-500/30">
                      {user?.role}
                    </span>
                    {user?.department && (
                      <span className="text-[10px] text-[#1E4D7B] dark:text-slate-400 truncate">
                        • {user.department}
                      </span>
                    )}
                  </div>
                </div>

                {/* Dropdown Links */}
                <div className="space-y-0.5">
                  {isSuperAdmin && (
                    <Link
                      href="/master-admin"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-slate-800/80 transition"
                    >
                      <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Master Admin</span>
                    </Link>
                  )}

                  <Link
                    href="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#052659] dark:text-slate-200 hover:text-[#021024] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition"
                  >
                    <User className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    <span>My Profile</span>
                  </Link>

                  <Link
                    href="/profile#password"
                    onClick={() => setIsProfileOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#052659] dark:text-slate-200 hover:text-[#021024] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Security & Password</span>
                  </Link>
                </div>

                <div className="border-t border-slate-100 dark:border-slate-800/80 mt-1.5 pt-1.5">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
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
