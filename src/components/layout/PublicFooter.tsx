'use client';

import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { APP_NAME } from '@/config/app';

export function PublicFooter() {
  return (
    <footer className="relative z-10 border-t border-slate-800/80 bg-slate-900 pt-14 pb-12 w-full text-xs text-slate-400">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-slate-800/80">
          {/* Col 1: Brand & Bio */}
          <div className="sm:col-span-2 md:col-span-2 space-y-4">
            <Logo size="md" />
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              The unified team workspace, collaborative project tracker, and HR operations system engineered for clarity, agility, and compliance.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>All Systems Operational • Real-time Sync Active</span>
            </div>
          </div>

          {/* Col 2: Navigation */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Pages</p>
            <ul className="space-y-2">
              <li><Link href="/" className="hover:text-white transition-colors">Home Overview</Link></li>
              <li><Link href="/features" className="hover:text-white transition-colors">Enterprise Features</Link></li>
              <li><Link href="/workspaces" className="hover:text-white transition-colors">Workspace Modules</Link></li>
              <li><Link href="/why-hros" className="hover:text-white transition-colors">Why HROS</Link></li>
              <li><Link href="/security" className="hover:text-white transition-colors">Security & Audit</Link></li>
              <li><Link href="/faq" className="hover:text-white transition-colors">FAQ & Answers</Link></li>
            </ul>
          </div>

          {/* Col 3: Modules */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Capabilities</p>
            <ul className="space-y-2">
              <li><Link href="/features/chat" className="hover:text-white transition-colors">Team Chat & Audio</Link></li>
              <li><Link href="/features/tasks" className="hover:text-white transition-colors">Kanban Task Pipelines</Link></li>
              <li><Link href="/features/leaves" className="hover:text-white transition-colors">Leave Management</Link></li>
              <li><Link href="/features/departments" className="hover:text-white transition-colors">Department Hierarchy</Link></li>
              <li><Link href="/features/announcements" className="hover:text-white transition-colors">Company Broadcasts</Link></li>
              <li><Link href="/features/audit-logs" className="hover:text-white transition-colors">Sovereign Audit Trail</Link></li>
            </ul>
          </div>

          {/* Col 4: Member Access */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Get Started</p>
            <ul className="space-y-2">
              <li><Link href="/login" className="hover:text-white font-medium text-slate-300 transition-colors">Member Login</Link></li>
              <li><Link href="/signup" className="text-white hover:text-slate-200 font-medium transition-colors">Create Account</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <span className="hover:text-slate-400 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-slate-400 cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-400 cursor-pointer">Security Standards</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
