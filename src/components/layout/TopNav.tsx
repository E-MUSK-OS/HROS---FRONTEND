'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Search, Menu, X, LogOut, ChevronDown, Crown } from 'lucide-react';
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
              className={`group flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-2xl border transition-all duration-200 cursor-pointer select-none shadow-xs ${
                isProfileOpen
                  ? 'border-[#052659] dark:border-blue-500 ring-4 ring-brand-500/15 dark:ring-blue-500/20 bg-white dark:bg-slate-900 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-500/70 dark:hover:border-slate-700 hover:shadow-sm'
              }`}
              title="User Profile Menu"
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

              <span className="hidden sm:inline-block text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px] group-hover:text-brand-600 dark:group-hover:text-blue-400 transition-colors">
                {user?.fullName?.split(' ')[0] || 'User'}
              </span>

              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ease-out group-hover:text-brand-600 dark:group-hover:text-blue-400 ${
                  isProfileOpen ? 'rotate-180 text-brand-600 dark:text-blue-400' : ''
                }`}
              />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2.5 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-[0_16px_36px_rgba(5,38,89,0.14)] dark:shadow-[0_20px_40px_rgba(0,0,0,0.8)] overflow-hidden z-50 animate-in fade-in-0 zoom-in-95 duration-150 origin-top-right">
                {/* User Name Header */}
                <div className="px-3.5 py-3 flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850/60">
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
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-400 uppercase tracking-wider">
                      Signed in as
                    </p>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {user?.fullName}
                    </h4>
                  </div>
                </div>

                {/* Sign Out Action Only */}
                <div className="p-1.5">
                  <button
                    onClick={() => {
                      setIsProfileOpen(false);
                      logout();
                    }}
                    className="group w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-500/15 flex items-center justify-center shrink-0 border border-rose-500/20 group-hover:scale-105 transition-transform">
                      <LogOut className="w-3.5 h-3.5" />
                    </div>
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
