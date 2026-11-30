'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { notFound, useParams, useRouter } from 'next/navigation';
import { Logo } from '@/components/ui/Logo';
import { APP_NAME } from '@/config/app';
import { useAuth } from '@/context/AuthContext';
import {
  MessageSquare,
  Kanban,
  Calendar,
  Users,
  Bell,
  ShieldCheck,
  Zap,
  Clock,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Activity,
  UserPlus,
  LogIn,
  Check,
  Shield,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Smile,
  Paperclip,
  Mic,
  Send,
  Sliders,
  Layers,
  FileCheck,
  Eye,
} from 'lucide-react';

interface FeatureDetail {
  slug: string;
  badge: string;
  title: string;
  tagline: string;
  description: string;
  liveWorkspacePath: string;
  icon: React.ElementType;
  gradient: string;
  glowColor: string;
  stats: { value: string; label: string }[];
  capabilities: { title: string; desc: string; icon: React.ElementType }[];
  workflowSteps: { step: string; title: string; desc: string }[];
  faqs: { q: string; a: string }[];
}

const FEATURE_DATA: Record<string, FeatureDetail> = {
  chat: {
    slug: 'chat',
    badge: 'Real-Time Team Collaboration',
    title: 'WhatsApp-Grade Team Chat',
    tagline: 'Ultra-low latency WebSocket conversations, voice notes, attachments, and sovereign audit trail protection.',
    description:
      'Engineered for modern, high-velocity distributed teams. HROS Chat delivers the speed and fluidity of consumer messaging apps combined with strict enterprise role-based security and permanent audit preservation.',
    liveWorkspacePath: '/chat',
    icon: MessageSquare,
    gradient: 'from-blue-500 to-cyan-400',
    glowColor: 'blue',
    stats: [
      { value: '< 20ms', label: 'WebSocket Latency' },
      { value: '100%', label: 'Audit Trail Preserved' },
      { value: 'Zero', label: 'Message Data Loss' },
      { value: '99.98%', label: 'Real-time Sync Uptime' },
    ],
    capabilities: [
      {
        title: 'Instant WebSocket Streaming',
        desc: 'Messages, reactions, and typing indicators synchronize across all connected devices in sub-20ms with zero manual refreshing.',
        icon: Zap,
      },
      {
        title: 'One-Click Audio Voice Notes',
        desc: 'Record, preview, and broadcast voice messages directly inside individual chats and group channels.',
        icon: Mic,
      },
      {
        title: 'Sovereign Message Deletions',
        desc: 'Members see "This message was deleted" while the original message, author, and timestamp are permanently preserved for compliance audits.',
        icon: ShieldCheck,
      },
      {
        title: 'Rich Media & Document Sharing',
        desc: 'Drag and drop PDFs, images, code snippets, and sprint assets with fast previewing and instant download.',
        icon: Paperclip,
      },
      {
        title: 'Threaded Reactions & Emoji',
        desc: 'Express team alignment quickly with emoji reaction bars, message quoting, and contextual reply threads.',
        icon: Smile,
      },
      {
        title: 'Granular Direct & Channel Spaces',
        desc: 'Coordinate in 1-on-1 direct conversations or organize discussions by department, project sprint, or company-wide pinboards.',
        icon: Layers,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Select Member or Channel',
        desc: 'Access your team directory or open dedicated department channels from the left navigation drawer.',
      },
      {
        step: '2',
        title: 'Communicate with Rich Media',
        desc: 'Send real-time text, voice notes, or files with instant delivery receipts and live typing indicators.',
      },
      {
        step: '3',
        title: 'Audit & Compliance Assurance',
        desc: 'Every message edit and deletion is cryptographically logged in the sovereign audit trail without user tampering.',
      },
    ],
    faqs: [
      {
        q: 'How does message deletion work in HROS Chat?',
        a: 'When a user deletes a message, other members see "This message was deleted" with a soft-delete indicator. Super Administrators can review the immutable event in the sovereign audit log with original content and timestamps intact.',
      },
      {
        q: 'Can I send voice recordings and files?',
        a: 'Yes. HROS Chat includes built-in microphone recording for voice notes, audio playback controls, and drag-and-drop file attachments for images and documents.',
      },
      {
        q: 'Is there a limit on group channel members?',
        a: 'No. HROS channels support unlimited department members with automatic membership synchronization based on employee organization roles.',
      },
    ],
  },

  tasks: {
    slug: 'tasks',
    badge: 'Visual Project Management',
    title: 'Interactive Kanban Boards',
    tagline: 'Visualize project velocity with drag-and-drop sprint boards, priority tagging, and automated deadline tracking.',
    description:
      'Eliminate project ambiguity. HROS Kanban gives your teams a clean, tactile workspace to plan sprint deliverables, allocate assignees, and track progress from backlog to verified completion.',
    liveWorkspacePath: '/tasks',
    icon: Kanban,
    gradient: 'from-indigo-500 to-purple-400',
    glowColor: 'indigo',
    stats: [
      { value: '3.5x', label: 'Faster Task Turnaround' },
      { value: '100%', label: 'Sprint Visibility' },
      { value: 'Zero', label: 'Missed Deadlines' },
      { value: 'Drag & Drop', label: 'Fluid Interactions' },
    ],
    capabilities: [
      {
        title: 'Fluid Drag-and-Drop Columns',
        desc: 'Move tasks between To Do, In Progress, and Completed states with responsive animations and instant state persistence.',
        icon: Kanban,
      },
      {
        title: 'Multi-Tier Priority Badging',
        desc: 'Highlight critical items with Urgent, High, Medium, and Low priority badges to maintain team focus on high-impact goals.',
        icon: Sparkles,
      },
      {
        title: 'Assignee Workload Balancing',
        desc: 'Assign team members to specific tasks, view individual workloads, and prevent team burnout across sprint cycles.',
        icon: Users,
      },
      {
        title: 'Subtasks & Checklists',
        desc: 'Break down complex epics into clear, verifiable checklist milestones with live progress bar tracking.',
        icon: CheckCircle2,
      },
      {
        title: 'Real-Time Synchronized Boards',
        desc: 'Collaborators see column movements and status updates in real-time as tasks are updated across the organization.',
        icon: Zap,
      },
      {
        title: 'Automated Status Audits',
        desc: 'Track who completed a task, when it was merged, and which manager verified the deliverable.',
        icon: FileCheck,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Create & Categorize Tasks',
        desc: 'Add project tasks with descriptive titles, priority tags, target deadlines, and subtask milestones.',
      },
      {
        step: '2',
        title: 'Assign Owners & Track Work',
        desc: 'Designate task owners from your department roster and move cards across columns as work progresses.',
      },
      {
        step: '3',
        title: 'Review & Verify Completion',
        desc: 'Mark subtasks done, verify deliverables, and archive completed sprint items with full audit traceability.',
      },
    ],
    faqs: [
      {
        q: 'Can tasks be moved between different department projects?',
        a: 'Yes. Tasks can be assigned to cross-functional projects or isolated within specific department workflows.',
      },
      {
        q: 'Does HROS notify assignees when tasks are assigned to them?',
        a: 'Yes! Assignees receive instant notification bells and desktop alerts with direct one-click links to the task modal.',
      },
      {
        q: 'Can we filter tasks by priority or team member?',
        a: 'Yes. The board includes quick filters for assigned members, priority levels, and approaching deadlines.',
      },
    ],
  },

  leaves: {
    slug: 'leaves',
    badge: 'Automated HR Operations',
    title: 'Automated Leave & Time-Off Suite',
    tagline: 'Frictionless leave applications with instant manager approval workflows and real-time quota calculations.',
    description:
      'Say goodbye to messy spreadsheets and delayed time-off approvals. HROS Leave Management automates the entire leave lifecycle—from application to multi-tier manager approvals and department calendar synchronization.',
    liveWorkspacePath: '/leaves',
    icon: Calendar,
    gradient: 'from-emerald-500 to-teal-400',
    glowColor: 'emerald',
    stats: [
      { value: '10x', label: 'Faster Leave Resolutions' },
      { value: '100%', label: 'Automated Quota Math' },
      { value: 'Instant', label: 'Manager Approvals' },
      { value: 'Zero', label: 'Spreadsheet Errors' },
    ],
    capabilities: [
      {
        title: 'Rapid 30-Second Applications',
        desc: 'Employees submit leave requests with dates, leave type (Vacation, Sick, Casual), and optional notes in seconds.',
        icon: Clock,
      },
      {
        title: 'One-Click Manager Approvals',
        desc: 'Department managers receive immediate alerts with one-click "Approve" and "Decline" actions right from their dashboard.',
        icon: CheckCircle2,
      },
      {
        title: 'Automated Quota Deduction',
        desc: 'Balances update in real-time as leaves are approved, automatically excluding weekends and company holidays.',
        icon: Sliders,
      },
      {
        title: 'Team Absence Heatmap',
        desc: 'Visual shared absence calendar prevents understaffing and coordinates team availability ahead of major sprint releases.',
        icon: Calendar,
      },
      {
        title: 'Leave History & Audit Log',
        desc: 'Comprehensive historical log of all past requests, approval stamps, and manager remarks.',
        icon: ShieldCheck,
      },
      {
        title: 'Department Quota Governance',
        desc: 'Customizable quota allocations per department, tenure, or employee contract level.',
        icon: Layers,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Employee Submits Request',
        desc: 'Select leave type, pick date ranges on the calendar, and submit in a single click.',
      },
      {
        step: '2',
        title: 'Manager Reviews & Approves',
        desc: 'Designated department manager reviews availability and approves with one click.',
      },
      {
        step: '3',
        title: 'Automated Balance Updates',
        desc: 'Quota deductions apply immediately and the team calendar reflects the upcoming scheduled absence.',
      },
    ],
    faqs: [
      {
        q: 'How are holiday dates handled during leave calculations?',
        a: 'Official company holidays and weekends are automatically detected and omitted from leave quota deductions.',
      },
      {
        q: 'Can employees see their remaining leave balance before applying?',
        a: 'Yes. The leave portal displays real-time progress bars for Vacation, Sick, and Casual leave allowances.',
      },
      {
        q: 'What happens if a leave request is declined?',
        a: 'The employee receives an immediate notification with the manager’s optional reasoning note, and no quota is deducted.',
      },
    ],
  },

  departments: {
    slug: 'departments',
    badge: 'Enterprise Governance & Structure',
    title: 'Department & Org Hierarchy',
    tagline: 'Structured organization charts, department manager assignments, and granular Role-Based Access Control.',
    description:
      'Model your company hierarchy with crystal clarity. Create department boundaries, designate managers with delegated approval powers, and enforce enterprise-grade Role-Based Access Control (RBAC).',
    liveWorkspacePath: '/departments',
    icon: Users,
    gradient: 'from-amber-500 to-orange-400',
    glowColor: 'amber',
    stats: [
      { value: 'Multi-Tier', label: 'RBAC Hierarchy' },
      { value: '100%', label: 'Manager Delegation' },
      { value: 'Zero', label: 'Privilege Escalation' },
      { value: 'Unified', label: 'Company Directory' },
    ],
    capabilities: [
      {
        title: 'Visual Org Chart Mapping',
        desc: 'Map departments, designations, and direct reporting lines across the entire organization.',
        icon: Layers,
      },
      {
        title: 'Department Manager Delegation',
        desc: 'Empower department heads to approve leaves, manage department channels, and monitor team task velocity.',
        icon: ShieldCheck,
      },
      {
        title: 'Strict RBAC Boundaries',
        desc: 'Super Administrator, Company Administrator, and Employee roles enforce least-privilege security.',
        icon: Lock,
      },
      {
        title: 'Centralized Employee Directory',
        desc: 'Search team members by name, job title, department, or active online status.',
        icon: Users,
      },
      {
        title: 'Automated Role Permission Sync',
        desc: 'Promotions, manager re-assignments, and team transfers take effect instantly across all system modules.',
        icon: Zap,
      },
      {
        title: 'Organization Code Invitations',
        desc: 'Securely onboard new hires with department-assigned invitation links and verification codes.',
        icon: UserPlus,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Create Department Divisions',
        desc: 'Define departments (Engineering, Design, Marketing, HR) and establish core operational units.',
      },
      {
        step: '2',
        title: 'Designate Department Managers',
        desc: 'Assign manager roles with delegated oversight for leave approvals and task pipelines.',
      },
      {
        step: '3',
        title: 'Invite Team & Assign Roles',
        desc: 'Onboard employees with pre-assigned department affiliations and appropriate permissions.',
      },
    ],
    faqs: [
      {
        q: 'Can a manager lead multiple departments?',
        a: 'Yes. HROS allows flexible assignments where a manager can oversee multiple operational groups.',
      },
      {
        q: 'Can employees view the full company org chart?',
        a: 'Yes. Employees have directory access to find teammates, while administrative role controls remain protected.',
      },
      {
        q: 'What happens when an employee moves to a new department?',
        a: 'Their channel memberships, leave approval routing, and task visibility automatically transfer to the new department lead.',
      },
    ],
  },

  announcements: {
    slug: 'announcements',
    badge: 'Internal Communications',
    title: 'Company Broadcasts & Pinboard',
    tagline: 'Keep every team member aligned. Publish announcements with priority banners, expiry dates, and read metrics.',
    description:
      'Deliver crucial company updates without getting lost in email chains or casual chat channels. Broadcast company milestones, policy updates, and emergency alerts with guaranteed visibility.',
    liveWorkspacePath: '/announcements',
    icon: Bell,
    gradient: 'from-rose-500 to-pink-400',
    glowColor: 'rose',
    stats: [
      { value: '100%', label: 'Organization Reach' },
      { value: 'Real-Time', label: 'Read Confirmations' },
      { value: 'Priority', label: 'Notice Banners' },
      { value: 'Scheduled', label: 'Auto-Expiry' },
    ],
    capabilities: [
      {
        title: 'Priority Broadcast Banners',
        desc: 'Display high-priority notices at the top of every employee dashboard for critical company-wide news.',
        icon: Bell,
      },
      {
        title: 'Read Confirmation Tracking',
        desc: 'View real-time read receipt metrics showing exactly who has acknowledged important policy announcements.',
        icon: Eye,
      },
      {
        title: 'Department-Targeted Broadcasts',
        desc: 'Publish notices to the entire company or target specific departments (e.g., Engineering only).',
        icon: Layers,
      },
      {
        title: 'Scheduled Auto-Expiry',
        desc: 'Set automatic archive dates for time-sensitive updates like holiday schedules and sprint events.',
        icon: Clock,
      },
      {
        title: 'Rich Text & Attachment Support',
        desc: 'Embed bullet points, policy links, and downloadable employee handbooks directly in notices.',
        icon: Paperclip,
      },
      {
        title: 'Push Notification Alerts',
        desc: 'Deliver real-time browser push notifications and workspace bell badges as soon as an alert is published.',
        icon: Zap,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Draft Announcement',
        desc: 'Write your update, choose priority level (Urgent, Notice, Normal), and select target departments.',
      },
      {
        step: '2',
        title: 'Publish & Broadcast',
        desc: 'Deliver the announcement with instant banner placement and workspace notifications.',
      },
      {
        step: '3',
        title: 'Track Acknowledgment',
        desc: 'Monitor read confirmation metrics to ensure 100% policy compliance across your team.',
      },
    ],
    faqs: [
      {
        q: 'Who has permission to publish company announcements?',
        a: 'Super Administrators and Company Administrators can publish company-wide announcements. Department managers can post notices for their own teams.',
      },
      {
        q: 'Can announcements be pinned to the top of the feed?',
        a: 'Yes. Urgent announcements stay pinned to the top of the dashboard until dismissed or expired.',
      },
      {
        q: 'Can employees comment on announcements?',
        a: 'Yes! Announcements support structured replies so employees can ask clarifying questions without cluttering the main announcement.',
      },
    ],
  },

  'audit-logs': {
    slug: 'audit-logs',
    badge: 'Enterprise Security & Compliance',
    title: 'Sovereign Audit Trail & Logs',
    tagline: 'Cryptographically immutable event records tracking every message deletion, role change, and admin event.',
    description:
      'Complete transparency and accountability. HROS guarantees full data sovereignty through permanent audit logs that capture every critical system event—strictly protected against tampering, alteration, or unauthorized deletion.',
    liveWorkspacePath: '/audit-logs',
    icon: ShieldCheck,
    gradient: 'from-blue-600 to-indigo-500',
    glowColor: 'blue',
    stats: [
      { value: '100%', label: 'Immutable Records' },
      { value: 'Zero', label: 'Tampering Risk' },
      { value: 'Full', label: 'Forensic History' },
      { value: 'SOC 2', label: 'Compliance Ready' },
    ],
    capabilities: [
      {
        title: 'Permanent Deletion Preservation',
        desc: 'Message deletions retain original author IDs, exact timestamps, and text content in the sovereign audit database.',
        icon: ShieldCheck,
      },
      {
        title: 'Role Escalation Tracking',
        desc: 'Every permission promotion, delegation, or administrative override is logged with author identity.',
        icon: Lock,
      },
      {
        title: 'Leave & Task Authorization Audits',
        desc: 'Trace every approved or declined leave request and task status change back to the approving manager.',
        icon: CheckCircle2,
      },
      {
        title: 'Filterable Compliance Explorer',
        desc: 'Search audit records by actor, event category, date range, or IP address for fast forensic audits.',
        icon: Sliders,
      },
      {
        title: 'Tamper-Proof Storage',
        desc: 'Audit records are append-only. No member or standard admin can alter or remove existing log rows.',
        icon: Shield,
      },
      {
        title: 'Compliance Export',
        desc: 'Generate audit exports formatted for compliance reviews, external audits, and executive reporting.',
        icon: FileCheck,
      },
    ],
    workflowSteps: [
      {
        step: '1',
        title: 'Automated Event Capture',
        desc: 'Every sensitive operation is intercepted and committed to the audit store in real time.',
      },
      {
        step: '2',
        title: 'Cryptographic Attribution',
        desc: 'Events are stamped with user ID, department, exact millisecond timestamp, and authorization scope.',
      },
      {
        step: '3',
        title: 'Forensic Review & Export',
        desc: 'Review event histories anytime with high-speed search and compliance export tools.',
      },
    ],
    faqs: [
      {
        q: 'Can administrators delete or clear the audit log?',
        a: 'No. The sovereign audit log is strictly append-only. Even workspace administrators cannot delete historical audit logs.',
      },
      {
        q: 'What types of events are captured in the audit log?',
        a: 'Events include message soft-deletions, role promotions, login attempts, leave approvals, department changes, and system configuration updates.',
      },
      {
        q: 'Who has access to view the audit log?',
        a: 'Access to the audit log is strictly restricted to authorized Super Administrators and designated compliance officers.',
      },
    ],
  },
};

export default function FeatureDetailPage() {
  const router = useRouter();
  const params = useParams();
  const rawSlug = params?.slug as string;
  const slug = rawSlug?.toLowerCase();
  const feature = FEATURE_DATA[slug];

  const { user, loading: authLoading } = useAuth();
  const [activeFaq, setActiveFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?redirect=/features/${slug}`);
    }
  }, [user, authLoading, router, slug]);

  if (!feature) {
    notFound();
  }

  // If unauthenticated or checking auth, show redirecting state
  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
        <Logo size="lg" />
        <div className="mt-6 flex items-center gap-2.5 text-sm font-semibold text-blue-400">
          <span className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
          <span>Redirecting to login page...</span>
        </div>
        <p className="mt-2 text-xs text-slate-500 max-w-sm">
          Please log in to your HROS account to view the technical specification and live workspace.
        </p>
      </div>
    );
  }

  const IconComponent = feature.icon;

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200">
      {/* Background Ambient Glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-blue-600/15 blur-[140px] rounded-full" />
        <div className="absolute top-1/3 -left-40 w-[600px] h-[600px] bg-indigo-600/10 blur-[150px] rounded-full" />
        <div className="absolute bottom-10 right-0 w-[500px] h-[500px] bg-cyan-600/10 blur-[130px] rounded-full" />
      </div>

      {/* Top Fixed Header with Back to Home */}
      <header className="fixed top-0 inset-x-0 z-50 bg-[#070b12]/90 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white transition-all shadow-sm group shrink-0"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            <span className="hidden xs:inline">Back to Home</span>
            <span className="xs:hidden">Home</span>
          </Link>
          <div className="h-4 w-px bg-slate-800 hidden sm:block" />
          <Logo size="sm" />
        </div>

        {/* Feature Pill in Header */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
          <IconComponent className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-semibold text-white">{feature.title}</span>
          <span className="text-slate-500">•</span>
          <span className="text-slate-400">{feature.badge}</span>
        </div>

        {/* Right Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {user ? (
            <Link
              href={feature.liveWorkspacePath}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/30 transition-all shrink-0"
            >
              <span>Open in Workspace</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-300 hover:text-white hover:bg-slate-900 border border-slate-700/60 transition-colors shrink-0 whitespace-nowrap"
              >
                Log In
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-md shadow-blue-600/30 transition-all shrink-0 whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Sign Up<span className="hidden sm:inline"> Free</span>
                </span>
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Spacer for fixed header */}
      <div className="h-16 sm:h-20 shrink-0" />

      {/* Auth Guidance Notice for Unauthenticated Users */}
      {!user && (
        <div className="relative z-10 bg-blue-950/40 border-b border-blue-500/20 py-2.5 px-4 text-center text-xs text-slate-300">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-2">
            <span>To launch and interact with the live workspace module for <strong className="text-white">{feature.title}</strong>:</span>
            <div className="flex items-center gap-3">
              <Link
                href={`/login?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                className="text-blue-400 hover:text-blue-300 font-bold underline transition-colors"
              >
                Log In (Existing Account)
              </Link>
              <span className="text-slate-600">•</span>
              <Link
                href={`/signup?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                className="text-emerald-400 hover:text-emerald-300 font-bold underline transition-colors"
              >
                Create Free Account
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative z-10 pt-8 sm:pt-16 pb-12 sm:pb-20 w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        {/* Category Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-blue-500/30 text-xs font-semibold text-blue-300 mb-6 shadow-sm">
          <IconComponent className="w-4 h-4 text-blue-400" />
          <span>{feature.badge}</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-400">HROS Deep-Dive Overview</span>
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          {feature.title}
        </h1>

        {/* Subtitle */}
        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          {feature.tagline}
        </p>

        {/* Action CTAs: If account login, if not create account */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 max-w-md sm:max-w-none mx-auto">
          {user ? (
            <Link
              href={feature.liveWorkspacePath}
              className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
            >
              <span>Launch {feature.title} in Workspace</span>
              <ExternalLink className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                href={`/login?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                className="btn-primary w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-98 transition-all"
              >
                <LogIn className="w-4 h-4" />
                <span>Have an Account? Log In</span>
              </Link>
              <Link
                href={`/signup?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 rounded-2xl text-sm sm:text-base font-semibold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 transition-all"
              >
                <UserPlus className="w-4 h-4 text-emerald-400" />
                <span>Don't Have an Account? Create Free</span>
              </Link>
            </>
          )}
        </div>

        {/* Metric Cards Grid */}
        <div className="mt-12 sm:mt-16 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 max-w-5xl mx-auto">
          {feature.stats.map((s, idx) => (
            <div
              key={idx}
              className="p-4 sm:p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 shadow-lg text-center"
            >
              <div className="text-2xl sm:text-4xl font-black text-white tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-300">
                {s.value}
              </div>
              <div className="mt-1 text-xs sm:text-sm font-medium text-slate-400">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Deep-Dive Capabilities Section */}
      <section className="relative z-10 py-16 bg-slate-950/60 border-t border-slate-800/80">
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Core Architecture</span>
            <h2 className="mt-2 text-2xl sm:text-4xl font-black text-white">Engineered for Reliability & Scale</h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              Detailed specifications on how {feature.title} empowers your organization to operate faster and stay compliant.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {feature.capabilities.map((c, idx) => {
              const CapIcon = c.icon;
              return (
                <div
                  key={idx}
                  className="p-6 sm:p-7 rounded-3xl bg-slate-900/50 border border-slate-800 hover:border-blue-500/40 transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-blue-600/10 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-5">
                      <CapIcon className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{c.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{c.desc}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center gap-2 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Active in HROS Core</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3-Step Execution Workflow */}
      <section className="relative z-10 py-16 sm:py-20 w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Operational Walkthrough</span>
          <h2 className="mt-2 text-2xl sm:text-4xl font-black text-white">How It Works in Practice</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {feature.workflowSteps.map((ws) => (
            <div
              key={ws.step}
              className="p-6 sm:p-8 rounded-3xl bg-slate-900/40 border border-slate-800 relative"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-black text-lg mb-4">
                {ws.step}
              </div>
              <h3 className="text-lg font-bold text-white mb-2">{ws.title}</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{ws.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Specific FAQs */}
      <section className="relative z-10 py-16 bg-slate-950/70 border-t border-slate-800/80">
        <div className="w-full max-w-[1100px] mx-auto px-4 sm:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Answers & Guidance</span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-black text-white">Frequently Asked Questions</h2>
          </div>

          <div className="space-y-3">
            {feature.faqs.map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden transition-all"
                >
                  <button
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 font-bold text-slate-200 hover:text-white"
                  >
                    <span className="text-sm sm:text-base">{faq.q}</span>
                    <span className="text-blue-400 text-lg font-mono">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="px-4 sm:px-5 pb-5 text-xs sm:text-sm text-slate-400 border-t border-slate-800/80 pt-3 leading-relaxed">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Bottom Conversion Banner */}
      <section className="relative z-10 py-16 sm:py-20 w-full max-w-[1600px] mx-auto px-4 sm:px-8">
        <div className="rounded-3xl p-8 sm:p-14 bg-gradient-to-r from-blue-900/60 via-slate-900 to-indigo-950/70 border border-blue-500/40 text-center shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">
            Ready to Experience {feature.title}?
          </h2>
          <p className="mt-3 text-slate-300 text-xs sm:text-base max-w-2xl mx-auto">
            Set up your organization in 60 seconds with zero credit card required. Invite your team and enjoy modern workplace operations.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            {user ? (
              <Link
                href={feature.liveWorkspacePath}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
              >
                <span>Launch Live Workspace Module</span>
                <ExternalLink className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href={`/login?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/30 transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Have an Account? Log In</span>
                </Link>
                <Link
                  href={`/signup?redirect=${encodeURIComponent(feature.liveWorkspacePath)}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-emerald-300 bg-emerald-950/40 hover:bg-emerald-900/40 border border-emerald-500/40 transition-all"
                >
                  <UserPlus className="w-4 h-4 text-emerald-400" />
                  <span>Don't Have an Account? Create Account</span>
                </Link>
              </>
            )}
            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-sm text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home Page</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-800/80 bg-[#05080e] py-8 text-center text-xs text-slate-500">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <span>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</span>
          <span className="hidden sm:inline">•</span>
          <Link href="/" className="hover:text-slate-300 transition-colors">Home</Link>
          <span className="hidden sm:inline">•</span>
          <Link href="/login" className="hover:text-slate-300 transition-colors">Log In</Link>
          <span className="hidden sm:inline">•</span>
          <Link href="/signup" className="hover:text-slate-300 transition-colors">Sign Up</Link>
        </div>
      </footer>
    </div>
  );
}
