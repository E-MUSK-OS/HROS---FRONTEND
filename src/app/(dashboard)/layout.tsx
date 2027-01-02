'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopNav } from '@/components/layout/TopNav';
import { Logo } from '@/components/ui/Logo';
import { DesktopNotificationPrompt } from '@/components/notifications/DesktopNotificationPrompt';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin, isSuperAdmin, isSupervisor, hasPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Automatically close mobile navigation drawer when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Close mobile drawer on Escape and lock body scroll while open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mounted || loading) return;

    if (!user) {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const targetPath = `${pathname || '/dashboard'}${search}`;
      router.replace(`/login?redirect=${encodeURIComponent(targetPath)}`);
      return;
    }

    if (!loading && user) {
      // 1. Master Admin strictly restricted to sovereign platform management
      if (isSuperAdmin) {
        const allowedForMaster = ['/master-admin', '/profile', '/notifications', '/announcements', '/calendar'];
        const isMasterAllowed = allowedForMaster.some((p) => pathname === p || pathname.startsWith(p + '/'));
        if (!isMasterAllowed) {
          router.replace('/master-admin');
          return;
        }
      } else {
        // 2. Non-superadmins (Company Admins & Employees) can NEVER access Master Admin portal
        if (pathname === '/master-admin' || pathname.startsWith('/master-admin/')) {
          router.replace('/dashboard');
          return;
        }

        // Disallow /audit-logs across all panels
        if (pathname === '/audit-logs' || pathname.startsWith('/audit-logs/')) {
          router.replace(isSuperAdmin ? '/master-admin' : '/dashboard');
          return;
        }

        // 3. Employees (non-admins) cannot access Company Admin tools unless granted permission
        if (!isAdmin) {
          const adminOnlyPaths: string[] = ['/settings'];
          if (!hasPermission('view_user_chats')) adminOnlyPaths.push('/user-chats');
          if (!hasPermission('manage_team')) adminOnlyPaths.push('/team');
          if (!hasPermission('manage_departments')) adminOnlyPaths.push('/departments');
          if (!isSupervisor && !hasPermission('manage_invitations')) adminOnlyPaths.push('/invitations');
          if (!hasPermission('view_analytics')) adminOnlyPaths.push('/analytics');
          const isTryingAdmin = adminOnlyPaths.some((p) => pathname === p || pathname.startsWith(p + '/'));
          if (isTryingAdmin) {
            router.replace('/dashboard');
            return;
          }
        }
      }
    }
  }, [user, loading, isAdmin, isSuperAdmin, isSupervisor, pathname, router]);

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <Logo size="lg" />
        <p className="mt-4 text-xs font-semibold text-[#1E4D7B] dark:text-slate-300 tracking-wider uppercase animate-pulse">
          Authenticating HROS session...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const isChatRoute = pathname === '/chat' || pathname.startsWith('/chat/');

  return (
    <div className="relative flex h-[100dvh] bg-[#EAF4FC] dark:bg-[#021024] text-[#021024] dark:text-slate-100 overflow-hidden">
      {/* Subtle Landing Ambient Brand Glow */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hros-ambient-hero" />

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex shrink-0 relative z-30">
        <Sidebar />
      </div>

      {/* Mobile Sidebar Overlay */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-50 lg:hidden flex ${
          mobileMenuOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible delay-700'
        }`}
      >
        <div
          style={{ transitionDuration: '700ms' }}
          className={`fixed inset-0 bg-[#021024]/75 backdrop-blur-sm transition-opacity ease-in-out ${
            mobileMenuOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setMobileMenuOpen(false)}
        />
        <div
          style={{ transitionDuration: '700ms' }}
          className={`relative flex flex-col w-72 max-w-[85vw] h-full hros-glass-nav z-10 shadow-2xl transform transition-transform ease-in-out ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar onClose={() => setMobileMenuOpen(false)} />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNav onMobileMenuToggle={() => setMobileMenuOpen(true)} />
        <main
          className={`flex-1 min-w-0 max-w-full bg-transparent ${
            isChatRoute
              ? 'px-2 pt-1.5 pb-4 sm:px-6 sm:pt-2 sm:pb-6 flex flex-col overflow-hidden'
              : 'overflow-y-auto overflow-x-hidden px-3 sm:px-5 md:px-6 py-3 sm:py-4 md:py-6 pb-[calc(env(safe-area-inset-bottom)+1.75rem)] sm:pb-6'
          }`}
        >
          <div
            className={`w-full min-w-0 ${
              isChatRoute
                ? 'flex-1 flex flex-col min-h-0 max-w-[1800px] mx-auto'
                : 'max-w-[1680px] mx-auto space-y-4 sm:space-y-6'
            }`}
          >
            <DesktopNotificationPrompt />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
