'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import {
  Users,
  CheckCircle2,
  ArrowRight,
  Building2,
  Shield,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';
import styles from '@/components/landing/landing.module.css';

export default function WorkspacesPage() {
  const [activeTab, setActiveTab] = useState<'onboarding' | 'hierarchy' | 'collaboration' | 'governance'>('onboarding');
  const [mobileOpenTab, setMobileOpenTab] = useState<'onboarding' | 'hierarchy' | 'collaboration' | 'governance' | null>(null);

  const workspacePillars = [
    {
      id: 'onboarding' as const,
      title: '60-Second Onboarding',
      desc: 'Create an organization workspace instantly. Configure organization name, branding colors, and department divisions cleanly.',
      icon: Building2,
      highlights: [
        'Instant unique organization workspace identifier',
        'Custom department divisions (Engineering, Design, Operations, Sales)',
        'Shareable workspace invitation links and user codes',
        'Automatic profile creation upon verification',
      ],
    },
    {
      id: 'hierarchy' as const,
      title: 'Department & Role Hierarchy',
      desc: 'Structure your organization with clarity. Designate department managers with delegated powers to approve leaves and lead sprint task columns.',
      icon: Users,
      highlights: [
        'Three strict RBAC tiers: Super Admin, Company Admin, and Employee',
        'Department managers delegated to approve leaves and review deliverables',
        'Centralized employee directory with live presence indicators',
        'Backend-enforced role authorization on every route',
      ],
    },
    {
      id: 'collaboration' as const,
      title: 'Unified Team Collaboration',
      desc: 'All communications, project tasks, and time-off coordination live in one unified workspace with zero context switching.',
      icon: MessageSquare,
      highlights: [
        'Real-time team chat with audio voice notes and media sharing',
        'Interactive drag-and-drop Kanban task pipelines with priority tags',
        'Automated leave requests with instant manager alerts',
        'Company broadcast pinboard with read receipts and expiration dates',
      ],
    },
    {
      id: 'governance' as const,
      title: 'Workspace Data Isolation',
      desc: 'Keep company data separated. Every sensitive action, deletion, and permission assignment is captured in an immutable audit trail.',
      icon: Shield,
      highlights: [
        'Soft-deleted messages preserved with timestamps in audit logs',
        'Role promotion and administrative action audit logs',
        'Searchable activity log explorer with attribution',
        'Protected session tokens with bcrypt password hashing',
      ],
    },
  ];

  const activePillar = workspacePillars.find((p) => p.id === activeTab) || workspacePillars[0];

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
            One Unified Workspace for Your Entire Organization
          </h1>

          <p className="mt-5 text-base sm:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-3xl mx-auto leading-relaxed">
            Say goodbye to fragmented toolchains. HROS provides a collaborative environment where every employee,
            manager, and administrator works in harmony.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              <span>Create Workspace Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/join-workspace"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
            >
              <span>Join Existing Workspace</span>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Interactive Workspace Pillar Selector */}
      <section className="py-14 sm:py-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#C1E8FF]/60 dark:border-white/10">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            How HROS Workspaces Operate
          </h2>
        </div>

        {/* 4 Interactive Selector Tabs (Desktop tabs + Mobile inline accordion) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-8 items-start">
          {workspacePillars.map((p) => {
            const Icon = p.icon;
            const isDesktopActive = activeTab === p.id;
            const isMobileOpen = mobileOpenTab === p.id;
            return (
              <div key={p.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab(p.id);
                    setMobileOpenTab((prev) => (prev === p.id ? null : p.id));
                  }}
                  aria-expanded={isMobileOpen}
                  className={`w-full p-5 rounded-2xl text-left transition-all cursor-pointer ${
                    isMobileOpen
                      ? `${styles.glassPanelStrong} border-[#2563EB]/50 dark:border-[#C1E8FF]/40 -translate-y-0.5`
                      : `${styles.glassPanel} opacity-85 hover:opacity-100`
                  } ${
                    isDesktopActive
                      ? `lg:opacity-100 lg:border-[#2563EB]/50 lg:dark:border-[#C1E8FF]/40 lg:-translate-y-0.5`
                      : `lg:opacity-80 lg:hover:opacity-100 lg:translate-y-0`
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`p-2.5 rounded-xl transition-colors ${
                        isMobileOpen
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#052659]/10 dark:bg-white/10 text-[#052659] dark:text-[#C1E8FF]'
                      } ${
                        isDesktopActive
                          ? 'lg:bg-[#2563EB] lg:text-white'
                          : 'lg:bg-[#052659]/10 lg:dark:bg-white/10 lg:text-[#052659] lg:dark:text-[#C1E8FF]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 lg:hidden text-[#1E4D7B] dark:text-[#7DA0CA] transition-transform duration-200 ${
                        isMobileOpen ? 'rotate-180 text-[#2563EB] dark:text-[#C1E8FF]' : ''
                      }`}
                    />
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#021024] dark:text-white">{p.title}</h3>
                </button>

                {/* Mobile & Tablet Inline Accordion Detail */}
                <AnimatePresence initial={false}>
                  {isMobileOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.22 }}
                      className="lg:hidden overflow-hidden"
                    >
                      <div className={`mt-2.5 p-5 rounded-2xl ${styles.glassPanelStrong} space-y-4`}>
                        <div>
                          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF] block mb-1">
                            Workspace Operational Specification
                          </span>
                          <h4 className="text-lg font-black text-[#021024] dark:text-white">
                            {p.title}
                          </h4>
                          <p className="text-sm text-[#1E4D7B] dark:text-[#7DA0CA] mt-1.5 leading-relaxed">
                            {p.desc}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 pt-3 border-t border-[#C1E8FF]/40 dark:border-white/10">
                          {p.highlights.map((h) => (
                            <div
                              key={h}
                              className={`flex items-start gap-2.5 text-xs text-[#052659] dark:text-[#C1E8FF]/90 p-3 rounded-xl ${styles.glassPanel}`}
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{h}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Detailed Active Workspace View (Desktop Only) */}
        <div className="hidden lg:block">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePillar.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className={`p-6 sm:p-10 rounded-3xl ${styles.glassPanelStrong}`}
            >
              <div className="w-full space-y-6">
                <div>
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF] block mb-1.5">
                    Workspace Operational Specification
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black text-[#021024] dark:text-white">
                    {activePillar.title}
                  </h3>
                  <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] mt-2 leading-relaxed">
                    {activePillar.desc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-5 border-t border-[#C1E8FF]/40 dark:border-white/10">
                  {activePillar.highlights.map((h) => (
                    <div
                      key={h}
                      className={`flex items-start gap-2.5 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]/90 p-3.5 rounded-xl ${styles.glassPanel}`}
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className={`rounded-3xl p-8 sm:p-14 ${styles.glassPanelStrong}`}>
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            Deploy Your Workspace Today
          </h2>
          <p className="mt-3 text-[#1E4D7B] dark:text-[#7DA0CA] text-sm sm:text-base max-w-2xl mx-auto">
            Deploy your workspace in 60 seconds and experience unified workplace collaboration.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3.5">
            <Link
              href="/signup"
              className={`px-8 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              Start Free Workspace
            </Link>
            <Link
              href="/login"
              className={`px-8 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all ${styles.glassPanel}`}
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </LandingPageShell>
  );
}
