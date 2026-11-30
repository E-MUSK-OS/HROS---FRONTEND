'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import {
  Layers,
  Users,
  CheckCircle2,
  Lock,
  ArrowRight,
  Sparkles,
  Building2,
  UserCheck,
  UserPlus,
  Shield,
  Activity,
  Calendar,
  MessageSquare,
  Kanban,
  Check,
} from 'lucide-react';

export default function WorkspacesPage() {
  const [activeTab, setActiveTab] = useState<'onboarding' | 'hierarchy' | 'collaboration' | 'governance'>('onboarding');

  const workspacePillars = [
    {
      id: 'onboarding' as const,
      title: '60-Second Onboarding',
      desc: 'Create an organization workspace instantly. Configure organization name, branding colors, and department divisions with zero credit card.',
      icon: Building2,
      highlights: [
        'Instant unique organization workspace identifier',
        'Custom department divisions (Engineering, Design, Operations, Sales)',
        'Shareable workspace invitation links and organization codes',
        'Automatic profile creation upon email verification',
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
        'Centralized employee directory with online status indicators',
        'Zero privilege escalation with strict backend authorization checks',
      ],
    },
    {
      id: 'collaboration' as const,
      title: 'Unified Team Collaboration',
      desc: 'All communications, project tasks, and time-off coordination live in one unified workspace with zero context switching.',
      icon: MessageSquare,
      highlights: [
        'WhatsApp-grade team chat with audio voice notes and media drops',
        'Interactive drag-and-drop Kanban task pipelines with priority tags',
        'Automated leave requests with instant manager push alerts',
        'Company broadcast pinboard with read receipts and expiration dates',
      ],
    },
    {
      id: 'governance' as const,
      title: 'Enterprise Data Sovereignty',
      desc: 'Guarantee data ownership. Every sensitive action, deletion, and permission assignment is captured in an immutable audit trail.',
      icon: Shield,
      highlights: [
        'Soft-deleted messages preserved with timestamps in audit database',
        'Role promotion and permission override audit logs',
        'Searchable security compliance explorer with forensic attribution',
        'Encrypted session tokens with bcrypt password hashing',
      ],
    },
  ];

  const activePillar = workspacePillars.find((p) => p.id === activeTab) || workspacePillars[0];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-20 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6 shadow-sm">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Workplace Operating Architecture</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          One Unified Workspace for Your Entire Organization
        </h1>

        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Say goodbye to fragmented toolchains. HROS provides a sovereign, collaborative environment where every employee, manager, and administrator works in complete harmony.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Link
            href="/signup"
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
          >
            <span>Create Workspace Account</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/join-workspace"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-all"
          >
            <span>Join Existing Workspace</span>
          </Link>
        </div>
      </section>

      {/* Interactive Workspace Pillar Selector */}
      <section className="relative z-10 py-16 w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 border-t border-slate-800/80">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Core Infrastructure</span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-black text-white">How HROS Workspaces Operate</h2>
        </div>

        {/* 4 Interactive Selector Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8">
          {workspacePillars.map((p) => {
            const Icon = p.icon;
            const isActive = activeTab === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveTab(p.id)}
                className={`p-4 sm:p-5 rounded-2xl border text-left transition-all ${
                  isActive
                    ? 'bg-blue-600/20 border-blue-500 text-slate-50 shadow-lg shadow-blue-900/30 -translate-y-1'
                    : 'bg-slate-900/50 border-slate-800 text-slate-300 hover:bg-slate-900 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2.5 rounded-xl ${isActive ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  {isActive && <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />}
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white">{p.title}</h3>
              </button>
            );
          })}
        </div>

        {/* Detailed Active Workspace View */}
        <div className="p-6 sm:p-10 rounded-3xl bg-slate-900/60 border border-slate-800 shadow-2xl">
          <div className="w-full space-y-6">
            <div>
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-blue-400 block mb-1">
                WORKSPACE OPERATIONAL SPECIFICATION
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-white">{activePillar.title}</h3>
              <p className="text-sm sm:text-base text-slate-300 mt-2 leading-relaxed">{activePillar.desc}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-800/80">
              {activePillar.highlights.map((h, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-300 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{h}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        <div className="rounded-3xl p-8 sm:p-14 bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/60 border border-blue-500/30 shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">Deploy Your Workspace Today</h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Zero setup fees. Deploy your workspace in 60 seconds and experience unified workplace collaboration.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href="/signup"
              className="btn-primary px-8 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
            >
              Start Free Workspace
            </Link>
            <Link
              href="/login"
              className="px-8 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-all"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
