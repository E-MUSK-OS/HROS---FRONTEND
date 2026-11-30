'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import {
  MessageSquare,
  Kanban,
  Calendar,
  Users,
  Bell,
  ShieldCheck,
  Zap,
  Clock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Lock,
  ExternalLink,
  Layers,
  Smile,
  Mic,
  Paperclip,
} from 'lucide-react';

export default function FeaturesPage() {
  const { user } = useAuth();
  const features = [
    {
      title: 'WhatsApp-Grade Team Chat',
      slug: 'chat',
      badge: 'Real-Time Messaging',
      desc: 'Sub-20ms WebSocket streaming conversations, 1-on-1 direct messaging, department channels, audio voice notes, and sovereign message soft-deletion compliance.',
      icon: MessageSquare,
      gradient: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/30',
      highlights: ['Audio voice recordings with instant playback', 'Drag-and-drop media & sprint asset sharing', 'Audit-preserved soft-deletions for compliance'],
      metrics: '< 20ms delivery latency',
    },
    {
      title: 'Interactive Kanban Boards',
      slug: 'tasks',
      badge: 'Agile Task Pipeline',
      desc: 'Visualize team velocity with responsive drag-and-drop task pipelines, multi-tier priority badges, milestone deadlines, and real-time team progress.',
      icon: Kanban,
      gradient: 'from-indigo-500/20 to-purple-500/20 text-indigo-400 border-indigo-500/30',
      highlights: ['Fluid drag-and-drop column transitions', 'Assignee workload balancing & notifications', 'Subtask checklist milestones with live progress'],
      metrics: '3.5x faster task velocity',
    },
    {
      title: 'Automated Leave & Time-Off',
      slug: 'leaves',
      badge: 'HR Automation',
      desc: 'Frictionless leave applications with instant manager approval workflows, department absence calendar, and automated quota balances.',
      icon: Calendar,
      gradient: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
      highlights: ['30-second multi-tier leave requests', 'One-click manager approvals with notifications', 'Automated quota balance deductions & holiday sync'],
      metrics: '10x faster leave approvals',
    },
    {
      title: 'Department & Org Hierarchy',
      slug: 'departments',
      badge: 'Governance Structure',
      desc: 'Structured organization charts, department manager assignments, granular Role-Based Access Control (RBAC), and centralized employee directories.',
      icon: Users,
      gradient: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
      highlights: ['Department manager delegation powers', 'Strict Super Admin / Admin / Member boundaries', 'Centralized employee directory & profiles'],
      metrics: '100% RBAC security enforcement',
    },
    {
      title: 'Company Broadcasts & Pinboard',
      slug: 'announcements',
      badge: 'Internal Communications',
      desc: 'Never miss vital company updates. Publish announcements with priority banners, expiry schedules, and read confirmation tracking.',
      icon: Bell,
      gradient: 'from-rose-500/20 to-pink-500/20 text-rose-400 border-rose-500/30',
      highlights: ['Priority alert banners on all dashboard views', 'Read confirmation receipt tracking', 'Department-targeted broadcast notifications'],
      metrics: '100% organization reach',
    },
    {
      title: 'Sovereign Audit Trail & Logs',
      slug: 'audit-logs',
      badge: 'Enterprise Security',
      desc: 'Enterprise-grade compliance. Track every message deletion, role escalation, task change, and administrative action with immutable logs.',
      icon: ShieldCheck,
      gradient: 'from-sky-500/20 to-blue-500/20 text-sky-400 border-sky-500/30',
      highlights: ['Permanent deletion preservation with timestamps', 'Role promotion and privilege escalation logs', 'Searchable forensic compliance explorer'],
      metrics: 'Cryptographically immutable store',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-20 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6 shadow-sm">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Enterprise Architecture</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          Engineered Capabilities for Modern Workplace Operations
        </h1>

        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Every capability in HROS is purpose-built to eliminate context switching, accelerate team velocity, and maintain immutable compliance across your entire organization.
        </p>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Link
            href="/signup"
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
          >
            <span>Start Free Workspace</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/workspaces"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-all"
          >
            <span>Explore Workspaces</span>
          </Link>
        </div>
      </section>

      {/* 6 Capabilities Cards Grid */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 border-t border-slate-800/80">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="group relative p-7 sm:p-8 rounded-3xl bg-slate-900/50 border border-slate-800 hover:border-blue-500/50 hover:bg-slate-900/80 transition-all duration-300 hover:shadow-2xl hover:shadow-blue-950/40 hover:-translate-y-1.5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className={`p-3.5 rounded-2xl bg-gradient-to-br border ${f.gradient}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400 px-3 py-1 rounded-full bg-slate-800/80 border border-slate-700/60">
                      {f.badge}
                    </span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-white group-hover:text-blue-300 transition-colors">
                    {f.title}
                  </h3>
                  <p className="mt-3 text-sm text-slate-400 leading-relaxed">{f.desc}</p>

                  <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-2.5">
                    {f.highlights.map((h, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs sm:text-sm text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800/60 flex items-center justify-between">
                  <span className="text-[11px] font-mono font-semibold text-emerald-400">
                    {f.metrics}
                  </span>
                  <Link
                    href={user ? `/features/${f.slug}` : `/login?redirect=/features/${f.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-400 hover:text-slate-50 transition-colors"
                  >
                    <span>Open Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        <div className="rounded-3xl p-8 sm:p-14 bg-gradient-to-r from-blue-950/60 via-slate-900 to-indigo-950/60 border border-blue-500/30 shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">Experience HROS with Your Team</h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Zero setup fees. Deploy your workspace in 60 seconds and experience unified workplace collaboration.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              href="/signup"
              className="btn-primary px-8 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
            >
              Create Account Free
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
