'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import {
  ChevronDown,
  Sparkles,
  ArrowRight,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Calendar,
  Layers,
} from 'lucide-react';

export default function FaqPage() {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const categories = [
    { id: 'all', label: 'All Questions' },
    { id: 'general', label: 'General & Setup' },
    { id: 'chat', label: 'Team Chat' },
    { id: 'leaves', label: 'HR & Leaves' },
    { id: 'security', label: 'Security & Audit' },
  ];

  const faqs = [
    {
      category: 'general',
      q: 'What is HROS and how does it replace multiple subscriptions?',
      a: 'HROS (Human Resources & Operations Operating System) is an all-in-one platform developed by Netu Techno that unifies team chat, visual Kanban project boards, leave management, department org charts, and sovereign audit logging. Instead of paying for Slack, Jira, BambooHR, and spreadsheets separately, HROS provides a single cohesive workspace.',
    },
    {
      category: 'general',
      q: 'How long does it take to set up a new workspace?',
      a: 'Setting up an organization takes less than 60 seconds. Simply register with your business email, define your organization name and departments, and invite team members with a unique organization code or invite link.',
    },
    {
      category: 'chat',
      q: 'How does message deletion work in HROS Chat?',
      a: 'When an employee deletes a message, other members see "This message was deleted" with a soft-delete indicator. Super Administrators can review the immutable event in the sovereign audit log with original content, author identity, and timestamps intact for enterprise compliance.',
    },
    {
      category: 'chat',
      q: 'Can we record audio voice notes and share files in chat?',
      a: 'Yes! HROS Chat includes one-click microphone recording for voice notes, audio playback controls, and drag-and-drop file attachments for images, documents, and sprint deliverables.',
    },
    {
      category: 'leaves',
      q: 'Can department managers approve leaves for their own team members?',
      a: 'Yes. HROS includes delegated manager permissions. Department managers receive real-time notifications when a team member applies for leave and can approve or decline with a single click, automatically deducting from the employee’s balance.',
    },
    {
      category: 'leaves',
      q: 'Are public holidays and weekends automatically excluded from leaves?',
      a: 'Yes. Official company holidays and weekend days are automatically detected and omitted from leave quota deductions.',
    },
    {
      category: 'security',
      q: 'How secure is our company data on HROS?',
      a: 'HROS implements strict Role-Based Access Control (RBAC), encrypted JWT session handling, and append-only audit trail logging. Standard members and administrators cannot alter historical audit records or escalate unauthorized privileges.',
    },
    {
      category: 'security',
      q: 'Can administrators delete or alter historical audit logs?',
      a: 'No. The sovereign audit log is strictly append-only. Even workspace administrators cannot delete or overwrite historical audit records.',
    },
  ];

  const filteredFaqs =
    activeCategory === 'all'
      ? faqs
      : faqs.filter((f) => f.category === activeCategory);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-500/30 selection:text-blue-200 transition-colors duration-200">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative z-10 pt-16 pb-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20 text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-blue-400 mb-6 shadow-sm">
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Answers & Guidance</span>
        </div>

        <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight max-w-5xl mx-auto leading-tight">
          Frequently Asked Questions
        </h1>

        <p className="mt-4 sm:mt-6 text-base sm:text-xl text-slate-300 max-w-3xl mx-auto leading-relaxed">
          Everything you need to know about getting started, managing workspaces, and scaling operations with HROS.
        </p>

        {/* Category Pills */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setActiveCategory(c.id);
                setOpenFaq(0);
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                activeCategory === c.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-50 hover:bg-slate-800'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </section>

      {/* FAQs Accordion */}
      <section className="relative z-10 py-12 w-full max-w-4xl mx-auto px-4 sm:px-8">
        <div className="space-y-4">
          {filteredFaqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-hidden transition-all shadow-md"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 font-bold text-slate-50 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base lg:text-lg">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-blue-400' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 sm:px-6 pb-6 text-xs sm:text-sm lg:text-base text-slate-300 leading-relaxed border-t border-slate-800/80 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="relative z-10 py-16 w-full max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
        <div className="rounded-3xl p-8 sm:p-14 bg-slate-900 dark:bg-gradient-to-r dark:from-blue-950/60 dark:via-slate-900 dark:to-indigo-950/60 border border-slate-800 dark:border-blue-500/30 shadow-sm dark:shadow-2xl">
          <h2 className="text-2xl sm:text-4xl font-black text-white">Still have questions?</h2>
          <p className="mt-3 text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Our team is ready to help you evaluate technical requirements and deploy your workspace.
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
