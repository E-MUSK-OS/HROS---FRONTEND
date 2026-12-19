'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Crown, Lock, Mail, ArrowRight, ShieldAlert, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function MasterPortalLoginPage() {
  const router = useRouter();
  const { login: setAuthLogin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await api.masterAdmin.login({ email, password });
      if (res.token && res.user) {
        // Save token and sync auth context
        localStorage.setItem('hros_token', res.token);
        localStorage.setItem('token', res.token);
        document.cookie = `token=${res.token}; path=/; max-age=604800; SameSite=Lax`;
        // Refresh auth state and route to master admin
        window.location.href = '/master-admin';
      }
    } catch (err: any) {
      console.error('Master portal login failed:', err);
      if (err.message && err.message.includes('Access Denied')) {
        setError(
          'Access Denied: This sovereign portal is strictly reserved for the Master Administrator. Standard administrators must log in through the workspace portal.'
        );
      } else {
        setError(err.message || 'Invalid credentials or connection error. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#EAF4FC] dark:bg-[#021024] flex items-center justify-center p-4 overflow-hidden">
      <div className="fixed top-4 right-4 z-50">
        <ThemeToggle showLabel />
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hros-ambient-hero" />
      <div className="relative z-10 max-w-md w-full">
        {/* Sovereign Header Card */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 shadow-xl shadow-amber-500/20 ring-2 ring-amber-400/40 mb-4 animate-in zoom-in-90 duration-300">
            <Crown className="w-8 h-8 text-slate-950 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#021024] dark:text-white tracking-tight">
            Sovereign Master Portal
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA]">
            Supreme governance &amp; workspace control deck. Restricted to the designated Master Administrator.
          </p>
        </div>

        {/* Login Form Container */}
        <div className="hros-glass-panel-strong rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle Top Amber Glow */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600" />

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-rose-300 text-xs sm:text-sm animate-in fade-in">
              <ShieldAlert className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200">Authentication Blocked</p>
                <p className="mt-0.5 leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Master Admin Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="netutechno@gmail.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-white placeholder-slate-400 text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Master Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-11 py-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-white placeholder-slate-400 text-sm focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 transition duration-150 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Verifying Sovereign Access...</span>
                </>
              ) : (
                <>
                  <span>Authenticate Sovereign Session</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Footer Navigation */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 space-y-3 text-center">
            <p className="text-xs text-slate-400">
              Standard Administrator or Employee?{' '}
              <Link href="/login" className="text-brand-400 hover:text-brand-300 font-semibold underline">
                Go to Standard Login &rarr;
              </Link>
            </p>
            <p className="text-xs text-slate-300">
              First time setup?{' '}
              <Link href="/master-portal/setup" className="text-amber-400 hover:text-amber-300 font-semibold underline">
                Initialize Master Admin &rarr;
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
