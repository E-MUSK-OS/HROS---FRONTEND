'use client';

import React from 'react';
import Link from 'next/link';
import { motion, MotionConfig } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingSecurity } from '@/components/landing/LandingSecurity';
import { LandingFaq } from '@/components/landing/LandingFaq';
import { LandingFinalCta, LandingFooter } from '@/components/landing/LandingCtaAndFooter';
import {
  HROS_EASE,
  HROS_VIEWPORT,
  fadeUpVariant,
  staggerContainerVariant,
  cardAssembleVariant,
} from '@/components/landing/motionSystem';
import {
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  FolderKanban,
  MessageSquare,
  Wallet,
  BarChart3,
  Bell,
  ShieldCheck,
  UserCog,
  Users,
  Crown,
  UserCheck,
  LogIn,
  Clock,
  Smartphone,
  SunMoon,
} from 'lucide-react';
import styles from './landing.module.css';

const KEY_FEATURES = [
  {
    badge: 'Task Board & Workload',
    title: 'Assign checklist work with live workload and time tracking.',
    benefit:
      'See who is Free, Light, Busy, or Overloaded before assigning. Set due times or task hours with a live HH:MM:SS timer, forward items with reasons, and approve completed work.',
    bullets: [
      'Multi-assignee checklist items with remarks and file reports',
      'Live Team Workload visibility and Start / Complete / Approve flow',
    ],
    href: '/features/tasks',
    linkLabel: 'Explore Task & Project Management',
    screenshot: '/screenshots/tasks-projects.jpg?v=3',
    alt: 'HROS Task Board and Kanban workspace',
  },
  {
    badge: 'Real-Time Chat',
    title: 'Instant team messaging built right beside your work.',
    benefit:
      'Message teammates in direct or group channels with instant optimistic sending, replies, emoji reactions, read receipts, and document or compressed image sharing.',
    bullets: [
      'Real-time WebSocket delivery with Sending, Sent, and Retry states',
      'Upload progress bar and scroll-up history for past messages',
    ],
    href: '/features/chat',
    linkLabel: 'Explore Team Communication',
    screenshot: '/screenshots/leaves-chat.jpg?v=3',
    alt: 'HROS Real-time team chat and leave approvals',
  },
  {
    badge: 'Attendance & Payroll',
    title: 'Turn biometric punching sheets into accurate monthly payroll.',
    benefit:
      'Import Excel, CSV, or TSV attendance logs, review approved leaves, and let HROS calculate worked hours, short hours, overtime pay, and net payable salary slips.',
    bullets: [
      'Department-wise team directory with custom roles & permissions',
      'Employee self-service salary history and leave status tracking',
    ],
    href: '/features/leaves',
    linkLabel: 'Explore Leave & Payroll',
    screenshot: '/screenshots/team-payroll.jpg?v=3',
    alt: 'HROS Team Directory and Payroll Management',
  },
];

const MODULE_GROUPS = [
  {
    icon: CheckSquare,
    title: 'Tasks & Task Board',
    items: [
      'Multi-assignee checklist tasks & remarks',
      'Team Workload panel (Free / Light / Busy / Overloaded)',
      'Task Hours timer (HH:MM:SS) & today due times',
      'Forward, Reassign, Approve & Report attachments',
      'Kanban board & table views with filters',
      'Automatic read-only lock after due date passes',
    ],
  },
  {
    icon: FolderKanban,
    title: 'Projects',
    items: [
      'Project workspaces with member assignment',
      'Project-linked Task Board & Kanban tasks',
      'Dedicated project group chat channels',
      'Status and deadline visibility across teams',
    ],
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Chat',
    items: [
      'Direct & group conversations via Socket.IO',
      'Optimistic send (Sending / Sent / Retry)',
      'Replies, emoji reactions, pin & forward',
      'Document & compressed image uploads with progress',
      'Code & TypeScript (.ts/.tsx) file cards with new-tab view',
      'Admin view-only User Chats audit viewer',
    ],
  },
  {
    icon: Wallet,
    title: 'HR, Attendance & Payroll',
    items: [
      'Leave requests & manager approval workflow',
      'Biometric Excel / CSV / TSV attendance import',
      'Automatic overtime, short hours & net salary',
      'Departments, Team Directory & bulk CSV invites',
      'Granular per-user permission controls',
      'Calendar events, holidays & announcements',
      'Personal Calendar Self-Reminders & first-login alerts',
    ],
  },
  {
    icon: BarChart3,
    title: 'Reports & Analytics',
    items: [
      'Admin Dashboard & Analytics charts',
      'Dashboard birthday celebrations & leave reminders',
      'Per-user 6-month completion trend charts',
      'Priority distribution & timeliness badges',
      'Before Due, Due & Overdue tracking',
      'Inline submitted report & file previews',
      'Workspace Audit Logs for administrative actions',
    ],
  },
  {
    icon: Bell,
    title: 'Notifications, PWA & Theme',
    items: [
      'Real-time WebSocket unread badge counters',
      'Web Push notifications on desktop & mobile',
      'Installable app (PWA) with offline fallback',
      'Live connection status alerts (Offline / Server / Slow)',
      'Light, Dark & System theme modes',
      'Responsive from 320px phones to 2560px monitors',
    ],
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Create your workspace',
    desc: 'Register your organization and get an isolated company workspace with secure session protection.',
  },
  {
    step: '02',
    title: 'Invite your team & set roles',
    desc: 'Add departments, invite teammates individually or via CSV, and assign Admin, Supervisor, or User permissions.',
  },
  {
    step: '03',
    title: 'Assign tasks & chat in real time',
    desc: 'Create checklist tasks using live Team Workload visibility, track task hours, and collaborate in team chat.',
  },
  {
    step: '04',
    title: 'Approve work, reports & payroll',
    desc: 'Review submitted work reports, approve leaves, inspect timeliness analytics, and process monthly salaries.',
  },
];

const ROLES = [
  {
    icon: Crown,
    role: 'Master Admin',
    summary: 'Platform-level governance across registered company workspaces.',
    capabilities: [
      'Approve or review new company admin registrations',
      'Monitor platform-wide workspace overview',
      'Manage global announcements & system access',
    ],
  },
  {
    icon: ShieldCheck,
    role: 'Company Admin',
    summary: 'Full operational control inside a single isolated company workspace.',
    capabilities: [
      'Manage team members, departments, invitations & permissions',
      'Import attendance sheets & calculate monthly payroll',
      'View analytics, user reports, user chat audits & approve leaves',
    ],
  },
  {
    icon: UserCog,
    role: 'Supervisor',
    summary: 'Department-level execution and team coordination.',
    capabilities: [
      'Create & assign Task Board items with workload visibility',
      'Manage invitations and review team progress',
      'Track checklists, forwards, reassignments & reports',
    ],
  },
  {
    icon: UserCheck,
    role: 'Team Member',
    summary: 'Focused daily workspace for assigned deliverables and HR self-service.',
    capabilities: [
      'Start tasks, run task timers, tick checklists & submit reports',
      'Collaborate in direct/group chat & receive push notifications',
      'Apply for leaves, check calendar holidays & view salary slips',
    ],
  },
];

const HERO_CARDS = [
  {
    label: 'Task Hours & Workload Tracking',
    icon: Clock,
    offset: { x: -36, y: -18, scale: 0.94 },
  },
  {
    label: 'Real-Time Socket.IO Chat',
    icon: MessageSquare,
    offset: { x: -16, y: 22, scale: 0.94 },
  },
  {
    label: 'Installable PWA & Web Push',
    icon: Smartphone,
    offset: { x: 16, y: -22, scale: 0.94 },
  },
  {
    label: 'Light & Dark Mode',
    icon: SunMoon,
    offset: { x: 36, y: 18, scale: 0.94 },
  },
];

export function HomeLanding() {
  const { user } = useAuth();

  return (
    <MotionConfig reducedMotion="user">
      <div className={`${styles.landingRoot} flex flex-col`}>
        <LandingNavbar />

        <main className="flex-1">
          {/* 1. HERO — Floating dashboard cards assembling into one workspace screen */}
          <section id="home" className="relative pt-10 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 overflow-hidden">
            <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${styles.ambientHero}`} />

            <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <div className="max-w-4xl mx-auto text-center">
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: HROS_EASE }}
                >
                  <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08] text-[#021024] dark:text-white">
                    Run Tasks, Team Chat, Attendance &amp; Payroll in One Workspace.
                  </h1>
                </motion.div>

                <motion.p
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.08, ease: HROS_EASE }}
                  className="mt-5 text-base sm:text-lg lg:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-2xl mx-auto leading-relaxed"
                >
                  HROS connects your Task Board with live workload and time tracking, real-time team messaging,
                  leave approvals, biometric payroll, and performance reports.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.16, ease: HROS_EASE }}
                  className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3"
                >
                  <Link
                    href={user ? '/dashboard' : '/signup'}
                    className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm sm:text-base font-bold transition-all hover:-translate-y-0.5 ${styles.brandCta}`}
                  >
                    <span>{user ? 'Open Workspace' : 'Create Your Workspace'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    href="/login"
                    className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm sm:text-base font-semibold text-[#052659] dark:text-[#C1E8FF] transition-all hover:-translate-y-0.5 ${styles.glassPanel}`}
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In</span>
                  </Link>
                </motion.div>
              </div>

              {/* Assembling Workspace Stage */}
              <motion.div
                initial="hidden"
                animate="visible"
                variants={staggerContainerVariant}
                className="mt-10 sm:mt-12 lg:mt-14 max-w-6xl mx-auto space-y-4"
              >
                {/* Floating Cards that glide and dock into the unified screen */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {HERO_CARDS.map((card) => {
                    const CardIcon = card.icon;
                    return (
                      <motion.div
                        key={card.label}
                        custom={card.offset}
                        variants={cardAssembleVariant}
                        whileHover={{ y: -3 }}
                        className={`rounded-2xl px-4 py-3 flex items-center gap-3 transition-shadow ${styles.glassPanel}`}
                      >
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <CardIcon className="w-4 h-4 text-emerald-500 shrink-0" />
                        </div>
                        <span className="text-xs sm:text-sm font-semibold text-[#052659] dark:text-[#C1E8FF] leading-snug">
                          {card.label}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Unified Workspace Screen */}
                <motion.div
                  custom={{ y: 28, scale: 0.97 }}
                  variants={cardAssembleVariant}
                  className={`rounded-2xl sm:rounded-3xl p-2 sm:p-3 ${styles.glassPanelStrong}`}
                >
                  <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#7DA0CA]/25 dark:border-white/10">
                    <img
                      src="/screenshots/dashboard.jpg?v=3"
                      alt="HROS Workspace Dashboard Overview"
                      className="w-full h-auto aspect-[16/9] object-cover block"
                    />
                  </div>
                </motion.div>
              </motion.div>
            </div>
          </section>

          {/* 2. KEY FEATURES — Connected Workday Flow */}
          <section
            id="key-features"
            className="relative py-16 sm:py-24 border-t border-[#C1E8FF]/60 dark:border-white/10"
          >
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={fadeUpVariant}
                className="max-w-3xl mb-12 sm:mb-16"
              >
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white leading-[1.12]">
                  Built to replace disconnected tools.
                </h2>
                <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                  Every core workflow inside HROS connects directly to your team, tasks, and attendance records.
                </p>
              </motion.div>

              <div className="relative space-y-16 sm:space-y-24">
                <div
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute left-1/2 top-8 bottom-8 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#7DA0CA]/35 dark:via-[#C1E8FF]/20 to-transparent"
                />

                {KEY_FEATURES.map((feat, idx) => {
                  const isReversed = idx % 2 === 1;
                  return (
                    <motion.div
                      key={feat.badge}
                      initial="hidden"
                      whileInView="visible"
                      viewport={HROS_VIEWPORT}
                      variants={staggerContainerVariant}
                      className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
                    >
                      <motion.div
                        custom={{ x: isReversed ? 24 : -24, y: 12 }}
                        variants={cardAssembleVariant}
                        className={`lg:col-span-5 space-y-4 ${isReversed ? 'lg:order-2' : ''}`}
                      >
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#C1E8FF]/60 dark:bg-white/10 text-[#052659] dark:text-[#C1E8FF]">
                          {feat.badge}
                        </span>
                        <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#021024] dark:text-white">
                          {feat.title}
                        </h3>
                        <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                          {feat.benefit}
                        </p>
                        <ul className="space-y-2 text-sm text-[#052659] dark:text-[#C1E8FF]/90">
                          {feat.bullets.map((b) => (
                            <li key={b} className="flex items-start gap-2.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href={feat.href}
                          className="inline-flex items-center gap-2 text-sm font-bold text-[#2563EB] dark:text-[#C1E8FF] hover:gap-3 transition-all pt-1"
                        >
                          <span>{feat.linkLabel}</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </motion.div>

                      <motion.div
                        custom={{ x: isReversed ? -24 : 24, y: 12, scale: 0.97 }}
                        variants={cardAssembleVariant}
                        whileHover={{ y: -4 }}
                        className={`lg:col-span-7 ${isReversed ? 'lg:order-1' : ''}`}
                      >
                        <div className={`rounded-2xl sm:rounded-3xl p-2 sm:p-3 ${styles.glassPanelStrong}`}>
                          <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#7DA0CA]/25 dark:border-white/10">
                            <img
                              src={feat.screenshot}
                              alt={feat.alt}
                              loading="lazy"
                              className="w-full h-auto aspect-[16/9] object-cover block"
                            />
                          </div>
                        </div>
                      </motion.div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. ALL FEATURES, GROUPED BY MODULE */}
          <section
            id="features"
            className="relative py-16 sm:py-24 border-t border-[#C1E8FF]/60 dark:border-white/10"
          >
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={fadeUpVariant}
                className="max-w-3xl mb-12"
              >
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white leading-[1.12]">
                  Everything included in HROS.
                </h2>
                <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA]">
                  Complete modules ready for daily operations—grouped cleanly by workflow.
                </p>
              </motion.div>

              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={staggerContainerVariant}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6"
              >
                {MODULE_GROUPS.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <motion.div
                      key={mod.title}
                      variants={fadeUpVariant}
                      whileHover={{ y: -4 }}
                      className={`rounded-2xl p-6 space-y-4 transition-shadow ${styles.glassPanel}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#052659] dark:bg-blue-600/30 !text-white dark:!text-[#C1E8FF] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="text-lg font-extrabold text-[#021024] dark:text-white">
                          {mod.title}
                        </h3>
                      </div>
                      <ul className="space-y-2 text-sm text-[#1E4D7B] dark:text-[#7DA0CA]">
                        {mod.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          </section>

          {/* 4. HOW IT WORKS */}
          <section
            id="how-it-works"
            className="relative py-16 sm:py-24 border-t border-[#C1E8FF]/60 dark:border-white/10"
          >
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={fadeUpVariant}
                className="max-w-3xl mb-12"
              >
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white">
                  How HROS works in 4 steps.
                </h2>
              </motion.div>

              <div className="relative">
                <div
                  aria-hidden="true"
                  className="hidden lg:block pointer-events-none absolute left-10 right-10 top-10 h-px bg-gradient-to-r from-[#2563EB]/20 via-[#7DA0CA]/50 dark:via-[#C1E8FF]/30 to-[#2563EB]/20"
                />
                <motion.div
                  initial="hidden"
                  whileInView="visible"
                  viewport={HROS_VIEWPORT}
                  variants={staggerContainerVariant}
                  className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
                >
                  {HOW_IT_WORKS.map((item) => (
                    <motion.div
                      key={item.step}
                      variants={fadeUpVariant}
                      whileHover={{ y: -4 }}
                      className={`rounded-2xl p-6 space-y-3 transition-shadow ${styles.glassPanelStrong}`}
                    >
                      <span className="inline-block text-xs font-black tracking-widest px-2.5 py-1 rounded-lg bg-[#C1E8FF]/70 dark:bg-white/10 text-[#052659] dark:text-[#C1E8FF]">
                        STEP {item.step}
                      </span>
                      <h3 className="text-lg font-extrabold text-[#021024] dark:text-white">{item.title}</h3>
                      <p className="text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">{item.desc}</p>
                    </motion.div>
                  ))}
                </motion.div>
              </div>
            </div>
          </section>

          {/* 5. ROLES */}
          <section
            id="roles"
            className="relative py-16 sm:py-24 border-t border-[#C1E8FF]/60 dark:border-white/10"
          >
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={fadeUpVariant}
                className="max-w-3xl mb-12"
              >
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white">
                  Clear permissions for every role.
                </h2>
                <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA]">
                  Each person sees only the tools, workspaces, and actions appropriate for their role.
                </p>
              </motion.div>

              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={HROS_VIEWPORT}
                variants={staggerContainerVariant}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5"
              >
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  return (
                    <motion.div
                      key={r.role}
                      variants={fadeUpVariant}
                      whileHover={{ y: -4 }}
                      className={`rounded-2xl p-6 space-y-4 transition-shadow ${styles.glassPanel}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#052659] dark:bg-blue-600/30 !text-white dark:!text-[#C1E8FF] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="text-base font-extrabold text-[#021024] dark:text-white">{r.role}</h3>
                      </div>
                      <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                        {r.summary}
                      </p>
                      <ul className="space-y-2 text-xs sm:text-sm text-[#052659] dark:text-[#C1E8FF]/90">
                        {r.capabilities.map((c) => (
                          <li key={c} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>
          </section>

          {/* 6. SECURITY & RELIABILITY */}
          <LandingSecurity />

          {/* 7. FAQ */}
          <LandingFaq />

          {/* 8. FINAL CTA */}
          <LandingFinalCta />
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
