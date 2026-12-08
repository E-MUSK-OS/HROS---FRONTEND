'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { LandingPageShell } from '@/components/landing/LandingPageShell';
import { ChevronDown } from 'lucide-react';
import styles from '@/components/landing/landing.module.css';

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
      a: 'HROS (Human Resources & Operations Operating System) is an all-in-one platform that unifies team chat, visual Kanban project boards, leave management, department org charts, payroll calculations, and audit logging in a single workspace.',
    },
    {
      category: 'general',
      q: 'How long does it take to set up a new workspace?',
      a: 'Setting up an organization takes less than 60 seconds. Register with your business email, define your organization name and departments, and invite team members with your workspace invitation link.',
    },
    {
      category: 'chat',
      q: 'How does message deletion work in HROS Chat?',
      a: 'When a user deletes a message, other members see "This message was deleted" with a soft-delete indicator. Super Administrators can review the event in the audit log with original content, author identity, and timestamps.',
    },
    {
      category: 'chat',
      q: 'Can we record audio voice notes and share files in chat?',
      a: 'Yes. HROS Chat includes microphone recording for voice notes, audio playback controls, and file attachments for images, documents, and project deliverables.',
    },
    {
      category: 'leaves',
      q: 'Can department managers approve leaves for their own team members?',
      a: 'Yes. Administrators receive real-time notifications when a team member applies for leave and can approve or reject requests cleanly in the Leave Management table.',
    },
    {
      category: 'leaves',
      q: 'How does salary & punching-sheet calculation work?',
      a: 'Admins can configure each employee’s basic salary and daily working hours, upload monthly punching sheets (CSV/TSV or biometric Excel), and let HROS calculate worked hours, overtime, short hours, and net pay.',
    },
    {
      category: 'security',
      q: 'How secure is our company data on HROS?',
      a: 'HROS implements Role-Based Access Control (RBAC), bcrypt password hashing, JWT session handling, 10-attempt login lockout with email OTP verification, and activity audit logs.',
    },
    {
      category: 'security',
      q: 'Can administrators delete or alter historical audit logs?',
      a: 'No. Audit log entries preserve timestamps and actor attribution for administrative actions.',
    },
  ];

  const filteredFaqs =
    activeCategory === 'all' ? faqs : faqs.filter((f) => f.category === activeCategory);

  return (
    <LandingPageShell>
      {/* Hero Section */}
      <section className="pt-14 pb-12 sm:pt-20 sm:pb-14 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto"
        >
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-[#021024] dark:text-white tracking-tight leading-[1.1]">
            Frequently Asked Questions
          </h1>

          <p className="mt-5 text-base sm:text-xl text-[#1E4D7B] dark:text-[#7DA0CA] max-w-3xl mx-auto leading-relaxed">
            Everything you need to know about getting started, managing workspaces, and scaling operations with HROS.
          </p>

          {/* Category Pills */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {categories.map((c) => {
              const isActive = activeCategory === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(c.id);
                    setOpenFaq(0);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? styles.brandCta
                      : `text-[#052659] dark:text-[#7DA0CA] hover:text-[#021024] dark:hover:text-[#C1E8FF] ${styles.glassPanel}`
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* FAQs Accordion */}
      <section className="py-10 w-full max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="space-y-3.5">
          {filteredFaqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={faq.q}
                className={`rounded-2xl overflow-hidden transition-colors ${
                  isOpen ? styles.glassPanelStrong : styles.glassPanel
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 font-bold text-[#021024] dark:text-white hover:bg-[#C1E8FF]/20 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base lg:text-lg">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-[#2563EB] dark:text-[#C1E8FF]' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 sm:px-6 pb-6 pt-3 text-xs sm:text-sm lg:text-base text-[#1E4D7B] dark:text-[#C1E8FF]/85 leading-relaxed border-t border-[#C1E8FF]/40 dark:border-white/10">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Conversion Section */}
      <section className="py-16 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className={`rounded-3xl p-8 sm:p-14 ${styles.glassPanelStrong}`}>
          <h2 className="text-2xl sm:text-4xl font-black text-[#021024] dark:text-white">Still have questions?</h2>
          <p className="mt-3 text-[#1E4D7B] dark:text-[#7DA0CA] text-sm sm:text-base max-w-2xl mx-auto">
            Create your company workspace or sign in to explore HROS with your team.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3.5">
            <Link
              href="/signup"
              className={`px-8 py-3.5 rounded-xl font-bold text-sm transition-all ${styles.brandCta}`}
            >
              Start Free Workspace
            </Link>
            <Link
              href="/"
              className={`px-8 py-3.5 rounded-xl font-semibold text-sm text-[#052659] dark:text-[#C1E8FF] transition-all ${styles.glassPanel}`}
            >
              Back to Home
            </Link>
          </div>
        </div>
      </section>
    </LandingPageShell>
  );
}
