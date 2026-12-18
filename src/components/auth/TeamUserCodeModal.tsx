'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Lock, Hash, ShieldCheck, AlertTriangle, ArrowRight, Loader2, X } from 'lucide-react';

interface TeamUserCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (prefix: string) => void;
}

export function TeamUserCodeModal({ isOpen, onClose, onSuccess }: TeamUserCodeModalProps) {
  const { user, refreshUser } = useAuth();
  const { success, error: toastError } = useToast();

  const [prefix, setPrefix] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user?.fullName && !prefix) {
      // Suggest default prefix from first name
      const suggested = user.fullName.trim().split(/\s+/)[0]?.toUpperCase().replace(/[^A-Z0-9]/g, '') || '';
      if (suggested.length >= 2 && suggested.length <= 10) {
        setPrefix(suggested);
      }
    }
  }, [isOpen, user?.fullName, prefix]);

  if (!isOpen) {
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
      onSuccess?.(cleanedPrefix);
      onClose();
    } catch (err: any) {
      const msg = err.message || 'Failed to save team user code prefix. Please try again.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-950/85 backdrop-blur-md transition-opacity" 
        onClick={onClose}
      />

      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-2xl sm:max-w-3xl lg:max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl z-10 animate-in fade-in zoom-in-95 my-auto">
        {/* Header Icon, Title & Close Button */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E4D7B] to-[#0A2647] border border-[#2E6FAD]/40 flex items-center justify-center shrink-0 shadow-lg shadow-[#1E4D7B]/20">
              <Hash className="w-6 h-6 text-[#70A5D8]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  First User Invitation Setup
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mt-1.5 tracking-tight">
                What would you like to write in Team User Code?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                Before inviting your first team member, define the permanent prefix for your workspace.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Warning Callout Box */}
        <div className="mt-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-200/90 leading-relaxed">
            <strong className="text-amber-300 font-semibold block mb-0.5">
              Cannot Be Changed Once Saved
            </strong>
            This prefix is permanently locked to maintain sequential employee ID integrity. Your Administrator code will be{' '}
            <span className="font-mono font-bold text-amber-100 bg-amber-500/20 px-1 py-0.5 rounded">
              {cleanedPrefix || 'PREFIX'}-001
            </span>
            , this first invited team member will receive{' '}
            <span className="font-mono font-bold text-amber-100 bg-amber-500/20 px-1 py-0.5 rounded">
              {cleanedPrefix || 'PREFIX'}-002
            </span>
            , and future invitations will be{' '}
            <span className="font-mono font-semibold text-amber-100 bg-amber-500/20 px-1 py-0.5 rounded">
              {cleanedPrefix || 'PREFIX'}-003, -004...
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
              <span className="font-mono text-sm sm:text-base font-bold text-brand-300 mt-1 tracking-wide">
                Admin: {cleanedPrefix || 'PREFIX'}-001
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-900 border border-emerald-500/30 flex flex-col justify-between">
              <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                First Invited Member
              </span>
              <span className="font-mono text-sm sm:text-base font-bold text-emerald-300 mt-1 tracking-wide">
                Team: {cleanedPrefix || 'PREFIX'}-002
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

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#052659] dark:text-slate-200 text-xs font-semibold transition border border-slate-300 dark:border-slate-700/60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidLength || submitting}
              className="btn-primary bg-brand-600 hover:bg-brand-500 text-white font-bold text-xs tracking-wider py-2.5 px-6 rounded-xl shadow-lg shadow-brand-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer border border-[#2E6FAD]/40"
              style={{
                backgroundColor: '#052659',
                color: '#ffffff',
              }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0 text-white" style={{ color: '#ffffff', stroke: '#ffffff' }} />
                  <span className="text-white font-bold" style={{ color: '#ffffff' }}>
                    Saving & Locking Prefix...
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 shrink-0 text-white" style={{ color: '#ffffff', stroke: '#ffffff' }} />
                  <span className="text-white font-bold tracking-wide" style={{ color: '#ffffff' }}>
                    Confirm & Lock Code ({cleanedPrefix ? `${cleanedPrefix}-002` : 'PREFIX-002'})
                  </span>
                  <ArrowRight className="w-4 h-4 ml-0.5 shrink-0 text-white" style={{ color: '#ffffff', stroke: '#ffffff' }} />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
