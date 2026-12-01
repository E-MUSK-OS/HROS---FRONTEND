'use client';

import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { APP_NAME } from '@/config/app';

export function PublicFooter() {
  return (
    <footer className="relative z-10 border-t border-slate-800/80 bg-slate-900 pt-14 pb-12 w-full text-xs text-slate-400">
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-8 pb-12 border-b border-slate-800/80">
          {/* Brand & Summary */}
          <div className="sm:col-span-2 space-y-4">
            <Logo size="md" />
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Centralized workspace software for managing employees, departments, projects, tasks, leave requests, payroll calculations, and team communication.
            </p>
          </div>

          {/* Product */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Product</p>
            <ul className="space-y-2">
              <li><Link href="/features" className="hover:text-slate-50 transition-colors">Features</Link></li>
              <li><Link href="/features/departments" className="hover:text-slate-50 transition-colors">Employee Management</Link></li>
              <li><Link href="/features/leaves" className="hover:text-slate-50 transition-colors">Leave &amp; Working Hours</Link></li>
              <li><Link href="/features/tasks" className="hover:text-slate-50 transition-colors">Task Management</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Company</p>
            <ul className="space-y-2">
              <li><Link href="/why-hros" className="hover:text-slate-50 transition-colors">About Us</Link></li>
              <li><Link href="/workspaces" className="hover:text-slate-50 transition-colors">Workspaces</Link></li>
              <li><Link href="/faq" className="hover:text-slate-50 transition-colors">Support &amp; FAQ</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Legal</p>
            <ul className="space-y-2">
              <li><Link href="/security" className="hover:text-slate-50 transition-colors">Security &amp; Privacy</Link></li>
              <li><Link href="/security" className="hover:text-slate-50 transition-colors">Terms &amp; Conditions</Link></li>
            </ul>
          </div>

          {/* Account */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">Account</p>
            <ul className="space-y-2">
              <li><Link href="/login" className="hover:text-slate-50 transition-colors">Login</Link></li>
              <li><Link href="/signup" className="hover:text-slate-50 transition-colors">Get Started</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link href="/security" className="hover:text-slate-50 transition-colors">Security</Link>
            <Link href="/faq" className="hover:text-slate-50 transition-colors">FAQ</Link>
            <Link href="/login" className="hover:text-slate-50 transition-colors">Member Login</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
