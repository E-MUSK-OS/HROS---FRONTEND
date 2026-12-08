'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import styles from './landing.module.css';

const FAQS = [
  {
    q: 'What is HROS?',
    a: 'HROS is a centralized business workspace for managing employees, departments, projects, tasks, leave requests, attendance & salary calculations, and team communication in one application.',
  },
  {
    q: 'Which businesses can use HROS?',
    a: 'Growing teams, agencies, software companies, and small-to-midsize businesses that want to manage people, projects, and internal communication without juggling multiple disconnected tools.',
  },
  {
    q: 'Can administrators assign projects and tasks to employees?',
    a: 'Yes. Admins can create projects and tasks, assign team members, set priority levels and deadlines, track subtask checklists, and manage work across Kanban columns.',
  },
  {
    q: 'How do attendance and salary calculations work?',
    a: 'HROS tracks approved leave days and supports uploading monthly punching sheets (CSV/TSV or biometric Excel) in the Salary & Payroll module to calculate worked hours, short hours, overtime pay, and net payable salary.',
  },
  {
    q: 'How does leave management work for employees and managers?',
    a: 'Employees can submit leave requests directly from their workspace, and administrators can review, approve, or reject them with clear status tracking and real-time notifications.',
  },
  {
    q: 'How are employee permissions and workspace data protected?',
    a: 'HROS uses role-based access control (Master Admin, Company Admin, and Employee), workspace-level isolation, bcrypt password hashing, login lockout protection with email OTP verification, and audit logs.',
  },
  {
    q: 'Can I use HROS on mobile, tablet, and desktop?',
    a: 'Yes. HROS is responsive across mobile phones, tablets, laptops, and desktop monitors, with dedicated mobile navigation drawers and scrollable data tables.',
  },
];

export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="relative py-20 sm:py-28 border-t border-[#C1E8FF]/60 dark:border-white/10"
    >
      <div className="w-full max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white">
            Clear answers before you start.
          </h2>
          <p className="mt-4 text-base text-[#1E4D7B] dark:text-[#7DA0CA]">
            Everything you need to know about how HROS works for your organization.
          </p>
        </motion.div>

        <div className="space-y-3">
          {FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `landing-faq-panel-${idx}`;
            const buttonId = `landing-faq-btn-${idx}`;

            return (
              <div
                key={faq.q}
                className={`rounded-2xl overflow-hidden transition-colors ${
                  isOpen ? styles.glassPanelStrong : styles.glassPanel
                }`}
              >
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-[#021024] dark:text-white hover:bg-[#C1E8FF]/20 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#1E4D7B] dark:text-[#7DA0CA] transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-[#2563EB] dark:text-[#C1E8FF]' : ''
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 sm:px-6 pb-5 pt-2 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#C1E8FF]/85 leading-relaxed border-t border-[#C1E8FF]/40 dark:border-white/10">
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
