'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Zap,
  ArrowRight,
  Lock,
  Activity,
} from 'lucide-react';
import styles from '@/components/landing/landing.module.css';

export default function WhyHrosPage() {
  const comparisonItems = [
    {
      title: 'Unified Architecture',
      hros: 'Chat, Kanban tasks, leave requests, department org charts & audit logs all in 1 tab',
      others: '5+ disconnected tools (Slack, Jira, BambooHR, Spreadsheets) requiring constant switching',
    },
    {
      title: 'Message Data Sovereignty',
      hros: 'Soft-deleted messages preserved in audit database with exact timestamps',
      others: 'Deleted messages permanently lost or hidden behind separate archiving tools',
    },
    {
      title: 'HR Leave Approvals',
      hros: 'Fast leave applications with one-click manager approvals & working-hour sync',
      others: 'Clunky spreadsheet tracking, manual email exchanges, and frequent errors',
    },
    {
      title: 'Real-Time Sync Latency',
      hros: 'WebSocket streaming for direct messages, voice notes, and task column changes',
      others: 'Manual browser reloads required to see teammate updates',
    },
    {
      title: 'Role-Based Access Control',
      hros: 'Granular Super Admin, Company Admin, and Employee roles with department hierarchy',
      others: 'All-or-nothing admin permissions leading to accidental overrides',
    },
    {
      title: 'License & Software Cost',
      hros: 'Single unified platform replacing multiple recurring per-user SaaS subscriptions',
      others: 'License bloat with mounting costs from separate vendors',
    },
  ];

  const pillars = [
    {
      code: 'PILLAR 01 // DISCOVERY-FIRST',
      title: 'Problem-First Architecture',
      desc: 'HROS is precision-engineered to eliminate the daily coordination friction modern organizations face.',
      icon: Zap,
    },
    {
      code: 'PILLAR 02 // REAL-TIME SPEED',
      title: 'WebSocket Real-Time Sync',
      desc: 'Persistent WebSocket streaming ensures team chats, task column changes, and leave updates appear immediately.',
      icon: Activity,
    },
    {
      code: 'PILLAR 03 // DELEGATED RBAC',
      title: 'Granular Access Governance',
      desc: 'Strict role separation between Super Administrators, Company Administrators, and Employees protects sensitive controls.',
      icon: Lock,
    },
    {
      code: 'PILLAR 04 // DATA SOVEREIGNTY',
      title: 'Complete Audit Ownership',
      desc: 'Timestamped activity logs, encrypted session tokens, and workspace isolation keep your company records protected.',
      icon: ShieldCheck,
    },
  ];

  return (
    <LandingPageShell>
      {/* Hero Section */}
      <section className="pt-14 pb-16 sm:pt-20 sm:pb-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#021024] dark:text-white tracking-tight leading-[1.1]">
            Why Agile Teams Are Switching to HROS
          </h1>

          <p className="mt-5 text-base sm:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-3xl mx-auto leading-relaxed">
            Eliminate context switching and license bloat by replacing a patchwork of disconnected applications with
            one unified workplace platform.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              <span>Get Started Free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/features"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
            >
              <span>View All Features</span>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* 4 Engineering Pillars */}
      <section className="py-14 sm:py-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#C1E8FF]/60 dark:border-white/10">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            4 Pillars of HROS Architecture
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.code}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                className={`p-7 rounded-3xl flex flex-col justify-between transition-all hover:-translate-y-1 ${styles.glassPanel}`}
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#2563EB]/15 text-[#2563EB] dark:text-[#C1E8FF] border border-[#2563EB]/30 flex items-center justify-center mb-5">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#7DA0CA] block mb-2">
                    {p.code}
                  </span>
                  <h3 className="text-lg font-bold text-[#021024] dark:text-white mb-2">{p.title}</h3>
                  <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">{p.desc}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Comparison Table Section */}
      <section className="py-14 sm:py-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#C1E8FF]/60 dark:border-white/10">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            HROS vs. Legacy Fragmented Tools
          </h2>
        </div>

        <div className={`overflow-hidden rounded-3xl ${styles.glassPanelStrong}`}>
          <div className="hidden md:grid grid-cols-12 p-5 sm:p-6 border-b border-[#C1E8FF]/40 dark:border-white/10 text-xs sm:text-sm font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA]">
            <div className="col-span-3">Capability Area</div>
            <div className="col-span-4 text-rose-600 dark:text-rose-400">Disconnected Legacy Tools</div>
            <div className="col-span-5 text-[#2563EB] dark:text-[#C1E8FF] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#2563EB] dark:bg-[#C1E8FF]" />
              <span>HROS Unified Platform</span>
            </div>
          </div>

          <div className="divide-y divide-[#C1E8FF]/40 dark:divide-white/10">
            {comparisonItems.map((item) => (
              <div key={item.title} className="grid grid-cols-1 md:grid-cols-12 gap-4 p-5 sm:p-6 items-start">
                <div className="md:col-span-3 font-bold text-sm sm:text-base md:text-sm text-[#021024] dark:text-white">
                  {item.title}
                </div>
                <div className="md:col-span-4 space-y-1">
                  <span className="md:hidden block text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Disconnected Legacy Tools
                  </span>
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA]">
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <span>{item.others}</span>
                  </div>
                </div>
                <div className="md:col-span-5 space-y-1">
                  <span className="md:hidden block text-[10px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
                    HROS Unified Platform
                  </span>
                  <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item.hros}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="py-16 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className={`rounded-3xl p-8 sm:p-14 ${styles.glassPanelStrong}`}>
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            Join Forward-Thinking Teams on HROS
          </h2>
          <p className="mt-3 text-[#1E4D7B] dark:text-[#7DA0CA] text-sm sm:text-base max-w-2xl mx-auto">
            Experience the clarity of a unified workspace. Start your organization account in 60 seconds.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3.5">
            <Link
              href="/signup"
              className={`px-8 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              Start Free Workspace
            </Link>
            <Link
              href="/"
              className={`px-8 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all ${styles.glassPanel}`}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    </LandingPageShell>
  );
}
