'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { UserPlus, ArrowRight, Menu, X, LogIn } from 'lucide-react';

interface PublicHeaderProps {
  showTopBar?: boolean;
}

export function PublicHeader({ showTopBar = false }: PublicHeaderProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Features', href: '/features' },
    { label: 'Workspaces', href: '/workspaces' },
    { label: 'Why HROS', href: '/why-hros' },
    { label: 'Security', href: '/security' },
    { label: 'FAQ', href: '/faq' },
  ];

  return (
    <div className="w-full sticky top-0 z-50">
      {/* Top Status Bar (Optional, defaults to false for ultra-clean header) */}
      {showTopBar && (
        <div className="bg-slate-950 text-slate-400 text-[10px] sm:text-[11px] py-1 px-3 sm:px-6 border-b border-slate-800/80">
          <div className="max-w-[1800px] mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="font-mono text-slate-300 font-semibold truncate">
                <span className="hidden sm:inline">SYSTEM STATUS: </span>OPERATIONAL
              </span>
              <span className="hidden md:inline text-slate-600">•</span>
              <span className="hidden md:inline text-slate-400">HROS v2.4 Platform Live</span>
              <span className="hidden lg:inline text-slate-600">•</span>
              <span className="hidden lg:inline text-slate-400">99.98% Real-Time Sync</span>
            </div>
            <div className="flex items-center gap-3 text-slate-400 shrink-0 font-mono text-[10px]">
              <span className="hidden lg:inline text-slate-500">
                ROLE-BASED ACCESS CONTROL • SOVEREIGN AUDIT TRAIL
              </span>
              <Link
                href="/login"
                className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <span>Member Login</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main Navigation Bar */}
      <header className="bg-slate-900/95 backdrop-blur-md border-b border-slate-800/80 px-3 sm:px-6 lg:px-8 py-3 transition-all">
        <div className="max-w-[1800px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Logo */}
          <Link href="/" className="flex items-center group shrink-0 min-w-0">
            <Logo size="md" showSubtitle subtitleClassName="hidden xl:block" />
          </Link>

          {/* Center: Desktop Navigation Links (Visible on large screens lg >= 1024px) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 shrink-0">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname === link.href || pathname?.startsWith(link.href + '/');

              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={`px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-50 hover:bg-slate-800/60'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: Mobile Hamburger, Theme Toggle & Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Mobile & Tablet Drawer Trigger (Shown on all screens < lg) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl border border-slate-800 bg-slate-850 text-slate-300 hover:text-white hover:bg-slate-800 lg:hidden transition-colors shrink-0"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <ThemeToggle />

            {user ? (
              <Link
                href="/dashboard"
                className="btn-primary inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/30 transition-all shrink-0 whitespace-nowrap"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden sm:inline-flex px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:text-slate-50 hover:bg-slate-800/60 border border-slate-700/60 transition-colors shrink-0 whitespace-nowrap"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  className="btn-primary inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all shrink-0 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Sign Up<span className="hidden sm:inline"> Free</span>
                  </span>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile & Tablet Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-800/80 mt-3 pt-3 pb-2 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {navLinks.map((link) => {
                const isActive =
                  link.href === '/'
                    ? pathname === '/'
                    : pathname === link.href || pathname?.startsWith(link.href + '/');

                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-between ${
                      isActive
                        ? 'bg-blue-600/20 text-blue-400 font-bold border border-blue-500/40'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-slate-50 border border-transparent'
                    }`}
                  >
                    <span>{link.label}</span>
                    {isActive && <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                  </Link>
                );
              })}
            </div>

            <div className="pt-2.5 border-t border-slate-800/80 flex flex-col sm:flex-row gap-2">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-200 bg-slate-900 border border-slate-800 hover:bg-slate-800 transition-colors"
              >
                Sign In to Workspace
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-primary w-full text-center py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/20 transition-colors flex items-center justify-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Workspace Free</span>
              </Link>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
