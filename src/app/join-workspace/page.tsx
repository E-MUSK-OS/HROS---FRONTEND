'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useToast } from '@/components/ui/Toast';
import { UserPlus, ArrowRight, Lock, User, Phone, Briefcase, Building, CheckCircle2, AlertOctagon, Eye, EyeOff, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

function JoinWorkspaceForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const router = useRouter();
  const { setUser } = useAuth();
  const { success, error: toastError } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [invitationData, setInvitationData] = useState<{
    email: string;
    department?: string;
    jobTitle?: string;
    userCode?: string;
    inviterName: string;
    workspaceName: string;
  } | null>(null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  // Form fields
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!token) {
      setErrorStatus('Missing invitation token. Please use the complete link from your invitation email.');
      setLoading(false);
      return;
    }

    api.invitations
      .validateToken(token)
      .then((data: any) => {
        setInvitationData(data);
        if (data.department) setDepartment(data.department);
        if (data.jobTitle) setJobTitle(data.jobTitle);
        if (data.existingDateOfBirth) setDateOfBirth(data.existingDateOfBirth);
        setPhone('');
        setLoading(false);
      })
      .catch((err: any) => {
        setErrorStatus(err.message || 'Invitation is invalid, expired, or has already been accepted.');
        setLoading(false);
      });
  }, [token]);

  // Ensure phone starts completely blank and cannot be hijacked by browser credential managers
  useEffect(() => {
    setPhone('');
    const t = setTimeout(() => {
      setPhone((p) => (/\D/.test(p) ? '' : p));
    }, 150);
    return () => clearTimeout(t);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    const cleanPhone = phone ? phone.trim().replace(/\D/g, '') : '';
    if (!cleanPhone) {
      setFormError('Phone number is required before completing onboarding.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setFormError('Phone number must be exactly 10 digits.');
      return;
    }

    if (!dateOfBirth) {
      setFormError('Date of Birth is required before completing onboarding.');
      return;
    }

    const parsedDob = new Date(dateOfBirth);
    if (isNaN(parsedDob.getTime())) {
      setFormError('Please enter a valid Date of Birth.');
      return;
    }

    if (parsedDob > new Date()) {
      setFormError('Date of Birth cannot be in the future.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.invitations.accept({
        token,
        fullName,
        password,
        phone: cleanPhone || undefined,
        department,
        jobTitle,
        dateOfBirth,
        timezone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC',
      });

      if (res.token && typeof window !== 'undefined') {
        localStorage.setItem('hros_token', res.token);
      }
      setUser(res.user);
      success('Welcome to HROS! Your employee account is verified and ready.');
      router.push('/dashboard');
    } catch (err: any) {
      const msg = err.message || 'Failed to complete registration.';
      setFormError(msg);
      toastError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <Logo size="lg" />
        <p className="mt-4 text-sm text-slate-400 font-medium animate-pulse">
          Validating HROS invitation token...
        </p>
      </div>
    );
  }

  if (errorStatus || !invitationData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center py-12 px-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-rose-950/80 border border-rose-800/80 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <AlertOctagon className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Invitation Unavailable</h2>
          <p className="text-sm text-slate-400 leading-relaxed mb-6">
            {errorStatus || 'This workspace invitation is no longer active.'}
          </p>
          <div className="space-y-3">
            <Button
              variant="outline"
              onClick={() => router.push('/login')}
              className="w-full"
            >
              Go to HROS Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative">
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle showLabel />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-xl lg:max-w-2xl text-center px-4">
        <div className="inline-block mb-3">
          <Logo size="lg" />
        </div>
        <h2 className="text-2xl font-black text-white tracking-tight">Join HROS Workspace</h2>
        <p className="mt-2 text-sm text-slate-400">
          Invited by <strong className="text-white">{invitationData.inviterName}</strong> to collaborate on HROS
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl lg:max-w-2xl px-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          {formError && (
            <div className="mb-6 p-4 rounded-xl bg-rose-950/60 border border-rose-800/60 text-rose-200 text-xs font-medium">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
            {invitationData.userCode && (
              <div className="p-3.5 rounded-xl bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider block">
                    Your Assigned User Code
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Your unique employee identifier in the workspace
                  </p>
                </div>
                <div className="font-mono font-black text-sm text-brand-600 dark:text-brand-300 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-brand-500/30 shadow-sm select-all">
                  {invitationData.userCode}
                </div>
              </div>
            )}

            <Input
              label="Work Email (Verified)"
              type="email"
              name="email"
              id="work_email"
              autoComplete="username"
              readOnly
              value={invitationData.email}
              helperText="Assigned by workspace administrator and cryptographically verified"
            />

            <Input
              label="Full Name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Jordan Smith"
              icon={<User className="w-4 h-4" />}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Department *"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Engineering"
                icon={<Building className="w-4 h-4" />}
                disabled={Boolean(invitationData?.department)}
                helperText={invitationData?.department ? 'Pre-assigned by administrator' : 'Your department'}
              />
              <Input
                label="Role / Title *"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer"
                icon={<Briefcase className="w-4 h-4" />}
                disabled={Boolean(invitationData?.jobTitle)}
                helperText={invitationData?.jobTitle ? 'Pre-assigned by administrator' : 'Your job title'}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Date of Birth"
                type="date"
                required
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                max={new Date().toISOString().split('T')[0]}
                icon={<Calendar className="w-4 h-4" />}
                helperText="Used for team celebrations (year is private)"
              />

              <Input
                label="Phone Number *"
                name="phone_number"
                id="phone_number"
                type="tel"
                autoComplete="new-password"
                required
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                onInput={(e: React.FormEvent<HTMLInputElement>) => {
                  const target = e.currentTarget;
                  const cleaned = target.value.replace(/\D/g, '').slice(0, 10);
                  if (target.value !== cleaned) {
                    target.value = cleaned;
                    setPhone(cleaned);
                  }
                }}
                icon={<Phone className="w-4 h-4" />}
                labelRight={
                  phone ? (
                    <span className={cn('text-xs font-semibold', phone.length === 10 ? 'text-emerald-400' : 'text-amber-400')}>
                      {phone.length}/10 digits
                    </span>
                  ) : undefined
                }
                helperText={phone && phone.length < 10 ? `${10 - phone.length} more digit${10 - phone.length > 1 ? 's' : ''} required` : undefined}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Choose Password"
                name="new_password"
                id="new_password"
                autoComplete="new-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                helperText="Min. 8 characters"
                icon={<Lock className="w-4 h-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                    title={showPassword ? 'Hide password' : 'Show password'}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
              />
              <Input
                label="Confirm Password"
                name="confirm_new_password"
                id="confirm_new_password"
                autoComplete="new-password"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                icon={<Lock className="w-4 h-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                }
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={submitting}
              className="w-full mt-4"
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Complete Registration & Enter Workspace
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function JoinWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
          <Logo size="lg" />
          <p className="mt-4 text-sm text-slate-400 font-medium animate-pulse">Loading workspace...</p>
        </div>
      }
    >
      <JoinWorkspaceForm />
    </Suspense>
  );
}

