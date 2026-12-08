'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { ArrowRight, Menu, X, UserPlus, LogIn } from 'lucide-react';
import styles from './landing.module.css';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'features', label: 'Features', href: '/features' },
  { id: 'workspaces', label: 'Workspaces', href: '/workspaces' },
  { id: 'why-hros', label: 'Why HROS', href: '/why-hros' },
  { id: 'security', label: 'Security', href: '/security' },
  { id: 'faq', label: 'FAQ', href: '/faq' },
];

export function LandingNavbar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isRouteActive = useCallback(
    (href: string) => {
      if (href === '/') return pathname === '/';
      return pathname === href || pathname?.startsWith(`${href}/`);
    },
    [pathname]
  );

  const activeHref = NAV_ITEMS.find((item) => isRouteActive(item.href))?.href ?? null;
  const targetHref = hoveredHref ?? activeHref;

  const updatePill = useCallback(() => {
    const el = targetHref ? linkRefs.current[targetHref] : null;
    if (el) {
      setPillStyle({
        left: el.offsetLeft,
        width: el.offsetWidth,
        opacity: 1,
      });
    } else {
      setPillStyle((prev) => (prev.opacity === 0 ? prev : { ...prev, opacity: 0 }));
    }
  }, [targetHref]);

  useEffect(() => {
    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [updatePill]);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-shadow duration-300 ${styles.glassNav} ${
        scrolled ? 'shadow-[0_12px_36px_-12px_rgba(2,16,36,0.45)]' : ''
      }`}
    >
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo */}
        <Link href="/" className="shrink-0 flex items-center" aria-label="HROS Home">
          <Logo size="md" />
        </Link>

        {/* Desktop Navigation with Horizontal-Only Hover Pill */}
        <nav
          aria-label="Public navigation"
          onMouseLeave={() => setHoveredHref(null)}
          className="relative hidden lg:flex items-center gap-1"
        >
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{
              x: pillStyle.left,
              width: pillStyle.width,
              opacity: pillStyle.opacity,
            }}
            transition={{ type: 'spring', stiffness: 380, damping: 34, mass: 0.7 }}
            className="pointer-events-none absolute inset-y-0 left-0 rounded-xl bg-[#C1E8FF]/60 dark:bg-blue-500/15 border border-[#7DA0CA]/50 dark:border-blue-400/30 backdrop-blur-md z-0"
          />
          {NAV_ITEMS.map((item) => {
            const isActive = isRouteActive(item.href);
            const isPillHere = hoveredHref ? hoveredHref === item.href : isActive;
            return (
              <Link
                key={item.id}
                ref={(el) => {
                  linkRefs.current[item.href] = el;
                }}
                href={item.href}
                onMouseEnter={() => setHoveredHref(item.href)}
                onFocus={() => setHoveredHref(item.href)}
                onBlur={() => setHoveredHref(null)}
                className={`relative z-10 px-3.5 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-colors whitespace-nowrap ${
                  isPillHere || isActive
                    ? 'text-[#021024] dark:text-white'
                    : 'text-[#1E4D7B] dark:text-[#7DA0CA] hover:text-[#021024] dark:hover:text-[#C1E8FF]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <ThemeToggle />

          {user ? (
            <Link
              href="/dashboard"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${styles.brandCta}`}
            >
              <span className="sm:hidden">Workspace</span>
              <span className="hidden sm:inline">Open Workspace</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-[#052659] dark:text-[#C1E8FF] hover:bg-[#C1E8FF]/40 dark:hover:bg-white/5 border border-[#7DA0CA]/40 dark:border-white/10 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/signup"
                className={`inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${styles.brandCta}`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Sign Up</span>
                <span className="hidden sm:inline">Create Workspace</span>
              </Link>
            </>
          )}

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 rounded-xl border border-[#7DA0CA]/40 dark:border-white/15 text-[#021024] dark:text-[#C1E8FF] hover:bg-[#C1E8FF]/30 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="lg:hidden overflow-hidden border-t border-[#C1E8FF]/60 dark:border-white/10"
          >
            <div className="px-4 py-4 space-y-3">
              <div className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => {
                  const isActive = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors ${
                        isActive
                          ? 'bg-[#C1E8FF]/60 dark:bg-blue-500/15 text-[#021024] dark:text-white border border-[#7DA0CA]/50 dark:border-blue-400/30'
                          : 'text-[#1E4D7B] dark:text-[#7DA0CA] hover:bg-[#C1E8FF]/30 dark:hover:bg-white/5'
                      }`}
                    >
                      <span>{item.label}</span>
                      {isActive && <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] dark:bg-[#C1E8FF]" />}
                    </Link>
                  );
                })}
              </div>

              {!user && (
                <div className="pt-3 border-t border-[#C1E8FF]/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full py-2.5 rounded-xl text-center text-sm font-semibold text-[#052659] dark:text-[#C1E8FF] border border-[#7DA0CA]/50 dark:border-white/15 bg-white/60 dark:bg-white/5"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileOpen(false)}
                    className={`w-full py-2.5 rounded-xl text-center text-sm font-bold ${styles.brandCta}`}
                  >
                    Create Workspace
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
