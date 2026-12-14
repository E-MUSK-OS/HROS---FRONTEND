'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Layers,
  FileText,
  UserCheck,
  CheckCircle2,
  Building2,
  Clock,
  Mail,
  ChevronDown,
} from 'lucide-react';
import styles from './landing.module.css';

interface SecurityStep {
  step: string;
  name: string;
  status: string;
}

interface SecurityLayer {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
  title: string;
  detail: string;
  steps: SecurityStep[];
}

const SECURITY_LAYERS: SecurityLayer[] = [
  {
    id: 'auth',
    icon: Lock,
    badge: 'Authentication Guard',
    title: 'Authentication & Lockout Protection',
    detail:
      'Bcrypt password hashing, JWT session verification, rate limiting, and automatic 20-minute lockout with email OTP verification after repeated failed attempts.',
    steps: [
      { step: '01', name: 'Bcrypt Password Verification', status: 'Salted Hash Match' },
      { step: '02', name: 'Brute-Force Rate Limiter', status: '20-Min Auto Lockout' },
      { step: '03', name: 'Email OTP Challenge', status: '6-Digit Time-Bound Code' },
      { step: '04', name: 'Signed JWT Session', status: 'HttpOnly Secure Cookie' },
    ],
  },
  {
    id: 'rbac',
    icon: KeyRound,
    badge: 'Permission Matrix',
    title: 'Role-Based Access Control (RBAC)',
    detail:
      'Strict route and middleware enforcement separating Master Admin, Company Admin, and Employee permissions across payroll, approvals, and team directories.',
    steps: [
      { step: '01', name: 'Session Role Extraction', status: 'Verified Role Claim' },
      { step: '02', name: 'Route Middleware Gate', status: 'Endpoint Policy Check' },
      { step: '03', name: 'Payroll & Approval Guard', status: 'Admin-Only Execution' },
      { step: '04', name: 'Least-Privilege Enforcement', status: 'Scoped UI & API Access' },
    ],
  },
  {
    id: 'isolation',
    icon: Layers,
    badge: 'Tenant Boundary',
    title: 'Company Workspace Isolation',
    detail:
      'Each organization operates within its own scoped workspace boundary so employee records, tasks, leave requests, and internal chats stay separated.',
    steps: [
      { step: '01', name: 'Workspace ID Resolution', status: 'Active Tenant Context' },
      { step: '02', name: 'Scoped Database Queries', status: 'Company-Filtered Rows' },
      { step: '03', name: 'Cross-Tenant Blockade', status: 'Zero Shared Leakage' },
      { step: '04', name: 'Isolated Chat & Files', status: 'Private Org Channels' },
    ],
  },
  {
    id: 'onboarding',
    icon: UserCheck,
    badge: 'Access Provisioning',
    title: 'Controlled Account Onboarding',
    detail:
      'Invite-based team onboarding, administrator approval workflows for new admin registrations, and instant account status controls.',
    steps: [
      { step: '01', name: 'Signed Invite Token', status: 'Org-Bound Invitation' },
      { step: '02', name: 'Admin Approval Queue', status: 'Manual Verification Gate' },
      { step: '03', name: 'Department & Code Assignment', status: 'Structured Profile Init' },
      { step: '04', name: 'Instant Status Switch', status: 'Active / Suspended Control' },
    ],
  },
  {
    id: 'audit',
    icon: FileText,
    badge: 'Compliance Trail',
    title: 'Immutable Activity & Audit Logs',
    detail:
      'Key operational actions—logins, password changes, leave approvals, payroll updates, and deletions—are recorded in timestamped audit logs.',
    steps: [
      { step: '01', name: 'Action Event Capture', status: 'Auth, Payroll & Leave' },
      { step: '02', name: 'Actor & Context Binding', status: 'User ID + Role Stamp' },
      { step: '03', name: 'Append-Only Log Write', status: 'Immutable Record Entry' },
      { step: '04', name: 'Chronological Audit View', status: 'Searchable History' },
    ],
  },
];

function LayerVisualPreview({ layerId }: { layerId: string }) {
  switch (layerId) {
    case 'auth':
      return (
        <div className={`p-4 rounded-2xl border border-[#7DA0CA]/30 dark:border-white/10 ${styles.glassPanel}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
              Session &amp; Lockout Monitor
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Lock className="w-3 h-3" /> Protected
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-xl bg-[#052659]/5 dark:bg-white/5 border border-[#7DA0CA]/20 dark:border-white/10">
              <p className="text-[10px] text-[#1E4D7B] dark:text-[#7DA0CA]">Hashing</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#021024] dark:text-white">Bcrypt</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#052659]/5 dark:bg-white/5 border border-[#7DA0CA]/20 dark:border-white/10">
              <p className="text-[10px] text-[#1E4D7B] dark:text-[#7DA0CA]">Lockout</p>
              <p className="mt-0.5 text-xs font-extrabold text-[#021024] dark:text-white">20 Mins</p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#052659]/5 dark:bg-white/5 border border-[#7DA0CA]/20 dark:border-white/10">
              <p className="text-[10px] text-[#1E4D7B] dark:text-[#7DA0CA]">Recovery</p>
              <p className="mt-0.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">Email OTP</p>
            </div>
          </div>
        </div>
      );
    case 'rbac':
      return (
        <div className={`p-4 rounded-2xl border border-[#7DA0CA]/30 dark:border-white/10 ${styles.glassPanel}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
              Role Permission Matrix
            </span>
            <span className="text-[10px] font-semibold text-[#1E4D7B] dark:text-[#7DA0CA]">Middleware Enforced</span>
          </div>
          <div className="space-y-2 text-xs">
            {[
              { role: 'Master Admin', scope: 'Platform Governance & Approvals', access: 'Full' },
              { role: 'Company Admin', scope: 'Payroll, Teams & Leave Policies', access: 'Org Scope' },
              { role: 'Employee', scope: 'Tasks, Attendance & Team Chat', access: 'Self + Team' },
            ].map((row) => (
              <div
                key={row.role}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#052659]/5 dark:bg-white/5"
              >
                <div>
                  <span className="font-bold text-[#021024] dark:text-white">{row.role}</span>
                  <span className="ml-2 text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] hidden sm:inline">
                    {row.scope}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#2563EB]/15 text-[#2563EB] dark:text-[#C1E8FF]">
                  {row.access}
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    case 'isolation':
      return (
        <div className={`p-4 rounded-2xl border border-[#7DA0CA]/30 dark:border-white/10 ${styles.glassPanel}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
              Scoped Organization Boundaries
            </span>
            <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Zero Cross-Leak</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/5 dark:bg-blue-500/10">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#021024] dark:text-white">
                <Building2 className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#C1E8FF]" />
                Workspace A
              </div>
              <p className="mt-1 text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA]">
                Isolated HR, Tasks, Leaves &amp; Chats
              </p>
            </div>
            <div className="p-3 rounded-xl border border-[#7DA0CA]/30 bg-[#052659]/5 dark:bg-white/5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#021024] dark:text-white">
                <Building2 className="w-3.5 h-3.5 text-[#5483B3] dark:text-[#7DA0CA]" />
                Workspace B
              </div>
              <p className="mt-1 text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA]">
                Separate Boundary &amp; Payroll Vault
              </p>
            </div>
          </div>
        </div>
      );
    case 'onboarding':
      return (
        <div className={`p-4 rounded-2xl border border-[#7DA0CA]/30 dark:border-white/10 ${styles.glassPanel}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
              Invite &amp; Approval Pipeline
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3" /> Verified Flow
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
            {[
              { icon: Mail, label: 'Invite Sent' },
              { icon: UserCheck, label: 'Admin Review' },
              { icon: ShieldCheck, label: 'Active Account' },
            ].map((stage, i) => {
              const StageIcon = stage.icon;
              return (
                <div
                  key={stage.label}
                  className="flex-1 p-2.5 rounded-xl bg-[#052659]/5 dark:bg-white/5 border border-[#7DA0CA]/20 dark:border-white/10 flex flex-col items-center gap-1"
                >
                  <StageIcon
                    className={`w-4 h-4 ${
                      i === 2 ? 'text-emerald-500' : 'text-[#2563EB] dark:text-[#C1E8FF]'
                    }`}
                  />
                  <span className="text-[11px] font-bold text-[#021024] dark:text-white">{stage.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    case 'audit':
    default:
      return (
        <div className={`p-4 rounded-2xl border border-[#7DA0CA]/30 dark:border-white/10 ${styles.glassPanel}`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#C1E8FF]">
              Timestamped Audit Stream
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1E4D7B] dark:text-[#7DA0CA]">
              <Clock className="w-3 h-3" /> Immutable
            </span>
          </div>
          <div className="space-y-1.5 font-mono text-[11px]">
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#052659]/5 dark:bg-white/5">
              <span className="text-[#021024] dark:text-white">PAYROLL_UPDATED</span>
              <span className="text-emerald-600 dark:text-emerald-400">Admin #01 • Verified</span>
            </div>
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#052659]/5 dark:bg-white/5">
              <span className="text-[#021024] dark:text-white">LEAVE_APPROVED</span>
              <span className="text-[#1E4D7B] dark:text-[#7DA0CA]">HR Lead • Logged</span>
            </div>
          </div>
        </div>
      );
  }
}

export function LandingSecurity() {
  const [selectedId, setSelectedId] = useState<string>('auth');
  const [mobileOpenId, setMobileOpenId] = useState<string | null>(null);
  const activeLayer = SECURITY_LAYERS.find((l) => l.id === selectedId) || SECURITY_LAYERS[0];

  return (
    <section
      id="security"
      className="relative py-20 sm:py-28 border-t border-[#C1E8FF]/60 dark:border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto mb-14"
        >
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#021024] dark:text-white">
            Built with practical access control at every layer.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
            Your employee profiles, salary calculations, and internal conversations are protected by verified
            authentication, workspace isolation, and audit logging.
          </p>
        </motion.div>

        {/* Interactive Security Architecture Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Interactive Layer Selector (Desktop) + Inline Accordion (Mobile) */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-3 h-full">
            {SECURITY_LAYERS.map((layer) => {
              const Icon = layer.icon;
              const isSelected = layer.id === selectedId;
              const isMobileOpen = layer.id === mobileOpenId;
              return (
                <div key={layer.id} className="space-y-2 lg:flex-1 flex flex-col">
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedId(layer.id)}
                    onFocus={() => setSelectedId(layer.id)}
                    onClick={() => {
                      setSelectedId(layer.id);
                      setMobileOpenId((prev) => (prev === layer.id ? null : layer.id));
                    }}
                    aria-expanded={isMobileOpen}
                    className={`w-full lg:flex-1 text-left p-4 sm:p-5 rounded-2xl transition-all cursor-pointer flex items-start gap-3.5 sm:gap-4 ${
                      isSelected || isMobileOpen
                        ? `${styles.glassPanelStrong} border-[#2563EB]/50 dark:border-[#C1E8FF]/40`
                        : `${styles.glassPanel} opacity-85 hover:opacity-100`
                    }`}
                  >
                    <div
                      style={isSelected || isMobileOpen ? { color: '#FFFFFF' } : undefined}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected || isMobileOpen
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#052659]/10 dark:bg-white/10 text-[#052659] dark:text-[#C1E8FF]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-[#021024] dark:text-white">
                          {layer.title}
                        </h3>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 lg:hidden text-[#1E4D7B] dark:text-[#7DA0CA] transition-transform duration-200 ${
                            isMobileOpen ? 'rotate-180 text-[#2563EB] dark:text-[#C1E8FF]' : ''
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
                        {layer.detail}
                      </p>
                    </div>
                  </button>

                  {/* Mobile Inline Expandable Preview & Pipeline */}
                  <AnimatePresence initial={false}>
                    {isMobileOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: 'easeInOut' }}
                        className="lg:hidden overflow-hidden"
                      >
                        <div className={`rounded-2xl p-4 space-y-3.5 ${styles.glassPanelStrong}`}>
                          <div className="flex items-center gap-2.5 pb-3 border-b border-[#C1E8FF]/30 dark:border-white/10">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center shrink-0">
                              <ShieldCheck className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                {layer.badge}
                              </p>
                              <h4 className="text-sm font-extrabold text-[#021024] dark:text-white truncate">
                                {layer.title}
                              </h4>
                            </div>
                          </div>

                          <LayerVisualPreview layerId={layer.id} />

                          <div className="space-y-2">
                            {layer.steps.map((node) => (
                              <div
                                key={node.step}
                                className={`px-3.5 py-2.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 ${styles.glassPanel}`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="text-xs font-mono font-bold text-[#2563EB] dark:text-[#C1E8FF] shrink-0">
                                    {node.step}
                                  </span>
                                  <span className="text-xs font-bold text-[#021024] dark:text-white truncate">
                                    {node.name}
                                  </span>
                                </div>
                                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 pl-6 sm:pl-0">
                                  {node.status}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Right: Layered Glass Security Architecture Diagram (Desktop Only) */}
          <div className={`hidden lg:flex lg:col-span-6 rounded-3xl p-4 sm:p-8 lg:p-10 flex-col justify-between ${styles.glassPanelStrong}`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={activeLayer.id}
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col justify-between h-full"
              >
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#C1E8FF]/30 dark:border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        {activeLayer.badge}
                      </p>
                      <h3 className="text-lg font-extrabold text-[#021024] dark:text-white">{activeLayer.title}</h3>
                    </div>
                  </div>
                </div>

                {/* Distinct Visual Diagram + Request-to-Workspace Security Pipeline */}
                <div className="my-6 space-y-4">
                  <LayerVisualPreview layerId={activeLayer.id} />

                  <div className="space-y-2.5">
                    {activeLayer.steps.map((node) => (
                      <div
                        key={node.step}
                        className={`px-3.5 sm:px-4 py-3 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 ${styles.glassPanel}`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <span className="text-xs font-mono font-bold text-[#2563EB] dark:text-[#C1E8FF] shrink-0">
                            {node.step}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-[#021024] dark:text-white truncate">
                            {node.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 sm:text-right shrink-0 pl-6 sm:pl-0">
                          {node.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] border-t border-[#C1E8FF]/30 dark:border-white/10 pt-4">
                  {activeLayer.detail}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
