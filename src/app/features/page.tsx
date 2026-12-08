'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import {
  MessageSquare,
  Kanban,
  Calendar,
  Users,
  Bell,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import styles from '@/components/landing/landing.module.css';

export default function FeaturesPage() {
  const { user } = useAuth();

  const features = [
    {
      title: 'WhatsApp-Grade Team Chat',
      slug: 'chat',
      badge: 'Real-Time Messaging',
      desc: 'Sub-20ms WebSocket streaming conversations, 1-on-1 direct messaging, department channels, audio voice notes, and sovereign message soft-deletion compliance.',
      icon: MessageSquare,
      highlights: [
        'Audio voice recordings with instant playback',
        'Drag-and-drop media & sprint asset sharing',
        'Audit-preserved soft-deletions for compliance',
      ],
      metrics: '< 20ms delivery latency',
    },
    {
      title: 'Interactive Kanban Boards',
      slug: 'tasks',
      badge: 'Agile Task Pipeline',
      desc: 'Visualize team velocity with responsive drag-and-drop task pipelines, multi-tier priority badges, milestone deadlines, and real-time team progress.',
      icon: Kanban,
      highlights: [
        'Fluid drag-and-drop column transitions',
        'Assignee workload balancing & notifications',
        'Subtask checklist milestones with live progress',
      ],
      metrics: 'Kanban & Subtasks',
    },
    {
      title: 'Automated Leave & Time-Off',
      slug: 'leaves',
      badge: 'HR Automation',
      desc: 'Frictionless leave applications with instant manager approval workflows, department absence calendar, and automated quota balances.',
      icon: Calendar,
      highlights: [
        'Structured employee leave requests',
        'One-click manager approvals with notifications',
        'Working-hour & punching-sheet payroll sync',
      ],
      metrics: 'Instant Approval Flow',
    },
    {
      title: 'Department & Org Hierarchy',
      slug: 'departments',
      badge: 'Governance Structure',
      desc: 'Structured organization charts, department manager assignments, granular Role-Based Access Control (RBAC), and centralized employee directories.',
      icon: Users,
      highlights: [
        'Department manager delegation powers',
        'Strict Super Admin / Admin / Member boundaries',
        'Centralized employee directory & profiles',
      ],
      metrics: '100% RBAC enforcement',
    },
    {
      title: 'Company Broadcasts & Pinboard',
      slug: 'announcements',
      badge: 'Internal Communications',
      desc: 'Never miss vital company updates. Publish announcements with priority banners, expiry schedules, and read confirmation tracking.',
      icon: Bell,
      highlights: [
        'Priority alert banners on all dashboard views',
        'Read confirmation receipt tracking',
        'Department-targeted broadcast notifications',
      ],
      metrics: 'Organization-wide reach',
    },
    {
      title: 'Sovereign Audit Trail & Logs',
      slug: 'audit-logs',
      badge: 'Enterprise Security',
      desc: 'Enterprise-grade compliance. Track every message deletion, role escalation, task change, and administrative action with immutable logs.',
      icon: ShieldCheck,
      highlights: [
        'Permanent deletion preservation with timestamps',
        'Role promotion and privilege escalation logs',
        'Searchable administrative activity explorer',
      ],
      metrics: 'Timestamped audit logs',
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
            Engineered Capabilities for Modern Workplace Operations
          </h1>
          <p className="mt-5 text-base sm:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-3xl mx-auto leading-relaxed">
            Every capability in HROS is purpose-built to eliminate context switching, accelerate team velocity, and
            maintain clear operational governance across your entire organization.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href={user ? '/dashboard' : '/signup'}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              <span>{user ? 'Open Workspace' : 'Start Free Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/workspaces"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
            >
              <span>Explore Workspaces</span>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Capabilities Grid */}
      <section className="py-14 sm:py-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#C1E8FF]/60 dark:border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, idx) => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.05 }}
                className={`group p-7 rounded-3xl flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 ${styles.glassPanel}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-5 gap-2">
                    <div className="w-11 h-11 rounded-2xl bg-[#2563EB]/15 border border-[#2563EB]/30 text-[#2563EB] dark:text-[#C1E8FF] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold tracking-wider uppercase text-[#1E4D7B] dark:text-[#7DA0CA] px-3 py-1 rounded-full bg-[#C1E8FF]/40 dark:bg-white/5 border border-[#7DA0CA]/35 dark:border-white/10">
                      {f.badge}
                    </span>
                  </div>

                  <h2 className="text-xl font-extrabold text-[#021024] dark:text-white group-hover:text-[#2563EB] dark:group-hover:text-[#C1E8FF] transition-colors">
                    {f.title}
                  </h2>
                  <p className="mt-2.5 text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">{f.desc}</p>

                  <div className="mt-5 pt-5 border-t border-[#C1E8FF]/50 dark:border-white/10 space-y-2.5">
                    {f.highlights.map((h) => (
                      <div key={h} className="flex items-start gap-2 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]/90">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[#C1E8FF]/40 dark:border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {f.metrics}
                  </span>
                  <Link
                    href={user ? `/features/${f.slug}` : `/login?redirect=/features/${f.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2563EB] dark:text-[#C1E8FF] hover:underline"
                  >
                    <span>Open Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="py-16 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className={`rounded-3xl p-8 sm:p-14 ${styles.glassPanelStrong}`}>
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            Experience HROS with Your Team
          </h2>
          <p className="mt-3 text-[#1E4D7B] dark:text-[#7DA0CA] text-sm sm:text-base max-w-2xl mx-auto">
            Deploy your workspace in 60 seconds and experience unified workplace collaboration.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3.5">
            <Link
              href={user ? '/dashboard' : '/signup'}
              className={`px-8 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              {user ? 'Open Workspace' : 'Create Account Free'}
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
