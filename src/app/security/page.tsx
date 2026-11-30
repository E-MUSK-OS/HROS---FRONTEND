'use client';

import React from 'react';
import Link from 'next/link';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import {
  ShieldCheck,
  Lock,
  Eye,
  KeyRound,
  FileCheck,
  Server,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';

export default function SecurityPage() {
  const securityPillars = [
    {
      title: 'Sovereign Audit Trail',
      desc: 'Every sensitive operation is intercepted and committed to an append-only audit database in real time. Deletions, role escalations, and leave approvals remain permanently verifiable.',
      icon: ShieldCheck,
      badge: 'Tamper-Proof Storage',
      specs: [
        'Soft-deleted messages retain author ID, timestamp & original text',
        'Append-only database design strictly prevents log erasing',
        'Exportable audit records formatted for compliance audits',
      ],
    },
    {
      title: 'Granular Role-Based Access Control',
      desc: 'Least-privilege authorization strictly enforced across three distinct organizational tiers. Standard users and managers cannot access administrative controls.',
      icon: Lock,
      badge: 'Zero Privilege Escalation',
      specs: [
        'Super Admin (Sovereign master oversight and audit review)',
        'Company Admin (Workspace setup, department manager designations)',
        'Employee (Task workflows, leave applications & team chat)',
      ],
    },
    {
      title: 'Cryptographic Session Security',
      desc: 'All user sessions use industry-standard encrypted JSON Web Tokens (JWT) with secure HTTP-only cookies and bcrypt password hashing.',
      icon: KeyRound,
      badge: 'AES-256 / Bcrypt',
      specs: [
        'Bcrypt salted password hashing with work factor 10',
        'Secure token expiry and automatic invalidation on logout',
        'Protected API routes with automated authorization middleware',
      ],
    },
    {
      title: 'Data Sovereignty & Isolation',
      desc: 'Your company data is isolated within your dedicated workspace. Organization data is never aggregated, sold, or shared with third-party tracking services.',
      icon: Server,
      badge: '100% Client Sovereignty',
      specs: [
        'Organization code verification for team onboarding',
        'Zero third-party tracking pixels or telemetry bloat',
        'Full database backup and disaster recovery capabilities',
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-20 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6 shadow-sm">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Enterprise Governance</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          Sovereign Security & Cryptographic Compliance
        </h1>

        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          HROS is engineered with zero-compromise security architecture. From permanent audit preservation to granular RBAC enforcement, your company data is strictly defended against tampering.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Link
            href="/signup"
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
          >
            <span>Deploy Secure Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/features/audit-logs"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-all"
          >
            <span>Inspect Audit Log Spec ↗</span>
          </Link>
        </div>
      </section>

      {/* 4 Security Pillars Grid */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 border-t border-slate-800/80">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-6xl mx-auto">
          {securityPillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="p-8 sm:p-10 rounded-3xl bg-slate-900/50 border border-slate-800 hover:border-blue-500/40 transition-all space-y-5"
              >
                <div className="flex items-center justify-between">
                  <div className="w-13 h-13 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                    {p.badge}
                  </span>
                </div>

                <h3 className="text-2xl font-bold text-white">{p.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{p.desc}</p>

                <div className="pt-4 border-t border-slate-800/80 space-y-2">
                  {p.specs.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs sm:text-sm text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compliance Callout Banner */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        <div className="rounded-3xl p-8 sm:p-14 bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/60 border border-blue-500/30 shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">Full Audit Traceability for Your Team</h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Maintain complete operational compliance with zero manual paperwork. Deploy HROS today.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href="/signup"
              className="btn-primary px-8 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
            >
              Start Secure Workspace
            </Link>
            <Link
              href="/"
              className="px-8 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-all"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
