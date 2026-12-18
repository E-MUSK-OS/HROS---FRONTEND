'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Input } from '@/components/ui/Input';
import {
  KeyRound,
  Mail,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  ShieldCheck,
  RotateCw,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';

interface ProfileForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultEmail?: string;
}

export function ProfileForgotPasswordModal({
  isOpen,
  onClose,
  defaultEmail = '',
}: ProfileForgotPasswordModalProps) {
  const { success: toastSuccess, error: toastError } = useToast();

  const [step, setStep] = useState<'SEND_OTP' | 'VERIFY_AND_RESET' | 'SUCCESS'>('SEND_OTP');
  const [email, setEmail] = useState(defaultEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);

  // Sync email when modal opens or defaultEmail updates
  useEffect(() => {
    if (isOpen) {
      setEmail(defaultEmail);
      setStep('SEND_OTP');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMessage('');
    }
  }, [isOpen, defaultEmail]);

  // Resend countdown timer
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => {
        setResendCountdown((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  if (!isOpen) return null;

  const handleSendOtp = async () => {
    const targetEmail = (email || defaultEmail).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMessage('A valid registered email address is required.');
      return;
    }

    try {
      setLoading(true);
      setErrorMessage('');
      const res = await api.auth.forgotPassword(targetEmail);
      setStep('VERIFY_AND_RESET');
      setResendCountdown(60);
      toastSuccess(res.message || '6-digit OTP code sent to your registered email!');
    } catch (err: any) {
      const msg = err.message || 'Failed to dispatch verification code. Please try again.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanOtp = otp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit numeric OTP sent to your registered email.');
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation password do not match.');
      return;
    }

    try {
      setLoading(true);
      await api.auth.resetPassword({
        email: email.trim(),
        otp: cleanOtp,
        newPassword,
      });
      setStep('SUCCESS');
      toastSuccess('Password updated successfully!');
    } catch (err: any) {
      const msg = err.message || 'Failed to reset password. Please check your OTP code.';
      setErrorMessage(msg);
      toastError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setStep('SEND_OTP');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setErrorMessage('');
    onClose();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] overflow-y-auto bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      {/* Clickable Backdrop */}
      <div className="fixed inset-0" onClick={handleClose} />

      <div className="relative bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl sm:max-w-2xl lg:max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col my-auto animate-in zoom-in-95 duration-200 z-10">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-brand-500/10 text-[#052659] dark:text-brand-400 border border-[#C1E8FF] dark:border-brand-500/20 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-[#052659] dark:text-brand-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#021024] dark:text-white">
                {step === 'SUCCESS' ? 'Password Reset Complete' : 'Forgot Password?'}
              </h3>
              <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">
                {step === 'SEND_OTP' && 'Verify your identity to reset password'}
                {step === 'VERIFY_AND_RESET' && 'Enter 6-digit OTP & create new password'}
                {step === 'SUCCESS' && 'Your credentials have been updated'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="text-[#1E4D7B] hover:text-[#021024] hover:bg-[#EAF4FC] dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 p-1.5 rounded-lg transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content Body */}
        <div className="p-5 sm:p-6 bg-white dark:bg-slate-900">
          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span className="leading-relaxed font-semibold">{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: SEND OTP */}
          {step === 'SEND_OTP' && (
            <div className="space-y-4">
              {/* Highlight Box: Registered Email */}
              <div className="p-4 rounded-xl bg-[#F0F8FF] dark:bg-slate-800 border border-[#C1E8FF] dark:border-slate-700 space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#052659] dark:text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#052659] dark:text-brand-400" />
                  Registered Work Email
                </span>
                <p className="text-sm sm:text-base font-bold text-[#021024] dark:text-white break-all font-mono">
                  {email || defaultEmail}
                </p>
                <p className="text-xs text-[#1E4D7B] dark:text-slate-300 leading-relaxed font-medium">
                  We will dispatch a secure 6-digit verification code to this email to confirm your identity.
                </p>
              </div>

              {/* Action Button: High contrast white text */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed bg-[#052659] hover:bg-[#021024] dark:bg-brand-600 dark:hover:bg-brand-500 !text-white cursor-pointer"
                  style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF', backgroundColor: '#052659' }}
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin !text-white" style={{ stroke: '#FFFFFF', color: '#FFFFFF' }} />
                  ) : (
                    <ArrowRight className="w-4 h-4 !text-white" style={{ stroke: '#FFFFFF', color: '#FFFFFF' }} />
                  )}
                  <span className="!text-white font-bold" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>
                    Send Verification Code
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: VERIFY OTP AND SET NEW PASSWORD */}
          {step === 'VERIFY_AND_RESET' && (
            <form onSubmit={handleResetPassword} className="space-y-4" autoComplete="off">
              <div className="p-3 rounded-xl bg-[#F0F8FF] dark:bg-slate-800 border border-[#C1E8FF] dark:border-slate-700 text-xs text-[#052659] dark:text-slate-200 flex items-center justify-between gap-2">
                <span className="truncate font-medium">
                  Code sent to <strong className="text-[#021024] dark:text-white font-bold">{email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setStep('SEND_OTP')}
                  className="text-[11px] font-bold text-[#052659] dark:text-brand-400 hover:underline shrink-0"
                >
                  Change
                </button>
              </div>

              {/* OTP Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-200">
                    6-Digit Verification Code (OTP)
                  </label>
                  <button
                    type="button"
                    disabled={resendCountdown > 0 || loading}
                    onClick={handleSendOtp}
                    className="text-xs font-bold text-[#052659] dark:text-brand-400 hover:underline disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <RotateCw className="w-3 h-3" />
                    {resendCountdown > 0 ? `Resend (${resendCountdown}s)` : 'Resend Code'}
                  </button>
                </div>
                <Input
                  type="text"
                  name="otp"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder=""
                  className="font-mono text-center text-lg tracking-widest font-bold"
                  icon={<KeyRound className="w-4 h-4" />}
                />
              </div>

              {/* New Password */}
              <Input
                label="New Password"
                type={showNewPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                helperText="Min. 8 characters"
                icon={<Lock className="w-4 h-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-[#021024] dark:hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                    title={showNewPassword ? 'Hide password' : 'Show password'}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              {/* Confirm Password */}
              <Input
                label="Confirm New Password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                icon={<Lock className="w-4 h-4" />}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-[#021024] dark:hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />

              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('SEND_OTP')}
                  className="w-1/3 py-2.5 px-4 rounded-xl font-bold text-sm border border-[#C1E8FF] dark:border-slate-700 text-[#052659] dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-[#F0F8FF] dark:hover:bg-slate-700/80 transition"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-2/3 py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed bg-[#052659] hover:bg-[#021024] dark:bg-brand-600 dark:hover:bg-brand-500 !text-white cursor-pointer"
                  style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF', backgroundColor: '#052659' }}
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin !text-white" style={{ stroke: '#FFFFFF', color: '#FFFFFF' }} />
                  ) : (
                    <ShieldCheck className="w-4 h-4 !text-white" style={{ stroke: '#FFFFFF', color: '#FFFFFF' }} />
                  )}
                  <span className="!text-white font-bold" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>
                    Reset Password
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: SUCCESS */}
          {step === 'SUCCESS' && (
            <div className="text-center py-4 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
              </div>

              <div className="space-y-1.5">
                <h4 className="text-lg font-bold text-[#021024] dark:text-white">
                  Password Reset Successfully!
                </h4>
                <p className="text-xs text-[#1E4D7B] dark:text-slate-300 leading-relaxed max-w-xs mx-auto font-medium">
                  Your password has been securely updated. You can continue working or use your new password next time you sign in.
                </p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] bg-[#052659] hover:bg-[#021024] dark:bg-brand-600 dark:hover:bg-brand-500 !text-white cursor-pointer"
                  style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF', backgroundColor: '#052659' }}
                >
                  <span className="!text-white font-bold" style={{ color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}>
                    Done
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
