'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  Layers,
  Eye,
  MessageSquare,
  FolderKanban,
  Calendar,
  ShieldCheck,
  X,
  Check,
} from 'lucide-react';
import styles from './landing.module.css';

const DISCONNECTED_TOOLS = [
  'Separate chat app, task tracker, and HR spreadsheets',
  'Manual attendance & overtime calculations every month',
  'Scattered leave requests lost across emails and messages',
  'No unified permission control or audit trail',
];

const CONNECTED_HROS = [
  'One connected workspace for people, projects, and chat',
  'Automatic working-hour & payroll calculations from punching sheets',
  'Structured leave workflows with instant manager approvals',
  'Role-based access control and immutable activity logs',
];

const PILLARS = [
  {
    icon: Layers,
    title: 'One Connected Workspace',
    desc: 'Replace scattered tools with a single system shared across leadership, HR, and delivery teams.',
  },
  {
    icon: Eye,
    title: 'Clear Management Visibility',
    desc: 'Track project milestones, daily work reports, and leave calendars without chasing status updates.',
  },
  {
    icon: MessageSquare,
    title: 'Centralized Communication',
    desc: 'Keep team discussions, voice notes, and shared files right next to the projects they belong to.',
  },
  {
    icon: FolderKanban,
    title: 'Organized Project Execution',
    desc: 'Break initiatives into prioritized tasks, subtask checklists, and Kanban stages.',
  },
  {
    icon: Calendar,
    title: 'Simplified HR Operations',
    desc: 'Streamline employee onboarding, departments, leave approvals, and monthly salary calculations.',
  },
  {
    icon: ShieldCheck,
    title: 'Permission-Based Administration',
    desc: 'Ensure employees, company admins, and master admins each see only what they should.',
  },
];

export function LandingWhyHros() {
  return (
    <section
      id="why-hros"
      className="relative py-20 sm:py-28 border-t border-[#C1E8FF]/60 dark:border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric Editorial Top Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-5 space-y-5"
          >
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white leading-[1.1]">
              Stop stitching together disconnected workplace apps.
            </h2>
            <p className="text-base text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
              Growing companies lose hours every week switching between chat tools, task boards, attendance files, and
              salary sheets. HROS unifies daily operations into one structured workspace.
            </p>
          </motion.div>

          {/* Visual Comparison Panel */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {/* Before: Fragmented Stack */}
            <div className={`rounded-2xl p-6 space-y-4 ${styles.glassPanel}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  Without HROS
                </span>
                <span className="text-[11px] font-semibold text-[#1E4D7B] dark:text-[#7DA0CA]">
                  Fragmented Tools
                </span>
              </div>
              <ul className="space-y-3">
                {DISCONNECTED_TOOLS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA]">
                    <span className="w-5 h-5 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0 mt-0.5">
                      <X className="w-3 h-3" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* After: Unified HROS */}
            <div className={`rounded-2xl p-6 space-y-4 ${styles.glassPanelStrong}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  With HROS
                </span>
                <span className="text-[11px] font-semibold text-[#052659] dark:text-[#C1E8FF]">
                  Unified Workspace
                </span>
              </div>
              <ul className="space-y-3">
                {CONNECTED_HROS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#021024] dark:text-white">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </div>

        {/* Clean 3x2 Architectural Pillars */}
        <div className="mt-14 sm:mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {PILLARS.map((pillar, index) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
                className="p-5 rounded-2xl border border-[#C1E8FF]/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.02] hover:border-[#5483B3]/60 dark:hover:border-blue-400/30 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#052659]/10 dark:bg-blue-500/15 border border-[#7DA0CA]/35 dark:border-blue-400/25 text-[#052659] dark:text-[#C1E8FF] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#021024] dark:text-white">{pillar.title}</h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
