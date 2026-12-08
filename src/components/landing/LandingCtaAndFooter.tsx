'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { APP_NAME } from '@/config/app';
import { ArrowRight, LogIn, UserPlus } from 'lucide-react';
import styles from './landing.module.css';

export function LandingFinalCta() {
  const { user } = useAuth();

  return (
    <section className="relative py-20 sm:py-24 border-t border-[#C1E8FF]/60 dark:border-white/10">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65 }}
          className={`relative overflow-hidden rounded-3xl p-6 sm:p-12 lg:p-16 text-center ${styles.glassPanelStrong}`}
        >
          {/* Subtle Brand Ambient Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[540px] h-56 rounded-full bg-[#2563EB]/25 blur-3xl"
          />

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white leading-[1.1]">
              Make Work Feel More Connected.
            </h2>
            <p className="text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
              Give your team one place to collaborate, organize and move forward.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link
                href={user ? '/dashboard' : '/signup'}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm sm:text-base font-bold transition-all ${styles.brandCta}`}
              >
                <UserPlus className="w-4 h-4" />
                <span>{user ? 'Open Workspace' : 'Create Your Workspace'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm sm:text-base font-semibold text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export function LandingFooter() {
  return (
    <footer className="relative z-10 border-t border-[#C1E8FF]/60 dark:border-white/10 bg-white/70 dark:bg-[#021024]/90 backdrop-blur-xl pt-14 pb-10 text-xs">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-6 gap-8 pb-10 border-b border-[#C1E8FF]/60 dark:border-white/10">
          {/* Brand Summary */}
          <div className="col-span-2 space-y-4">
            <Logo size="md" />
            <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] max-w-sm leading-relaxed">
              Centralized workplace platform for managing employees, departments, projects, tasks, leave approvals,
              payroll calculations, and real-time team communication.
            </p>
          </div>

          {/* Product */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#021024] dark:text-white mb-3">Product</p>
            <ul className="space-y-2 text-[#1E4D7B] dark:text-[#7DA0CA]">
              <li>
                <Link href="/features" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  All Features
                </Link>
              </li>
              <li>
                <Link href="/features/tasks" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Task &amp; Project Management
                </Link>
              </li>
              <li>
                <Link href="/features/leaves" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Leave &amp; Working Hours
                </Link>
              </li>
              <li>
                <Link href="/features/chat" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Team Communication
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#021024] dark:text-white mb-3">Platform</p>
            <ul className="space-y-2 text-[#1E4D7B] dark:text-[#7DA0CA]">
              <li>
                <Link href="/workspaces" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Workspaces
                </Link>
              </li>
              <li>
                <Link href="/why-hros" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Why HROS
                </Link>
              </li>
              <li>
                <Link href="/features/departments" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Departments
                </Link>
              </li>
              <li>
                <Link href="/features/announcements" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Announcements
                </Link>
              </li>
            </ul>
          </div>

          {/* Security & Help */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#021024] dark:text-white mb-3">
              Trust &amp; Help
            </p>
            <ul className="space-y-2 text-[#1E4D7B] dark:text-[#7DA0CA]">
              <li>
                <Link href="/security" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Security
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Account */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#021024] dark:text-white mb-3">Account</p>
            <ul className="space-y-2 text-[#1E4D7B] dark:text-[#7DA0CA]">
              <li>
                <Link href="/login" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
                  Create Workspace
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5483B3] dark:text-[#7DA0CA]/80 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/security" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
              Security
            </Link>
            <Link href="/faq" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
              FAQ
            </Link>
            <Link href="/login" className="hover:text-[#021024] dark:hover:text-[#C1E8FF] transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
