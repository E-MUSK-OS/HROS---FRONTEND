'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Calendar,
  ArrowRight,
  Mic,
  FileSpreadsheet,
  Users,
  CheckCircle2,
} from 'lucide-react';
import styles from './landing.module.css';

export function LandingFeatures() {
  return (
    <section
      id="features"
      className="relative py-20 sm:py-28 border-t border-[#C1E8FF]/60 dark:border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl mb-16 sm:mb-20"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white leading-[1.12]">
            Designed for how modern teams actually operate.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
            Every workflow inside HROS is connected—so people, tasks, attendance, payroll, and internal conversations
            stay aligned in a single system.
          </p>
        </motion.div>

        {/* Alternating Showcase 1: Projects & Kanban Tasks */}
        <div className="space-y-16 sm:space-y-24">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          >
            <div className="lg:col-span-5 space-y-5">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#021024] dark:text-white">
                Visual Kanban pipelines with clear ownership.
              </h3>
              <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                Organize company projects, assign team members, set priorities and deadlines, track subtask checklists,
                and move deliverables across drag-and-drop Kanban columns.
              </p>
              <ul className="space-y-2.5 text-sm text-[#052659] dark:text-[#C1E8FF]/90">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Project milestones &amp; department-level visibility</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Subtask checklists, comments &amp; file attachments</span>
                </li>
              </ul>
              <Link
                href="/features/tasks"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#2563EB] dark:text-[#C1E8FF] hover:gap-3 transition-all"
              >
                <span>Explore Task &amp; Project Management</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7">
              <div className={`rounded-2xl sm:rounded-3xl p-2 sm:p-3 ${styles.glassPanelStrong}`}>
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-white/10">
                  <img
                    src="/screenshots/tasks-projects.jpg?v=3"
                    alt="HROS Kanban Task and Project Management board"
                    loading="lazy"
                    className="w-full h-auto aspect-[16/9] object-cover block"
                  />
                </div>
              </div>
            </div>
          </motion.div>

          {/* Alternating Showcase 2: HR Operations, Attendance & Payroll (Reversed) */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          >
            <div className="lg:col-span-7 order-2 lg:order-1">
              <div className={`rounded-2xl sm:rounded-3xl p-2 sm:p-3 ${styles.glassPanelStrong}`}>
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-white/10">
                  <img
                    src="/screenshots/team-payroll.jpg?v=3"
                    alt="HROS Employee Directory and Salary & Payroll Calculations"
                    loading="lazy"
                    className="w-full h-auto aspect-[16/9] object-cover block"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#021024] dark:text-white">
                From punching-sheet imports to monthly net pay.
              </h3>
              <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                Configure basic salary and daily working hours per employee, upload monthly biometric or CSV/TSV punching
                sheets, and automatically calculate overtime, short-hour deductions, and salary records.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className={`p-3.5 rounded-xl ${styles.glassPanel}`}>
                  <FileSpreadsheet className="w-4 h-4 text-[#2563EB] dark:text-[#C1E8FF] mb-1.5" />
                  <p className="text-xs font-bold text-[#021024] dark:text-white">Biometric &amp; CSV Sync</p>
                  <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] mt-0.5">
                    Worked hours &amp; overtime import
                  </p>
                </div>
                <div className={`p-3.5 rounded-xl ${styles.glassPanel}`}>
                  <Users className="w-4 h-4 text-emerald-500 mb-1.5" />
                  <p className="text-xs font-bold text-[#021024] dark:text-white">Employee Directory</p>
                  <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] mt-0.5">
                    Departments, roles &amp; invites
                  </p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Alternating Showcase 3: Team Chat & Leave Management */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
          >
            <div className="lg:col-span-5 space-y-5">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#021024] dark:text-white">
                Real-time communication paired with instant approvals.
              </h3>
              <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                Keep direct messages, team channels, voice notes, and shared files inside your company workspace—while
                employees submit leave requests and managers approve or review them in seconds.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#052659] dark:text-[#C1E8FF] ${styles.glassPanel}`}>
                  <Mic className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#C1E8FF]" />
                  Voice Notes &amp; Media
                </span>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#052659] dark:text-[#C1E8FF] ${styles.glassPanel}`}>
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  Leave Approval Table
                </span>
              </div>
              <Link
                href="/features/chat"
                className="inline-flex items-center gap-2 text-sm font-bold text-[#2563EB] dark:text-[#C1E8FF] hover:gap-3 transition-all"
              >
                <span>Explore Team Chat &amp; Leaves</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7">
              <div className={`rounded-2xl sm:rounded-3xl p-2 sm:p-3 ${styles.glassPanelStrong}`}>
                <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-white/10">
                  <img
                    src="/screenshots/leaves-chat.jpg?v=3"
                    alt="HROS Leave Management and Real-Time Team Chat"
                    loading="lazy"
                    className="w-full h-auto aspect-[16/9] object-cover block"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </div>

      </div>
    </section>
  );
}
