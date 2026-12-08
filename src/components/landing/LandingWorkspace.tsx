'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  Users,
  CheckSquare,
  MessageSquare,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  Bell,
} from 'lucide-react';
import styles from './landing.module.css';

interface WorkspaceTab {
  id: 'overview' | 'team' | 'tasks' | 'chat' | 'analytics';
  label: string;
  title: string;
  summary: string;
  highlights: string[];
  floatingLabel: string;
  floatingDetail: string;
  icon: React.ElementType;
  screenshotSrc: string;
  screenshotAlt: string;
}

const WORKSPACE_TABS: WorkspaceTab[] = [
  {
    id: 'overview',
    label: 'Workspace Overview',
    title: 'Centralized Company Command Center',
    summary:
      'Give administrators and employees one clear view of active projects, assigned tasks, upcoming birthdays, leave updates, and real-time notifications.',
    highlights: [
      'Role-aware dashboard for Admins and Employees',
      'Instant navigation across projects, tasks, team, and leave',
      'Live notification drawer and calendar reminders',
    ],
    floatingLabel: 'Live Activity Sync',
    floatingDetail: 'Real-time updates via WebSockets & push alerts',
    icon: LayoutDashboard,
    screenshotSrc: '/screenshots/dashboard.jpg?v=3',
    screenshotAlt: 'HROS Workspace Overview Dashboard',
  },
  {
    id: 'team',
    label: 'Employee & Payroll',
    title: 'Directory, Departments & Salary Calculations',
    summary:
      'Manage employee profiles, user codes, departments, basic salary, daily working hours, and monthly punching-sheet imports without spreadsheets.',
    highlights: [
      'Invite team members with role & department assignment',
      'Upload biometric or CSV/TSV punching sheets',
      'Read-only monthly salary slips & history for employees',
    ],
    floatingLabel: 'Payroll Engine',
    floatingDetail: 'Calculates overtime, short hours & net payable salary',
    icon: Users,
    screenshotSrc: '/screenshots/team-payroll.jpg?v=3',
    screenshotAlt: 'HROS Employee Management and Payroll Table',
  },
  {
    id: 'tasks',
    label: 'Projects & Tasks',
    title: 'Kanban Execution & Milestone Tracking',
    summary:
      'Break company initiatives into structured projects, assign tasks with priority levels and due dates, and track progress across Kanban columns.',
    highlights: [
      'Drag-and-drop Kanban status columns',
      'Subtask checklists, comments & file attachments',
      'Project-level progress and team member assignments',
    ],
    floatingLabel: 'Task Pipeline',
    floatingDetail: 'Subtasks, priorities & deadline tracking',
    icon: CheckSquare,
    screenshotSrc: '/screenshots/tasks-projects.jpg?v=3',
    screenshotAlt: 'HROS Kanban Task and Project Board',
  },
  {
    id: 'chat',
    label: 'Chat & Leaves',
    title: 'Internal Messaging & Leave Approvals',
    summary:
      'Collaborate in direct and group chats with voice notes and attachments while handling leave requests and manager approvals in one place.',
    highlights: [
      'Real-time 1-on-1 & group workspace messaging',
      'Audio voice notes, emoji reactions & file sharing',
      'Structured leave request table with instant review',
    ],
    floatingLabel: 'Leave & Chat Sync',
    floatingDetail: 'Manager approvals notify employees immediately',
    icon: MessageSquare,
    screenshotSrc: '/screenshots/leaves-chat.jpg?v=3',
    screenshotAlt: 'HROS Team Chat and Leave Management',
  },
  {
    id: 'analytics',
    label: 'Reports & Alerts',
    title: 'Daily Work Reports & Operational Visibility',
    summary:
      'Review daily employee work reports, track team output, and keep everyone informed with company-wide announcements and activity logs.',
    highlights: [
      'Structured daily work report submissions & approvals',
      'Company-wide announcements with read tracking',
      'Administrative audit logs for accountability',
    ],
    floatingLabel: 'Operational Clarity',
    floatingDetail: 'Full visibility across reports, logs & alerts',
    icon: BarChart3,
    screenshotSrc: '/screenshots/dashboard.jpg?v=3',
    screenshotAlt: 'HROS Reports and Analytics Overview',
  },
];

export function LandingWorkspace() {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState<WorkspaceTab['id']>('overview');
  const activeTab = WORKSPACE_TABS.find((t) => t.id === activeId) || WORKSPACE_TABS[0];

  return (
    <section
      id="workspace"
      className="relative py-20 sm:py-28 border-t border-[#C1E8FF]/60 dark:border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-10 sm:mb-12"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white">
            See your entire organization in motion.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
            Switch between HROS modules to see how administrators and employees collaborate inside one connected
            environment.
          </p>
        </motion.div>

        {/* Interactive Tab Switcher */}
        <div
          role="tablist"
          aria-label="HROS Workspace Modules"
          className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 mb-8 sm:mb-10"
        >
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveId(tab.id)}
                style={isActive ? { color: '#FFFFFF' } : undefined}
                className={`relative z-0 inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${isActive
                  ? 'text-white'
                  : `text-[#052659] dark:text-[#C1E8FF] hover:text-[#021024] dark:hover:text-white hover:border-[#2563EB]/50 dark:hover:border-blue-400/40 ${styles.glassPanel}`
                  }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="workspaceActiveTabBg"
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className={`absolute inset-0 rounded-xl z-0 ${styles.brandCta}`}
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 relative z-10" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Glass Workspace Stage */}
        <div className={`rounded-3xl overflow-hidden ${styles.glassPanelStrong}`}>
          {/* Top Mockup Window Bar */}
          <div className="px-4 sm:px-5 py-3 sm:py-3.5 border-b border-[#C1E8FF]/30 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 sm:gap-4 bg-[#052659]/10 dark:bg-white/[0.03]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              <span className="ml-2 text-xs font-mono text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                hros.app / workspace / {activeTab.id}
              </span>
            </div>
            <Link
              href={user ? '/dashboard' : '/signup'}
              className="text-xs font-bold text-[#2563EB] dark:text-[#C1E8FF] hover:underline whitespace-nowrap"
            >
              {user ? 'Open Live Workspace →' : 'Try This Workspace →'}
            </Link>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 p-4 sm:p-8 lg:p-10 items-center"
            >
              {/* Left Explanation */}
              <div className="lg:col-span-5 space-y-5">
                <h3 className="text-2xl sm:text-3xl font-extrabold text-[#021024] dark:text-white tracking-tight">
                  {activeTab.title}
                </h3>

                <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                  {activeTab.summary}
                </p>

                <ul className="space-y-2.5 pt-1">
                  {activeTab.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]/90"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2">
                  <Link
                    href={user ? '/dashboard' : '/signup'}
                    className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all ${styles.brandCta}`}
                  >
                    <span>{user ? 'Open Live View' : 'Create Your Workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              {/* Right Product Screenshot + Floating Contextual Glass Card */}
              <div className="lg:col-span-7 relative">
                <div className="rounded-2xl overflow-hidden border border-[#7DA0CA]/35 dark:border-white/15 shadow-2xl bg-[#021024]">
                  <img
                    src={activeTab.screenshotSrc}
                    alt={activeTab.screenshotAlt}
                    loading="lazy"
                    className="w-full h-auto aspect-[16/9] object-cover block"
                  />
                </div>

                {/* Floating Contextual Notification Pill */}
                <div
                  className={`mt-4 sm:mt-0 sm:absolute sm:-bottom-4 sm:right-4 px-4 py-3 rounded-2xl flex items-center gap-3 ${styles.glassPanel}`}
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#021024] dark:text-white">{activeTab.floatingLabel}</p>
                    <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA]">{activeTab.floatingDetail}</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
