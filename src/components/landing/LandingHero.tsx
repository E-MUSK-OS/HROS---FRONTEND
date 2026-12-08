'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import {
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  Wallet,
  CheckSquare,
  Users,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import styles from './landing.module.css';

export function LandingHero() {
  const { user } = useAuth();

  return (
    <section id="home" className="relative pt-12 pb-20 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32 overflow-hidden">
      {/* Ambient Brand Lighting */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${styles.ambientHero}`} />

      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Hero Copy */}
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <h1 className="text-3xl sm:text-5xl lg:text-6xl xl:text-[64px] font-black tracking-tight leading-[1.08] text-[#021024] dark:text-white">
              Your Entire Workplace. One Intelligent Workspace.
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 text-base sm:text-lg lg:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-2xl mx-auto leading-relaxed"
          >
            Bring your people, projects, communication and HR operations together in one beautifully connected
            workspace. Less operational chaos. More meaningful progress.
          </motion.p>

          {/* Primary & Secondary CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          >
            <Link
              href={user ? '/dashboard' : '/signup'}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm sm:text-base font-bold transition-all ${styles.brandCta}`}
            >
              <span>{user ? 'Open Workspace' : 'Create Your Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <a
              href="#features"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm sm:text-base font-semibold text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
            >
              <span>Explore HROS</span>
            </a>
          </motion.div>

          {/* Verified Trust Signals */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.34 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2.5 text-xs sm:text-sm font-medium text-[#1E4D7B] dark:text-[#7DA0CA]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              Role-Based Access Control
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              Payroll &amp; Punching-Sheet Sync
            </span>
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              Real-Time Team Chat &amp; Kanban
            </span>
          </motion.div>
        </div>

        {/* Layered Glass Product Composition */}
        <motion.div
          initial={{ opacity: 0, y: 34 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="mt-14 lg:mt-16 relative max-w-6xl mx-auto"
        >
          {/* Main Browser Frame with Real HROS Dashboard Preview */}
          <div className={`rounded-2xl sm:rounded-3xl overflow-hidden p-1.5 sm:p-2.5 ${styles.glassPanelStrong}`}>
            <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#7DA0CA]/25 dark:border-white/10 bg-[#021024]">
              {/* Window Top Chrome */}
              <div className="px-4 py-2.5 bg-[#052659]/70 border-b border-white/10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/75" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/75" />
                  <span className="ml-2 text-[11px] font-mono text-[#C1E8FF]/80 truncate">
                    hros-workspace / dashboard
                  </span>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Live Workspace Preview
                </span>
              </div>

              <img
                src="/screenshots/dashboard.jpg?v=3"
                alt="HROS Centralized Workplace Dashboard showing team KPIs, projects, and activity"
                className="w-full h-auto aspect-[16/9] object-cover block"
              />
            </div>
          </div>

          {/* Floating Glass Card 1: Kanban & Tasks (Top-Left) */}
          <div
            className={`hidden md:flex items-center gap-3 px-4 py-3 rounded-2xl absolute md:-left-2 lg:-left-6 xl:-left-10 top-12 z-20 max-w-[250px] ${styles.glassPanel} ${styles.floatSlow}`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/15 border border-[#2563EB]/30 text-[#2563EB] dark:text-[#C1E8FF] flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">Kanban &amp; Milestones</p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                Drag-and-drop task pipelines
              </p>
            </div>
          </div>

          {/* Floating Glass Card 2: Payroll & Attendance (Top-Right) */}
          <div
            className={`hidden md:flex items-center gap-3 px-4 py-3 rounded-2xl absolute md:-right-2 lg:-right-6 xl:-right-10 top-20 z-20 max-w-[260px] ${styles.glassPanel} ${styles.floatSlowDelayed}`}
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">Salary &amp; Punching Sync</p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                Overtime, short hours &amp; net pay
              </p>
            </div>
          </div>

          {/* Floating Glass Card 3: Team Chat & Security (Bottom-Left) */}
          <div
            className={`hidden lg:flex items-center gap-3 px-4 py-3 rounded-2xl absolute -left-8 bottom-10 z-20 max-w-[260px] ${styles.glassPanel} ${styles.floatSlowDelayed}`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#5483B3]/20 border border-[#7DA0CA]/40 text-[#052659] dark:text-[#C1E8FF] flex items-center justify-center shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">Real-Time Team Chat</p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                Voice notes, files &amp; channels
              </p>
            </div>
          </div>

          {/* Floating Glass Card 4: Governance (Bottom-Right) */}
          <div
            className={`hidden lg:flex items-center gap-3 px-4 py-3 rounded-2xl absolute -right-8 bottom-14 z-20 max-w-[250px] ${styles.glassPanel} ${styles.floatSlow}`}
          >
            <div className="w-10 h-10 rounded-xl bg-[#052659]/15 dark:bg-blue-500/15 border border-[#7DA0CA]/40 dark:border-blue-400/30 text-[#052659] dark:text-[#C1E8FF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#021024] dark:text-white truncate">Isolated Workspaces</p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                RBAC &amp; audit activity logs
              </p>
            </div>
          </div>

          {/* Mobile Compact Highlights Strip (visible on < md) */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 md:hidden">
            <div className={`px-3.5 py-3 rounded-xl flex items-center gap-2.5 ${styles.glassPanel}`}>
              <Users className="w-4 h-4 text-[#2563EB] dark:text-[#C1E8FF] shrink-0" />
              <span className="text-xs font-semibold text-[#021024] dark:text-white">Team &amp; Departments</span>
            </div>
            <div className={`px-3.5 py-3 rounded-xl flex items-center gap-2.5 ${styles.glassPanel}`}>
              <Clock className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-xs font-semibold text-[#021024] dark:text-white">Attendance &amp; Payroll</span>
            </div>
            <div className={`px-3.5 py-3 rounded-xl flex items-center gap-2.5 ${styles.glassPanel}`}>
              <MessageSquare className="w-4 h-4 text-[#5483B3] dark:text-[#C1E8FF] shrink-0" />
              <span className="text-xs font-semibold text-[#021024] dark:text-white">Real-Time Chat &amp; Tasks</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
