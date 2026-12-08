'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Server,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import styles from '@/components/landing/landing.module.css';

export default function SecurityPage() {
  const securityPillars = [
    {
      title: 'Sovereign Audit Trail',
      desc: 'Sensitive operations are recorded to an audit log with timestamps and actor attribution. Deletions, role changes, and leave approvals remain verifiable.',
      icon: ShieldCheck,
      badge: 'Audit Logging',
      specs: [
        'Soft-deleted messages retain author ID, timestamp & original text',
        'Activity log records logins, lockouts, and administrative actions',
        'Searchable audit records for workspace administrators',
      ],
    },
    {
      title: 'Granular Role-Based Access Control',
      desc: 'Least-privilege authorization enforced across three organizational tiers. Standard users cannot access administrative controls.',
      icon: Lock,
      badge: 'RBAC Enforcement',
      specs: [
        'Super Admin (Master oversight and audit review)',
        'Company Admin (Workspace setup, payroll, and team management)',
        'Employee (Task workflows, leave applications & team chat)',
      ],
    },
    {
      title: 'Session & Lockout Security',
      desc: 'User sessions use signed JSON Web Tokens (JWT) with HTTP-only cookies, bcrypt password hashing, and 10-attempt lockout with email OTP verification.',
      icon: KeyRound,
      badge: 'Bcrypt + JWT + OTP',
      specs: [
        'Bcrypt salted password hashing (12 salt rounds)',
        '20-minute account lockout + email OTP after >10 failed passwords',
        'Protected API routes with automated authorization middleware',
      ],
    },
    {
      title: 'Workspace Data Isolation',
      desc: 'Your company data is isolated within your dedicated workspace boundary so employee records, tasks, and chats remain separated.',
      icon: Server,
      badge: 'Tenant Isolation',
      specs: [
        'Invite-based onboarding and admin approval workflows',
        'Strict allowlist-validated file uploads & authenticated serving',
        'Zero third-party tracking pixels or telemetry bloat',
      ],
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
            Workspace Security &amp; Access Control
          </h1>

          <p className="mt-5 text-base sm:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-3xl mx-auto leading-relaxed">
            HROS is engineered with practical access controls, workspace isolation, and timestamped audit logging to
            protect your organization&apos;s operational data.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/signup"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              <span>Deploy Secure Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/features/audit-logs"
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
            >
              <span>Inspect Audit Log Spec</span>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* 4 Security Pillars Grid */}
      <section className="py-14 sm:py-20 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 border-t border-[#C1E8FF]/60 dark:border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 max-w-6xl mx-auto">
          {securityPillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <motion.div
                key={p.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.06 }}
                className={`p-5 sm:p-8 lg:p-10 rounded-3xl space-y-5 transition-all hover:-translate-y-1 ${styles.glassPanel}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#2563EB]/15 text-[#2563EB] dark:text-[#C1E8FF] border border-[#2563EB]/30 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-3 py-1 rounded-full bg-[#C1E8FF]/40 dark:bg-white/5 border border-[#7DA0CA]/35 dark:border-white/10 text-[#052659] dark:text-[#C1E8FF]">
                    {p.badge}
                  </span>
                </div>

                <h2 className="text-2xl font-bold text-[#021024] dark:text-white">{p.title}</h2>
                <p className="text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">{p.desc}</p>

                <div className="pt-4 border-t border-[#C1E8FF]/40 dark:border-white/10 space-y-2.5">
                  {p.specs.map((s) => (
                    <div key={s} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]/90">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Compliance Callout Banner */}
      <section className="py-16 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className={`rounded-3xl p-8 sm:p-14 ${styles.glassPanelStrong}`}>
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">
            Full Audit Traceability for Your Team
          </h2>
          <p className="mt-3 text-[#1E4D7B] dark:text-[#7DA0CA] text-sm sm:text-base max-w-2xl mx-auto">
            Maintain clear operational accountability with zero manual paperwork. Deploy HROS today.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3.5">
            <Link
              href="/signup"
              className={`w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              Start Secure Workspace
            </Link>
            <Link
              href="/"
              className={`w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all ${styles.glassPanel}`}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    </LandingPageShell>
  );
}
