'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Lock, Hash, ShieldCheck, AlertTriangle, ArrowRight, Loader2, LogOut } from 'lucide-react';

export function TeamUserCodeModal() {
  const { user, isAdmin, isSuperAdmin, refreshUser, logout } = useAuth();
  const { success, error: toastError } = useToast();

  const [prefix, setPrefix] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Check if current user is a Company Admin who hasn't locked in their user code yet
  const needsSetup = Boolean(
    user &&
    isAdmin &&
    !isSuperAdmin &&
    (!user.userCode || !user.userCodePrefix)
  );

  useEffect(() => {
    if (needsSetup && user?.fullName && !prefix) {
      // Suggest default prefix from first name
      const suggested = user.fullName.trim().split(/\s+/)[0]?.toUpperCase().replace(/[^A-Z0-9]/g, '') || '';
      if (suggested.length >= 2 && suggested.length <= 10) {
        setPrefix(suggested);
      }
    }
  }, [needsSetup, user?.fullName]);

  if (!needsSetup) {
    return null;
  }

  const cleanedPrefix = prefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isValidLength = cleanedPrefix.length >= 2 && cleanedPrefix.length <= 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isValidLength) {
      setErrorMessage('Prefix must be between 2 and 10 alphanumeric characters (letters and numbers only).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.users.updateProfile({
        userCodePrefix: cleanedPrefix,
      });

      await refreshUser();
      success(`Team User Code prefix "${cleanedPrefix}" successfully set and permanently locked! Your admin code is ${res?.user?.userCode || `${cleanedPrefix}-001`}.`);
    } catch (err: any) {
      const msg = err.message || 'Failed to save team user code prefix. Please try again.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Non-dismissible backdrop with heavy blur */}
      <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md transition-opacity" />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl z-10 animate-in fade-in zoom-in-95 my-auto">
        {/* Header Icon & Title */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E4D7B] to-[#0A2647] border border-[#2E6FAD]/40 flex items-center justify-center shrink-0 shadow-lg shadow-[#1E4D7B]/20">
            <Hash className="w-6 h-6 text-[#70A5D8]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Action Required
              </span>
              <span className="text-[11px] font-semibold text-slate-400">First-Time Admin Setup</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1 tracking-tight">
              Set Your Team User Code
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
              Define the permanent prefix used to generate unique User Codes for yourself and all employees in your workspace.
            </p>
          </div>
        </div>

        {/* Warning Callout Box */}
        <div className="mt-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200/90 leading-relaxed">
            <strong className="text-amber-300 font-semibold block mb-0.5">
              Cannot Be Changed Once Saved
            </strong>
            This prefix is permanently locked to protect sequential user ID integrity. Your Administrator code will be{' '}
            <span className="font-mono font-bold text-amber-100 bg-amber-500/20 px-1 py-0.5 rounded">
              {cleanedPrefix || 'PREFIX'}-001
            </span>
            , and upcoming team invitations will sequentially become{' '}
            <span className="font-mono font-semibold text-amber-100 bg-amber-500/20 px-1 py-0.5 rounded">
              {cleanedPrefix || 'PREFIX'}-002, -003...
            </span>
          </div>
        </div>

        {/* Live Code Preview Card */}
        <div className="mt-5 p-4 rounded-xl bg-slate-950/70 border border-slate-800">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
            <span className="text-[11px] font-bold text-[#70A5D8] uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Live Code Preview
            </span>
            <span className="text-[10px] text-slate-400 font-medium">Automatic Sequence</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <div className="p-3 rounded-lg bg-slate-900 border border-brand-500/30 flex flex-col justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Your Admin ID
              </span>
              <span className="font-mono text-base font-bold text-brand-300 mt-1 tracking-wide">
                Admin: {cleanedPrefix || 'PREFIX'}-001
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex flex-col justify-between">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Subsequent Team Members
              </span>
              <span className="font-mono text-xs font-semibold text-slate-300 mt-1 tracking-wide">
                Team: {cleanedPrefix || 'PREFIX'}-002, -003...
              </span>
            </div>
          </div>
        </div>

        {/* Prefix Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">
              Team User Code Prefix <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Hash className="w-5 h-5 text-slate-400" />
              </div>
              <input
                type="text"
                value={prefix}
                onChange={(e) => {
                  setErrorMessage(null);
                  setPrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                }}
                maxLength={10}
                placeholder="e.g. PARTH, TECH, ALPHA"
                autoFocus
                className="w-full pl-11 pr-24 py-3 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-lg font-bold tracking-wider placeholder:font-sans placeholder:font-normal placeholder:text-sm placeholder:text-slate-500 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 transition-all"
              />
              <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none">
                <span
                  className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                    isValidLength ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 bg-slate-800'
                  }`}
                >
                  {cleanedPrefix.length}/10 chars
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5 flex items-center justify-between">
              <span>Must be 2 to 10 letters and numbers only (e.g. PARTH).</span>
              {cleanedPrefix.length > 0 && !isValidLength && (
                <span className="text-amber-400 font-medium">Min 2 characters required</span>
              )}
            </p>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Action Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!isValidLength || submitting}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-500 hover:to-brand-400 text-white font-bold text-sm tracking-wide shadow-lg shadow-brand-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:from-brand-600 disabled:hover:to-brand-500 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving & Locking Prefix...
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Confirm & Lock Team Code ({cleanedPrefix || 'PREFIX'})
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer: Sign out link */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <span>Logged in as <strong className="text-slate-300">{user?.fullName}</strong></span>
          <button
            type="button"
            onClick={() => logout()}
            className="flex items-center gap-1.5 text-slate-400 hover:text-rose-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

