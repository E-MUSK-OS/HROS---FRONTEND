'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Button } from '@/components/ui/Button';
import { CheckCircle2, XCircle, AlertTriangle, ArrowRight, ShieldCheck, Mail } from 'lucide-react';

function AdminApprovalContent() {
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || 'approved';
  const email = searchParams.get('email') || '';
  const name = searchParams.get('name') || '';

  const isApproved = status === 'approved';
  const isRejected = status === 'rejected';
  const isInvalid = status === 'invalid_or_expired' || status === 'missing_token';

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Theme Toggle Top-Right */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle showLabel />
      </div>

      {/* Decorative blurred background aura */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-lg relative z-10 text-center mb-6">
        <div className="inline-block mb-3">
          <Logo size="lg" />
        </div>
        <h2 className="text-2xl font-black text-slate-100 tracking-tight">
          HROS Security & Access Control
        </h2>
        <p className="text-xs text-slate-400 mt-1 uppercase tracking-wider font-semibold">
          Master Administrator Governance (netutechno@gmail.com)
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-lg relative z-10">
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-8 sm:p-10 shadow-2xl backdrop-blur-md text-center">
          {isApproved && (
            <div className="space-y-6">
              <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl mx-auto flex items-center justify-center text-emerald-400 shadow-inner">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-3">
                  Permission Granted
                </span>
                <h3 className="text-xl font-black text-white">Administrator Access Approved</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  {name ? <strong>{name}</strong> : 'The applicant'} ({email || 'user'}) has been successfully authorized as an <strong>Administrator</strong> for HROS.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-850/80 border border-slate-800 text-left text-xs space-y-2 text-slate-300">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Account Status: ACTIVE & VERIFIED</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Confirmation notification dispatched to {email || 'applicant email'}</span>
                </div>
              </div>

              <div className="pt-2">
                <Link href="/login">
                  <Button variant="primary" size="lg" className="w-full" icon={<ArrowRight className="w-4 h-4" />}>
                    Proceed to Login
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {isRejected && (
            <div className="space-y-6">
              <div className="w-16 h-16 bg-rose-500/15 border border-rose-500/30 rounded-2xl mx-auto flex items-center justify-center text-rose-400 shadow-inner">
                <XCircle className="w-9 h-9" />
              </div>

              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-rose-500/15 text-rose-400 border border-rose-500/30 mb-3">
                  Request Rejected
                </span>
                <h3 className="text-xl font-black text-white">Admin Request Declined</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  The administrator access request for {email || 'this user'} has been rejected. The account remains suspended and cannot access the workspace.
                </p>
              </div>

              <div className="pt-2">
                <Link href="/login">
                  <Button variant="outline" size="lg" className="w-full">
                    Return to Login
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {isInvalid && (
            <div className="space-y-6">
              <div className="w-16 h-16 bg-amber-500/15 border border-amber-500/30 rounded-2xl mx-auto flex items-center justify-center text-amber-400 shadow-inner">
                <AlertTriangle className="w-9 h-9" />
              </div>

              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold tracking-wider uppercase bg-amber-500/15 text-amber-400 border border-amber-500/30 mb-3">
                  Invalid Link
                </span>
                <h3 className="text-xl font-black text-white">Authorization Link Expired or Used</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  This administrator approval link is no longer valid. The request may have already been approved, rejected, or revoked.
                </p>
              </div>

              <div className="pt-2">
                <Link href="/login">
                  <Button variant="outline" size="lg" className="w-full">
                    Return to Login
                  </Button>
                </Link>
              </div>
            </div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>End-to-End Cryptographic Security by HROS</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminApprovalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center">
          <Logo size="lg" />
        </div>
      }
    >
      <AdminApprovalContent />
    </Suspense>
  );
}
