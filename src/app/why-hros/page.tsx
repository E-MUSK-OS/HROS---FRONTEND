'use client';

import React from 'react';
import Link from 'next/link';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Zap,
  ArrowRight,
  Sparkles,
  Layers,
  Cpu,
  Lock,
  Clock,
  DollarSign,
  Activity,
} from 'lucide-react';

export default function WhyHrosPage() {
  const comparisonItems = [
    {
      title: 'Unified Architecture',
      hros: 'Chat, Kanban tasks, leave requests, department org charts & audit logs all in 1 tab',
      others: '5+ disconnected tools (Slack, Jira, BambooHR, Spreadsheets) requiring constant switching',
    },
    {
      title: 'Message Data Sovereignty',
      hros: 'Soft-deleted messages preserved in sovereign audit database with exact millisecond timestamps',
      others: 'Deleted messages permanently lost or hidden behind expensive enterprise archiving fees',
    },
    {
      title: 'HR Leave Approvals',
      hros: 'Instant 30-second applications with one-click manager approvals & automated quota deductions',
      others: 'Clunky spreadsheet tracking, manual email exchanges, and frequent quota disputes',
    },
    {
      title: 'Real-Time Sync Latency',
      hros: 'Sub-20ms WebSocket streaming for direct messages, voice notes, and task column changes',
      others: 'Laggy page polling requiring manual browser reloads to see teammate updates',
    },
    {
      title: 'Role-Based Access Control',
      hros: 'Granular Super Admin, Company Admin, and Employee roles with delegated department managers',
      others: 'All-or-nothing admin permissions leading to security vulnerabilities and accidental overrides',
    },
    {
      title: 'License & Software Cost',
      hros: 'Single transparent platform replacing multiple recurring per-user SaaS licenses',
      others: 'License bloat with mounting costs from separate vendors ($12 Slack + $15 Jira + $10 HR tool/user/mo)',
    },
  ];

  const pillars = [
    {
      code: 'PILLAR 01 // DISCOVERY-FIRST',
      title: 'Problem-First Architecture',
      desc: 'We never add bloated features for technology hype. HROS is precision-engineered to address the specific day-to-day coordination friction modern organizations face.',
      icon: Zap,
    },
    {
      code: 'PILLAR 02 // REAL-TIME SPEED',
      title: 'Sub-20ms Real-Time Sync',
      desc: 'No manual page refreshes. Our persistent WebSocket streaming architecture ensures team chats, task column changes, and leave updates appear instantly on all screens.',
      icon: Activity,
    },
    {
      code: 'PILLAR 03 // DELEGATED RBAC',
      title: 'Granular Access Governance',
      desc: 'Strict role separation between Super Administrators, Company Administrators, and Employees protects administrative capabilities while empowering team leads.',
      icon: Lock,
    },
    {
      code: 'PILLAR 04 // DATA SOVEREIGNTY',
      title: 'Complete Audit Ownership',
      desc: 'Your organizational data is sovereign. Immutable audit trails, encrypted session tokens, and zero data leakage ensure enterprise compliance at every scale.',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-20 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6 shadow-sm">
          <Sparkles className="w-3.5 h-3.5" />
          <span>The Modern Advantage</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          Why Agile Teams Are Switching to HROS
        </h1>

        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Eliminate context switching and license bloat by replacing a patchwork of disconnected applications with one sovereign workplace operating system.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Link
            href="/signup"
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
          >
            <span>Get Started Free</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/features"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-all"
          >
            <span>View All Features</span>
          </Link>
        </div>
      </section>

      {/* 4 Engineering Pillars */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 border-t border-slate-800/80">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Engineering Philosophy</span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-black text-white">4 Pillars of HROS Architecture</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.code}
                className="p-7 rounded-3xl bg-slate-900/50 border border-slate-800 flex flex-col justify-between hover:border-blue-500/40 transition-all"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center mb-5">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-400 block mb-2">
                    {p.code}
                  </span>
                  <h3 className="text-lg font-bold text-white mb-2">{p.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{p.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Comparison Table Section */}
      <section className="relative z-10 py-16 w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 border-t border-slate-800/80">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Side-By-Side Evaluation</span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-black text-white">HROS vs. Legacy Fragmented Tools</h2>
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/50 shadow-2xl">
          <div className="grid grid-cols-12 bg-slate-950 p-5 sm:p-6 border-b border-slate-800 text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-400">
            <div className="col-span-3">Capability Area</div>
            <div className="col-span-5 text-blue-400 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-400" />
              <span>HROS Unified Platform</span>
            </div>
            <div className="col-span-4 text-slate-400">Fragmented Legacy Subscriptions</div>
          </div>

          <div className="divide-y divide-slate-800/80">
            {comparisonItems.map((c, i) => (
              <div key={i} className="grid grid-cols-12 p-5 sm:p-6 text-sm items-center hover:bg-slate-900/80 transition-colors">
                <div className="col-span-3 font-semibold text-white">{c.title}</div>
                <div className="col-span-5 text-slate-50 dark:text-blue-200 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="leading-relaxed font-medium">{c.hros}</span>
                </div>
                <div className="col-span-4 text-slate-400 flex items-start gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{c.others}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="md:hidden space-y-4">
          {comparisonItems.map((c, i) => (
            <div key={i} className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
              <h4 className="text-sm font-bold text-white border-b border-slate-800 pb-2">{c.title}</h4>
              <div className="p-3.5 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-50 dark:text-blue-200 font-medium leading-relaxed">{c.hros}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
                <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-400 leading-relaxed">{c.others}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        <div className="rounded-3xl p-8 sm:p-14 bg-slate-900 dark:bg-gradient-to-r dark:from-blue-950/60 dark:via-slate-900 dark:to-indigo-950/60 border border-slate-800 dark:border-blue-500/30 shadow-sm dark:shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">Join Forward-Thinking Teams on HROS</h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Experience the clarity of a unified workspace. Start your organization account in 60 seconds.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3 sm:gap-4">
            <Link
              href="/signup"
              className="btn-primary w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
            >
              Start Free Workspace
            </Link>
            <Link
              href="/"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-semibold text-sm text-slate-300 hover:text-slate-50 bg-slate-850 hover:bg-slate-800 border border-slate-800 transition-all"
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
