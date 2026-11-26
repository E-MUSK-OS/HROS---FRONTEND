'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { APP_NAME } from '@/config/app';
import {
  MessageSquare,
  Kanban,
  Calendar,
  Users,
  ShieldCheck,
  Bell,
  ArrowRight,
  CheckCircle2,
  Lock,
  Zap,
  Clock,
  Sparkles,
  ChevronDown,
  UserPlus,
  LogIn,
  Layers,
  Cpu,
  Activity,
  Check,
  ExternalLink,
} from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();
  const [activeTopology, setActiveTopology] = useState<'chat' | 'kanban' | 'leaves' | 'security'>('chat');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  // 4 Topologies matching interactive Solution Topology working
  const topologies = [
    {
      id: 'chat' as const,
      title: 'Real-Time Team Chat Platform',
      tagline: 'WhatsApp-grade WebSocket streaming, voice notes & preserved soft-deletions',
      icon: MessageSquare,
      scopeTitle: 'WhatsApp-Grade Team Collaboration Suite',
      scopeDesc: 'Engineered for sub-20ms message delivery across mobile and desktop. Includes real-time typing indicators, audio voice notes, drag-and-drop media sharing, and cryptographically verified audit-grade soft-deletions.',
      architecture: 'Next.js App Router + WebSocket Engine + PostgreSQL',
      performance: '< 20ms WebSocket Latency & Zero Layout Shift',
      featureSlug: 'chat',
      deliverables: [
        'Persistent WebSocket bidirectional channels & direct messaging',
        'Audio voice note recording, instant playback & attachment pipeline',
        'Sovereign soft-delete preservation with immutable audit logging',
        'Typing indicators, message quotes & emoji reaction bars',
      ],
      coreTools: ['Next.js 14', 'TypeScript', 'WebSocket', 'PostgreSQL', 'Tailwind CSS'],
    },
    {
      id: 'kanban' as const,
      title: 'Kanban Sprint & Task Pipeline',
      tagline: 'Tactile drag-and-drop task pipelines, workload balancing & sprint velocity',
      icon: Kanban,
      scopeTitle: 'Interactive Agile Kanban Sprint Platform',
      scopeDesc: 'Designed to eliminate operational friction and missed deadlines. Move sprint items across fluid drag-and-drop columns, assign multi-tier priority badges, balance team workload, and track subtask milestone checklists.',
      architecture: 'Next.js Client State + Optimistic UI + PostgreSQL DB',
      performance: '3.5x Faster Task Turnaround & Zero UI Lag',
      featureSlug: 'tasks',
      deliverables: [
        'Fluid drag-and-drop task movement with optimistic UI persistence',
        'Urgent, High, Medium, Low priority tagging with deadline countdowns',
        'Assignee workload balancing with real-time notification alerts',
        'Interactive subtask checklist milestones with live progress tracking',
      ],
      coreTools: ['React DnD', 'Zustand', 'TypeScript', 'Tailwind CSS', 'PostgreSQL'],
    },
    {
      id: 'leaves' as const,
      title: 'Automated HR Leave & Time-Off',
      tagline: 'Frictionless leave applications with one-click manager approval workflows',
      icon: Calendar,
      scopeTitle: 'Automated HR Leave & Attendance Governance',
      scopeDesc: 'Replace messy spreadsheets with an automated time-off engine. Employees submit 30-second requests, designated department managers receive instant alerts for one-click approval, and balances update automatically.',
      architecture: 'Event-Driven Workflow Automation + Quota Calculation Engine',
      performance: '10x Faster Leave Resolutions & Zero Quota Errors',
      featureSlug: 'leaves',
      deliverables: [
        '30-second leave applications with multi-tier quota types',
        'One-click manager approval & decline workflows with instant push alerts',
        'Real-time automated quota deduction excluding holidays & weekends',
        'Team absence heatmap calendar to coordinate sprint release dates',
      ],
      coreTools: ['Event Pipeline', 'TypeScript', 'PostgreSQL', 'Automated Quotas', 'Next.js'],
    },
    {
      id: 'security' as const,
      title: 'Enterprise RBAC & Sovereign Audit',
      tagline: 'Role-Based Access Control, department org hierarchy & immutable logs',
      icon: ShieldCheck,
      scopeTitle: 'Sovereign Compliance & Enterprise Governance Hub',
      scopeDesc: 'Enforce strict organizational boundaries. Map multi-tier department hierarchies, designate managers with delegated oversight, and maintain an immutable, tamper-evident audit trail of every system action.',
      architecture: 'Granular Role-Based Access Control (RBAC) + Append-Only Audit DB',
      performance: '100% Cryptographic Integrity & SOC 2 Readiness',
      featureSlug: 'audit-logs',
      deliverables: [
        'Multi-tier RBAC hierarchy (Super Admin, Company Admin, Employee)',
        'Department manager delegation for task pipelines & leave approvals',
        'Append-only immutable audit trail recording every deletion & escalation',
        'Searchable security compliance explorer with full forensic attribution',
      ],
      coreTools: ['RBAC Engine', 'Audit DB', 'AES-256 Tokens', 'Session Guard', 'PostgreSQL'],
    },
  ];

  const activeScope = topologies.find((t) => t.id === activeTopology) || topologies[0];

  // 6 Core Capabilities
  const capabilities = [
    {
      num: '01',
      title: 'WhatsApp-Grade Team Chat',
      desc: 'Real-time WebSocket conversations, voice notes, rich media, emoji reactions, and audit-grade message deletion compliance.',
      icon: MessageSquare,
      standards: ['Sub-20ms WebSocket Latency', 'Sovereign Audit Deletions Preserved'],
      tech: ['Next.js 14', 'TypeScript', 'WebSocket', 'PostgreSQL'],
      href: '/features/chat',
      badge: 'Collaboration',
    },
    {
      num: '02',
      title: 'Interactive Kanban Boards',
      desc: 'Visualize team velocity with drag-and-drop task pipelines, priority tagging, milestone deadlines, and real-time team progress.',
      icon: Kanban,
      standards: ['Fluid Drag-and-Drop Pipelines', 'Assignee Workload Balancing'],
      tech: ['React DnD', 'Zustand', 'TypeScript', 'PostgreSQL'],
      href: '/features/tasks',
      badge: 'Productivity',
    },
    {
      num: '03',
      title: 'Automated Leave & Time-Off',
      desc: 'Frictionless leave applications with instant manager approval workflows, team absence calendar, and automated quota balances.',
      icon: Calendar,
      standards: ['30-Second Applications', 'One-Click Manager Approvals'],
      tech: ['Event Triggers', 'Quota Engine', 'Next.js', 'PostgreSQL'],
      href: '/features/leaves',
      badge: 'HR Operations',
    },
    {
      num: '04',
      title: 'Department & Org Hierarchy',
      desc: 'Structured organization charts, department manager assignments, granular Role-Based Access Control (RBAC), and team directories.',
      icon: Users,
      standards: ['Multi-Tier RBAC Boundaries', 'Manager Approval Delegations'],
      tech: ['RBAC Engine', 'Org Tree', 'TypeScript', 'PostgreSQL'],
      href: '/features/departments',
      badge: 'Governance',
    },
    {
      num: '05',
      title: 'Company Broadcasts & Pinboard',
      desc: 'Never miss vital company updates. Publish announcements with priority banners, expiry schedules, and read receipt metrics.',
      icon: Bell,
      standards: ['Priority Alert Banners', 'Read Confirmation Tracking'],
      tech: ['Push Alerts', 'Rich Media', 'Next.js', 'PostgreSQL'],
      href: '/features/announcements',
      badge: 'Broadcasts',
    },
    {
      num: '06',
      title: 'Sovereign Audit Trail & Logs',
      desc: 'Enterprise-grade compliance. Track every message deletion, role escalation, task change, and administrative action with immutable logs.',
      icon: ShieldCheck,
      standards: ['Cryptographically Immutable Logs', 'Full Forensic Event Attribution'],
      tech: ['Audit DB', 'Append-Only', 'AES-256', 'PostgreSQL'],
      href: '/features/audit-logs',
      badge: 'Compliance',
    },
  ];

  // 3 Operational Bottlenecks
  const bottlenecks = [
    {
      num: '01',
      tag: 'Repetitive human workflows',
      title: 'Manual Leave Tracking & Spreadsheets',
      friction: 'Teams spending countless hours chasing managers across email threads, manually reconciling leave spreadsheets, and facing disputes over remaining quotas.',
      solution: 'We engineer an automated leave lifecycle with multi-tier one-click manager approvals, real-time balance calculations, and automatic public holiday deduction.',
    },
    {
      num: '02',
      tag: 'Disconnected communication silos',
      title: 'Scattered Chats & Lost Sprint Context',
      friction: 'Critical project deliverables and team conversations scattered across consumer messaging apps without security boundaries, file management, or task links.',
      solution: 'WhatsApp-grade ultra-low latency WebSocket streaming with department-gated channels, one-click voice notes, rich media drop, and audit-grade deletion preservation.',
    },
    {
      num: '03',
      tag: 'Missing compliance & audit blindspots',
      title: 'Untracked Overrides & Tampered Logs',
      friction: 'Organizations unable to verify who modified tasks, granted admin privileges, or deleted messages, creating major security vulnerabilities during compliance audits.',
      solution: 'A sovereign append-only audit trail capturing every sensitive event with exact millisecond timestamps, actor IDs, and immutable original content preservation.',
    },
  ];

  // 4 Execution Phases
  const processSteps = [
    {
      step: '01',
      phase: 'PHASE 01 // REGISTRATION',
      time: 'Instant (60s)',
      title: 'Create Your Workspace',
      desc: 'Register your organization name, branding colors, and core department structure in under a minute with zero upfront credit card requirement.',
    },
    {
      step: '02',
      phase: 'PHASE 02 // CONFIGURATION',
      time: 'Day 1',
      title: 'Configure Departments & Quotas',
      desc: 'Map operational departments (Engineering, Design, Marketing, Sales), designate department managers, and configure customized leave allowances.',
    },
    {
      step: '03',
      phase: 'PHASE 03 // ONBOARDING',
      time: 'Day 2',
      title: 'Invite Team & Assign Roles',
      desc: 'Send invite links or workspace organization codes to onboard employees directly into their pre-assigned departments and permissions.',
    },
    {
      step: '04',
      phase: 'PHASE 04 // EXECUTION',
      time: 'Ongoing Scale',
      title: 'Collaborate, Ship & Track',
      desc: 'Communicate via WhatsApp-grade live chat, track deliverables on Kanban boards, and approve leaves effortlessly with complete audit preservation.',
    },
  ];

  const faqs = [
    {
      q: 'What is HROS and how does it replace multiple SaaS subscriptions?',
      a: 'HROS (Human Resources & Operations Operating System) is an all-in-one platform developed by Netu Techno that unifies team chat, visual Kanban project boards, leave management, department org charts, and sovereign audit logging. Instead of paying for Slack, Jira, BambooHR, and spreadsheets separately, HROS provides a single cohesive workspace.',
    },
    {
      q: 'How does message deletion work in HROS Chat?',
      a: 'When an employee deletes a message, other members see "This message was deleted" with a soft-delete indicator. Super Administrators can review the immutable event in the sovereign audit log with original content, author identity, and timestamps intact for enterprise compliance.',
    },
    {
      q: 'Can department managers approve leaves for their own team members?',
      a: 'Yes! HROS includes delegated manager permissions. Department managers receive real-time notifications when a team member applies for leave and can approve or decline with a single click, automatically deducting from the employee’s balance.',
    },
    {
      q: 'Is HROS fully responsive across mobile, tablet, and desktop devices?',
      a: 'Yes. Every module—including the real-time chat, Kanban boards, leave calendar, and employee directory—is designed with responsive layouts and touch-friendly controls.',
    },
    {
      q: 'How secure is our company data on HROS?',
      a: 'HROS implements strict Role-Based Access Control (RBAC), encrypted JWT session handling, and append-only audit trail logging. Standard members and administrators cannot alter historical audit records or escalate unauthorized privileges.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      {/* Background Ambient Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[1000px] h-[550px] bg-blue-600/12 blur-[150px] rounded-full" />
        <div className="absolute top-1/3 -left-40 w-[600px] h-[600px] bg-indigo-600/10 blur-[150px] rounded-full" />
        <div className="absolute bottom-10 right-0 w-[500px] h-[500px] bg-cyan-600/10 blur-[130px] rounded-full" />
      </div>

      <PublicHeader />

      {/* =========================================================================
          HERO SECTION (Dark Glassmorphic Theme)
          ========================================================================= */}
      <section className="relative z-10 pt-16 pb-20 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        {/* Top Announcement Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-blue-500/30 text-xs font-semibold text-slate-300 shadow-inner shadow-blue-500/10 mb-6">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-blue-400 font-bold uppercase tracking-wider text-[11px]">HROS v2.4</span>
          <span className="text-slate-600">•</span>
          <span>Premier Workplace OS & HR Operations Platform</span>
        </div>

        {/* Main Headline */}
        <h1 className="text-3xl sm:text-5xl lg:text-7xl font-black text-white tracking-tight max-w-6xl mx-auto leading-tight">
          The Unified Operating System for{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 dark:from-blue-400 dark:via-sky-300 dark:to-indigo-400 block sm:inline">
            Modern Teams & Agile HR
          </span>
        </h1>

        {/* Subtitle */}
        <p className="mt-5 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Eliminate operational software bottlenecks and replace fragmented tools. Real-time WhatsApp-grade team chat,
          visual Kanban sprint boards, automated leave management, department org hierarchy, and sovereign audit compliance
          in one cohesive platform.
        </p>

        {/* Primary Action Buttons */}
        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md sm:max-w-none mx-auto">
          <Link
            href="/signup"
            className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-sm sm:text-base text-white bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
          >
            <span>Create Workspace Free</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-semibold text-sm sm:text-base text-slate-200 bg-slate-900/90 hover:bg-slate-800 border border-slate-700 transition-all shadow-md"
          >
            <LogIn className="w-4 h-4 text-blue-400" />
            <span>Sign In to Existing Workspace</span>
          </Link>
        </div>

        {/* Trust Standards Strip */}
        <div className="mt-10 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-x-6 sm:gap-x-8 gap-y-3 text-xs sm:text-sm text-slate-400 font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>No Credit Card Required</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>60-Second Instant Setup</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Role-Based Access Control</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Cryptographic Audit Trail</span>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 2: OPERATIONAL BOTTLENECKS SOLVED (Dark Glassmorphic Theme)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950/70 border-t border-slate-800/80">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider text-blue-400 bg-blue-500/10 border border-blue-500/20 mb-4">
              <span>Operational Bottlenecks Solved</span>
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              Remove the Bottlenecks That Slow Your Organization Down
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
              Most workplace friction stems from manual operational work, siloed communication tools, or unverified admin overrides. HROS engineers practical solutions for each.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {bottlenecks.map((b) => (
              <div
                key={b.num}
                className="p-8 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col justify-between hover:border-slate-700 transition-all shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2.5 py-1 rounded-full">
                      BOTTLENECK {b.num}
                    </span>
                    <span className="text-xs text-slate-500 font-mono">{b.tag}</span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">{b.title}</h3>
                  <div className="mb-4 p-4 rounded-2xl bg-slate-850 border border-rose-500/20">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block mb-1">
                      Operational Friction:
                    </span>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{b.friction}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-850 border border-blue-500/20">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block mb-1">
                      Engineered Architecture:
                    </span>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{b.solution}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 3: CORE CAPABILITIES GRID (HROS Dark Theme)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950 border-t border-slate-800/80">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 mb-4">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Core Workplace Capabilities</span>
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              Enterprise Modules Built for High-Velocity Teams
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
              Every tool your organization needs to coordinate tasks, chat in real-time, and administer HR operations with zero compromise on data security.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {capabilities.map((c) => {
              const Icon = c.icon;
              return (
                <div
                  key={c.num}
                  className="p-8 rounded-3xl bg-slate-900 border border-slate-800 hover:border-blue-500/50 transition-all duration-300 flex flex-col justify-between group shadow-sm hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-600/15 border border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400 shadow-xs group-hover:scale-105 transition-transform">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 bg-slate-850 border border-slate-800 px-2.5 py-1 rounded-full">
                        CAPABILITY {c.num}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-white mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-300 transition-colors">
                      {c.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed mb-6">{c.desc}</p>

                    <div className="mb-6 p-4 rounded-2xl bg-slate-850 border border-slate-800 space-y-2">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
                        Engineering Standards:
                      </span>
                      {c.standards.map((s, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-xs sm:text-sm text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          <span>{s}</span>
                        </div>
                      ))}
                    </div>

                    <div>
                      <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 block mb-2">
                        Core Technologies:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {c.tech.map((t) => (
                          <span
                            key={t}
                            className="text-[11px] font-mono text-slate-300 bg-slate-850 border border-slate-800 px-2.5 py-0.5 rounded-md"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 4: INTERACTIVE SOLUTION TOPOLOGY (Dark Theme Working)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950/80 border-t border-slate-800/80">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-mono font-bold uppercase tracking-wider text-blue-400 bg-blue-500/10 border border-blue-500/20 mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
              <span>Interactive Architectural Scoping</span>
            </div>
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              Explore Solution Topology For Your Requirements
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed font-normal">
              Select an operational module below to preview recommended architecture topology, performance metrics, and verified deliverables.
            </p>
          </div>

          <div className="rounded-3xl p-6 sm:p-10 lg:p-12 bg-slate-900 border border-slate-800 shadow-lg relative">
            {/* 4 Interactive Selector Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
              {topologies.map((t) => {
                const Icon = t.icon;
                const isActive = activeTopology === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTopology(t.id)}
                    className={`p-5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-600/20 border-blue-500 shadow-xl shadow-blue-500/15 dark:shadow-blue-900/40 -translate-y-1'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:bg-slate-900 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          isActive ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        <Icon className={`w-5 h-5 ${isActive ? '!text-white' : ''}`} />
                      </div>
                      {isActive && <span className="w-2 h-2 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" />}
                    </div>
                    <div>
                      <h4 className={`text-base font-bold tracking-tight ${isActive ? 'text-slate-50' : 'text-slate-200'}`}>
                        {t.title}
                      </h4>
                      <p className={`text-xs mt-1 leading-snug ${isActive ? 'text-blue-700 dark:text-blue-200' : 'text-slate-400'}`}>
                        {t.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Specification View */}
            <div className="p-6 sm:p-8 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-inner">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Left Column: Scope Details */}
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-blue-400" />
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-blue-400">
                        ENGINEERED SCOPE SPECIFICATION
                      </span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      {activeScope.scopeTitle}
                    </h3>
                    <p className="text-sm text-slate-300 mt-2 leading-relaxed">{activeScope.scopeDesc}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-blue-400 uppercase tracking-wider mb-1">
                        <Cpu className="w-3.5 h-3.5" />
                        <span>Recommended Architecture:</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-200">{activeScope.architecture}</div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-blue-400 uppercase tracking-wider mb-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Performance Benchmark:</span>
                      </div>
                      <div className="text-sm font-semibold text-slate-200">{activeScope.performance}</div>
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 block mb-3">
                      Verified Deliverables Included:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeScope.deliverables.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right Column: Technology Blueprint */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl bg-slate-900 text-white p-7 space-y-6 border border-slate-800 shadow-xl">
                    <div>
                      <span className="text-[11px] font-mono text-blue-400 uppercase tracking-wider block mb-1">
                        TECHNOLOGY BLUEPRINT
                      </span>
                      <h4 className="text-lg font-bold text-white tracking-tight">Ready For Workspace Deployment</h4>
                      <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
                        Instant deployment with complete Role-Based Access Control, automated leave approval workflows, and sovereign audit retention.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[11px] font-mono text-slate-400 block">Core Tooling:</span>
                      <div className="flex flex-wrap gap-2">
                        {activeScope.coreTools.map((tool) => (
                          <span
                            key={tool}
                            className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-xs font-mono text-blue-600 dark:text-blue-300"
                          >
                            {tool}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800">
                      <Link
                        href={user ? `/features/${activeScope.featureSlug}` : `/login?redirect=/features/${activeScope.featureSlug}`}
                        className="btn-primary inline-flex items-center justify-center w-full px-5 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-600/30 hover:scale-[1.01] active:scale-98 transition-all gap-2"
                      >
                        <span>Open Detailed Specification ↗</span>
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 5: 4-STEP PROCESS (Dark Theme)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950 border-t border-slate-800/80">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Execution Methodology</span>
            <h2 className="mt-2 text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
              A Clear Process From Setup to Scale
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
              Software projects fail when assumptions replace clear engineering specifications. Our structured framework ensures complete predictability.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {processSteps.map((ps) => (
              <div
                key={ps.step}
                className="p-7 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/25 flex items-center justify-center font-mono font-bold text-sm">
                      {ps.step}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-slate-500 uppercase">{ps.time}</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block mb-1">
                    {ps.phase}
                  </span>
                  <h3 className="text-lg font-bold text-white mb-2">{ps.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{ps.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 6: FAQ ACCORDION (Dark Theme)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950/70 border-t border-slate-800/80">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <div className="text-center mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Answers & Guidance</span>
            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Frequently Asked Questions
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              Everything you need to know about getting started with HROS.
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden transition-all shadow-sm"
                >
                  <button
                    onClick={() => toggleFaq(index)}
                    className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 font-bold text-slate-50 hover:text-blue-500 dark:hover:text-blue-300 transition-colors"
                  >
                    <span className="text-base sm:text-lg">{faq.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-blue-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-slate-800/80 pt-4">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          SECTION 7: CALL TO ACTION BANNER (Dark Theme)
          ========================================================================= */}
      <section className="relative z-10 py-20 bg-slate-950">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="rounded-3xl p-8 sm:p-14 lg:p-20 bg-slate-900 dark:bg-gradient-to-r dark:from-blue-950/60 dark:via-slate-900 dark:to-indigo-950/60 border border-blue-500/30 text-center shadow-2xl">
            <div className="max-w-3xl mx-auto space-y-6">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-blue-500 dark:text-blue-400">
                Direct Workspace Deployment
              </span>
              <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
                Ready to Eliminate Your Operational Bottlenecks?
              </h2>
              <p className="text-slate-300 text-sm sm:text-lg leading-relaxed">
                Set up your organization workspace in 60 seconds with zero credit card required. Enjoy real-time WhatsApp-grade team chat, agile Kanban boards, automated leave management, and sovereign audit compliance.
              </p>
              <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
                <Link
                  href="/signup"
                  className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm sm:text-base font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-600/30 transition-all"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Workspace Account</span>
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-sm sm:text-base font-bold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-all"
                >
                  <LogIn className="w-4 h-4 text-blue-400" />
                  <span>Sign In to Existing Workspace</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
