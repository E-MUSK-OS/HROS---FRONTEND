'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import {
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  ShieldAlert,
  User,
  Users,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Building,
  Briefcase,
  Sparkles,
  Phone,
  KeyRound,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface AuthSliderProps {
  initialMode?: 'login' | 'signup';
}

function cleanAuthMessage(msg: string): string {
  if (!msg) return '';
  return msg
    .replace(/Master Administrator/gi, 'administrator')
    .replace(/Master Admin/gi, 'administrator')
    .replace(/Main Admin/gi, 'administrator')
    .replace(/\s*\(netutechno@gmail\.com\)/gi, '')
    .replace(/netutechno@gmail\.com/gi, '')
    .replace(/\s*\(0107hros@gmail\.com\)/gi, '')
    .replace(/0107hros@gmail\.com/gi, '')
    .trim();
}

export function AuthSlider({ initialMode = 'login' }: AuthSliderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryMode = searchParams.get('mode');
  const redirectUrl = searchParams.get('redirect');
  const { login, register, user, loading: authLoading } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();

  const [isSignUp, setIsSignUp] = useState(initialMode === 'signup' || queryMode === 'signup');

  // Forgot Password / OTP state
  const [isForgotPassword, setIsForgotPassword] = useState(queryMode === 'forgot');
  const [forgotStep, setForgotStep] = useState<'EMAIL' | 'OTP_AND_PASSWORD' | 'SUCCESS'>('EMAIL');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false);
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginPendingApproval, setLoginPendingApproval] = useState(false);
  const [loginOtpStep, setLoginOtpStep] = useState(false);
  const [loginOtp, setLoginOtp] = useState('');

  // Sign Up form state
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState<'ADMIN' | 'USER'>('USER');
  const [department, setDepartment] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [adminRequestSuccess, setAdminRequestSuccess] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');

  // Redirect if already authenticated
  useEffect(() => {
    if (!authLoading && user) {
      const destination = redirectUrl && redirectUrl.startsWith('/') ? redirectUrl : '/dashboard';
      router.replace(destination);
    }
  }, [user, authLoading, router, redirectUrl]);

  // OTP resend timer countdown
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => {
        setResendCountdown((prev) => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  // Synchronize when query param changes
  useEffect(() => {
    if (queryMode === 'signup') {
      setIsSignUp(true);
      setIsForgotPassword(false);
    } else if (queryMode === 'login') {
      setIsSignUp(false);
      setIsForgotPassword(false);
    } else if (queryMode === 'forgot') {
      setIsSignUp(false);
      setIsForgotPassword(true);
      setForgotStep('EMAIL');
    }
  }, [queryMode]);

  // Clear any browser-cached or auto-filled credentials on mount
  useEffect(() => {
    setLoginEmail('');
    setLoginPassword('');
    setSignupEmail('');
    setSignupPassword('');
    setConfirmPassword('');
    const timer = setTimeout(() => {
      setLoginEmail('');
      setLoginPassword('');
      setSignupEmail('');
      setSignupPassword('');
      setConfirmPassword('');
    }, 150);
    return () => clearTimeout(timer);
  }, []);

  const toggleMode = (targetIsSignUp: boolean) => {
    setIsSignUp(targetIsSignUp);
    setIsForgotPassword(false);
    setLoginError('');
    setSignupError('');
    setForgotError('');
    setAdminRequestSuccess(false);
    setLoginEmail('');
    setLoginPassword('');
    setSignupEmail('');
    setSignupPassword('');
    setConfirmPassword('');

    // Update URL query string smoothly without reload
    const newUrl = targetIsSignUp ? '/signup' : '/login';
    window.history.replaceState(null, '', newUrl);
  };

  const handleSendOtp = async (targetEmail?: string) => {
    const emailToSend = (targetEmail || forgotEmail).trim();
    if (!emailToSend || !emailToSend.includes('@')) {
      setForgotError('Please enter a valid registered work email address.');
      return;
    }

    try {
      setForgotLoading(true);
      setForgotError('');
      const res = await api.auth.forgotPassword(emailToSend);
      setForgotEmail(emailToSend);
      setForgotStep('OTP_AND_PASSWORD');
      setResendCountdown(60);
      toastSuccess(res.message || '6-digit OTP code dispatched to your registered email!');
    } catch (err: any) {
      const msg = err.message || 'Failed to dispatch OTP. Please check the email address.';
      setForgotError(msg);
      toastError(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');

    const cleanOtp = forgotOtp.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      setForgotError('Please enter the 6-digit verification OTP sent to your email.');
      return;
    }

    if (!forgotNewPassword || forgotNewPassword.length < 6) {
      setForgotError('New password must be at least 6 characters long.');
      return;
    }

    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotError('Passwords do not match.');
      return;
    }

    try {
      setForgotLoading(true);
      await api.auth.resetPassword({
        email: forgotEmail.trim(),
        otp: cleanOtp,
        newPassword: forgotNewPassword,
      });
      setForgotStep('SUCCESS');
      toastSuccess('Your password has been successfully reset!');
    } catch (err: any) {
      const msg = err.message || 'Failed to reset password. Please verify your OTP code.';
      setForgotError(msg);
      toastError(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginPendingApproval(false);

    if (!loginEmail || !loginPassword) {
      setLoginError('Please enter both your work email and password.');
      return;
    }

    try {
      setLoginLoading(true);
      const res = await login({
        email: loginEmail,
        password: loginPassword,
        ...(loginOtpStep ? { otp: loginOtp } : {}),
      });
      if (res?.requiresOtp) {
        setLoginOtpStep(true);
        setLoginOtp('');
        toastSuccess(res.message || '6-digit verification OTP sent to your registered email.');
        return;
      }
      toastSuccess('Welcome to HROS! Signed in successfully.');
    } catch (err: any) {
      const rawMsg = err.message || 'Login failed. Please check your credentials.';
      const msg = cleanAuthMessage(rawMsg);
      setLoginError(msg);

      if (rawMsg.includes('netutechno@gmail.com') || rawMsg.includes('0107hros@gmail.com') || rawMsg.toLowerCase().includes('pending approval')) {
        setLoginPendingApproval(true);
      } else {
        toastError(msg);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');

    if (!fullName.trim() || !signupEmail.trim() || !signupPassword) {
      setSignupError('Please provide your full name, email, and password.');
      return;
    }

    if (signupPassword !== confirmPassword) {
      setSignupError('Passwords do not match.');
      return;
    }

    if (signupPassword.length < 6) {
      setSignupError('Password must be at least 6 characters.');
      return;
    }

    const cleanPhone = phone.trim().replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length !== 10) {
      setSignupError('Phone number must be exactly 10 digits.');
      return;
    }

    try {
      setSignupLoading(true);
      const res = await register({
        fullName,
        email: signupEmail,
        password: signupPassword,
        role,
        phone: cleanPhone || undefined,
        department: department.trim() || (role === 'ADMIN' ? 'Executive Administration' : undefined),
        jobTitle: jobTitle.trim() || (role === 'ADMIN' ? 'Workspace Administrator' : undefined),
      });

      if (res.requiresApproval) {
        setAdminRequestSuccess(true);
        setRegisteredEmail(signupEmail);
        toastSuccess('Admin authorization request dispatched for review!');
      } else {
        toastSuccess('Account created successfully! Welcome to HROS.');
      }
    } catch (err: any) {
      const rawMsg = err.message || 'Registration failed. Please check your details.';
      const msg = cleanAuthMessage(rawMsg);
      setSignupError(msg);
      toastError(msg);
    } finally {
      setSignupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden transition-colors">
      {/* Theme Toggle Top-Right */}
      <div className="absolute top-5 right-4 sm:top-6 sm:right-6 z-30">
        <ThemeToggle showLabel />
      </div>

      {/* Ambient background glows for glassy depth */}
      <div className="absolute -top-24 -left-24 w-[520px] h-[520px] bg-brand-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[460px] h-[460px] bg-sky-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-20 w-[500px] h-[500px] bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="sm:mx-auto sm:w-full sm:max-w-5xl relative z-10">
        {/* Mobile Segmented Glassy Toggle Bar */}
        <div className="md:hidden mb-6">
          <div className="relative flex rounded-2xl p-1 bg-slate-900/50 backdrop-blur-xl border border-white/15 shadow-lg">
            {/* Sliding Pill Indicator */}
            <div
              className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl bg-brand-600 shadow transition-transform duration-300 ease-out ${
                isSignUp ? 'translate-x-[calc(100%+8px)]' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              onClick={() => toggleMode(false)}
              className={`relative z-10 w-1/2 py-2.5 text-xs font-bold rounded-xl transition text-center ${
                !isSignUp ? 'text-brand-text' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => toggleMode(true)}
              className={`relative z-10 w-1/2 py-2.5 text-xs font-bold rounded-xl transition text-center ${
                isSignUp ? 'text-brand-text' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign Up
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Glassmorphic Diagonal Wipe Card */}
        <div className="relative w-full rounded-3xl overflow-hidden shadow-[0_25px_70px_-15px_rgba(2,16,36,0.55)] border border-white/20 dark:border-white/10 ring-1 ring-inset ring-white/15 bg-slate-900/45 backdrop-blur-2xl transition-all duration-500 min-h-0 md:min-h-[660px] flex flex-col md:flex-row">
          {/* Subtle top glass specular highlight */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent z-30" />
          
          {/* ============================================================== */}
          {/* LEFT PANEL: SIGN IN FORM (Slides down into view on Login)       */}
          {/* ============================================================== */}
          <div
            className={`relative z-20 w-full md:w-1/2 p-5 sm:p-8 md:px-10 md:py-2 flex flex-col justify-center md:justify-evenly transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSignUp
                ? 'md:opacity-0 md:-translate-y-16 md:pointer-events-none hidden md:flex'
                : 'opacity-100 translate-y-0 pointer-events-auto flex'
            }`}
          >
            <div className="max-w-md w-full mx-auto mb-6 md:mb-0 flex justify-center md:justify-start">
              <Logo size="xl" href="/" />
            </div>
            <div className="max-w-md w-full mx-auto bg-slate-900 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 sm:p-7 border border-slate-800/80 dark:border-white/10 shadow-xl">
              {isForgotPassword ? (
                /* ============================================================== */
                /* FORGOT PASSWORD (OTP) VIEW                                      */
                /* ============================================================== */
                <div className="animate-in fade-in duration-300">
                  {forgotStep === 'EMAIL' && (
                    <div>
                      <div className="mb-6">
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-brand-600/15 text-brand-300 border border-brand-500/30 mb-2">
                          Account Recovery
                        </span>
                        <h2 className="text-2xl font-black text-slate-100 tracking-tight">Forgot Password</h2>
                        <p className="text-xs text-slate-400 mt-1">
                          Enter your registered email address (User or Admin). A 6-digit OTP will be sent to your inbox.
                        </p>
                      </div>

                      {forgotError && (
                        <div className="mb-4 p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-medium leading-relaxed">
                          {forgotError}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendOtp();
                        }}
                        className="space-y-4"
                      >
                        <Input
                          label="Registered Work Email"
                          type="email"
                          autoComplete="email"
                          required
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="name@company.com"
                          icon={<Mail className="w-4 h-4" />}
                        />

                        <Button
                          type="submit"
                          variant="primary"
                          size="lg"
                          isLoading={forgotLoading}
                          className="w-full mt-2 font-semibold"
                          icon={<ArrowRight className="w-4 h-4" />}
                        >
                          Send 6-Digit OTP
                        </Button>

                        <div className="text-center pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setIsForgotPassword(false);
                              setForgotError('');
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {forgotStep === 'OTP_AND_PASSWORD' && (
                    <div>
                      <div className="mb-5">
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-2">
                          Step 2: Enter OTP & New Password
                        </span>
                        <h2 className="text-2xl font-black text-slate-100 tracking-tight">Verify 6-Digit OTP</h2>
                        <div className="flex items-center justify-between text-xs text-slate-400 mt-1">
                          <span>
                            Sent to <strong className="text-slate-200">{forgotEmail}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setForgotStep('EMAIL');
                              setForgotError('');
                            }}
                            className="text-brand-400 hover:text-brand-300 font-semibold underline text-[11px]"
                          >
                            Change email
                          </button>
                        </div>
                      </div>

                      {forgotError && (
                        <div className="mb-4 p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-medium leading-relaxed">
                          {forgotError}
                        </div>
                      )}

                      <form onSubmit={handleResetPassword} className="space-y-3.5" autoComplete="off">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                              6-Digit OTP Code
                            </label>
                            {resendCountdown > 0 ? (
                              <span className="text-[11px] text-slate-500 font-medium">
                                Resend in {resendCountdown}s
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSendOtp()}
                                disabled={forgotLoading}
                                className="text-[11px] font-bold text-brand-400 hover:text-brand-300 transition"
                              >
                                Resend OTP
                              </button>
                            )}
                          </div>
                          <Input
                            type="text"
                            name="forgotOtp"
                            autoComplete="one-time-code"
                            inputMode="numeric"
                            required
                            maxLength={6}
                            value={forgotOtp}
                            onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder=""
                            className="font-mono text-center tracking-[0.4em] text-lg font-bold"
                            icon={<KeyRound className="w-4 h-4" />}
                          />
                        </div>

                        <Input
                          label="New Password"
                          type={showForgotNewPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={forgotNewPassword}
                          onChange={(e) => setForgotNewPassword(e.target.value)}
                          placeholder="••••••••••••"
                          helperText="Min. 6 characters"
                          icon={<Lock className="w-4 h-4" />}
                          rightElement={
                            <button
                              type="button"
                              onClick={() => setShowForgotNewPassword((prev) => !prev)}
                              className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1"
                            >
                              {showForgotNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          }
                        />

                        <Input
                          label="Confirm New Password"
                          type={showForgotConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={forgotConfirmPassword}
                          onChange={(e) => setForgotConfirmPassword(e.target.value)}
                          placeholder="••••••••••••"
                          icon={<Lock className="w-4 h-4" />}
                          rightElement={
                            <button
                              type="button"
                              onClick={() => setShowForgotConfirmPassword((prev) => !prev)}
                              className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1"
                            >
                              {showForgotConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          }
                        />

                        <Button
                          type="submit"
                          variant="primary"
                          size="lg"
                          isLoading={forgotLoading}
                          className="w-full mt-2 font-semibold"
                          icon={<ArrowRight className="w-4 h-4" />}
                        >
                          Reset Password & Sign In
                        </Button>

                        <div className="text-center pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIsForgotPassword(false);
                              setForgotStep('EMAIL');
                              setForgotError('');
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {forgotStep === 'SUCCESS' && (
                    <div className="text-center py-6 space-y-5 animate-in fade-in duration-300">
                      <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl mx-auto flex items-center justify-center text-emerald-400 shadow-inner">
                        <CheckCircle2 className="w-9 h-9" />
                      </div>

                      <div>
                        <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-2">
                          Password Updated
                        </span>
                        <h3 className="text-xl font-black text-slate-100">Password Reset Complete!</h3>
                        <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                          Your password for <strong className="text-slate-100">{forgotEmail}</strong> has been updated. You can now log in with your new credentials.
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        className="w-full"
                        onClick={() => {
                          setLoginEmail(forgotEmail);
                          setIsForgotPassword(false);
                          setForgotStep('EMAIL');
                          setForgotError('');
                        }}
                        icon={<ArrowRight className="w-4 h-4" />}
                      >
                        Sign In Now
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                /* ============================================================== */
                /* NORMAL SIGN IN FORM                                            */
                /* ============================================================== */
                <>
                  <div className="mb-6">
                    <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-brand-600/15 text-brand-300 border border-brand-500/30 mb-2">
                      Welcome Back
                    </span>
                    <h2 className="text-2xl font-black text-slate-100 tracking-tight">Sign In to HROS</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Access your active projects, tasks, and reports
                    </p>
                  </div>

                  {/* Login Error / Pending Approval Alert */}
                  {loginError && (
                    <div
                      className={`mb-5 p-4 rounded-xl text-xs font-medium leading-relaxed border ${
                        loginPendingApproval
                          ? 'bg-amber-950/60 border-amber-800/80 text-amber-200'
                          : 'bg-rose-950/60 border-rose-800/80 text-rose-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {loginPendingApproval ? (
                          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                        )}
                        <div>
                          <p className="font-bold">
                            {loginPendingApproval ? 'Account Approval Required' : 'Sign In Failed'}
                          </p>
                          <p className="mt-0.5">{loginError}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleLoginSubmit} className="space-y-4" autoComplete="off">
                    {/* Hidden trap inputs to prevent browser from auto-filling credentials on load */}
                    <input
                      type="text"
                      name="fake_user_trap"
                      style={{ position: 'absolute', opacity: 0, height: 0, width: 0, zIndex: -1, pointerEvents: 'none' }}
                      tabIndex={-1}
                      aria-hidden="true"
                      autoComplete="off"
                    />
                    <input
                      type="password"
                      name="fake_pass_trap"
                      style={{ position: 'absolute', opacity: 0, height: 0, width: 0, zIndex: -1, pointerEvents: 'none' }}
                      tabIndex={-1}
                      aria-hidden="true"
                      autoComplete="new-password"
                    />

                    <Input
                      label="Work Email"
                      name="hros_login_email"
                      type="email"
                      autoComplete="off"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@company.com"
                      icon={<Mail className="w-4 h-4" />}
                    />

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setIsForgotPassword(true);
                            setForgotStep('EMAIL');
                            setForgotEmail(loginEmail || '');
                            setForgotError('');
                          }}
                          className="text-xs font-medium text-brand-400 hover:text-brand-300 transition"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <Input
                        name="hros_login_password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        disabled={loginOtpStep}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="••••••••••••"
                        icon={<Lock className="w-4 h-4" />}
                        rightElement={
                          <button
                            type="button"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                            title={showLoginPassword ? 'Hide password' : 'Show password'}
                          >
                            {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        }
                      />
                    </div>

                    {loginOtpStep && (
                      <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-3">
                        <p className="text-xs text-slate-300 leading-relaxed">
                          Enter the 6-digit verification OTP sent to <strong className="text-white">{loginEmail}</strong>.
                        </p>
                        <Input
                          label="6-Digit Login OTP"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={loginOtp}
                          onChange={(e) => setLoginOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="123456"
                          icon={<KeyRound className="w-4 h-4" />}
                        />
                        <div className="flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setLoginOtpStep(false);
                              setLoginOtp('');
                              setLoginError('');
                            }}
                            className="text-slate-400 hover:text-slate-200 transition"
                          >
                            Change credentials
                          </button>
                          <button
                            type="button"
                            disabled={loginLoading}
                            onClick={async () => {
                              try {
                                setLoginLoading(true);
                                setLoginError('');
                                const res = await login({ email: loginEmail, password: loginPassword });
                                if (res?.requiresOtp) {
                                  toastSuccess('New verification OTP sent to your email.');
                                }
                              } catch (err: any) {
                                setLoginError(cleanAuthMessage(err.message || 'Failed to resend OTP.'));
                              } finally {
                                setLoginLoading(false);
                              }
                            }}
                            className="font-semibold text-brand-400 hover:text-brand-300 transition"
                          >
                            Resend OTP
                          </button>
                        </div>
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      isLoading={loginLoading}
                      className="w-full mt-2 font-semibold"
                      icon={<ArrowRight className="w-4 h-4" />}
                    >
                      {loginOtpStep ? 'Verify OTP & Sign In' : 'Sign In'}
                    </Button>
                  </form>

                  <div className="mt-6 pt-5 border-t border-slate-800 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Protected by HROS Role-Based Access Control</span>
                  </div>

                  {/* Mobile link to switch to signup */}
                  <div className="md:hidden mt-4 text-center">
                    <p className="text-xs text-slate-400">
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => toggleMode(true)}
                        className="font-bold text-brand-400 hover:underline"
                      >
                        Create Account
                      </button>
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* RIGHT PANEL: SIGN UP FORM (Slides up into view on Sign Up)     */}
          {/* ============================================================== */}
          <div
            className={`relative z-20 w-full md:w-1/2 p-5 sm:p-8 md:p-10 flex flex-col justify-center transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              !isSignUp
                ? 'md:opacity-0 md:translate-y-16 md:pointer-events-none hidden md:flex'
                : 'opacity-100 translate-y-0 pointer-events-auto flex'
            }`}
          >
            <div className="max-w-md w-full mx-auto mb-6 flex justify-center md:justify-start">
              <Logo size="xl" href="/" />
            </div>
            <div className="max-w-md w-full mx-auto bg-slate-900 dark:bg-slate-900/90 backdrop-blur-xl rounded-2xl p-6 sm:p-7 border border-slate-800/80 dark:border-white/10 shadow-xl">
              {adminRequestSuccess ? (
                /* Success View when Registration Request is Submitted */
                <div className="text-center py-6 space-y-5 animate-in fade-in duration-300">
                  <div className="w-16 h-16 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl mx-auto flex items-center justify-center text-emerald-400 shadow-inner">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>

                  <div>
                    <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 mb-2">
                      Request Submitted
                    </span>
                    <h3 className="text-xl font-black text-slate-100">Registration Under Review</h3>
                    <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                      Your registration request for <strong>{registeredEmail}</strong> has been submitted for review.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-850/80 border border-slate-800 text-left text-xs space-y-1.5 text-slate-300">
                    <div className="flex items-center gap-2 text-amber-300 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Approval Pending</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      You cannot sign in until an administrator reviews and approves your account. Once approved, you will be able to log in to your dashboard.
                    </p>
                  </div>

                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={() => toggleMode(false)}
                    icon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Return to Sign In
                  </Button>
                </div>
              ) : (
                /* Main Sign Up Form */
                <>
                  <div className="mb-5">
                    <span className="inline-block px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-brand-600/15 text-brand-300 border border-brand-500/30 mb-2">
                      Create Account
                    </span>
                    <h2 className="text-2xl font-black text-slate-100 tracking-tight">Join HROS Workspace</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Fill out your details to submit your registration request
                    </p>
                  </div>

                  {signupError && (
                    <div className="mb-4 p-3.5 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs font-medium leading-relaxed">
                      {signupError}
                    </div>
                  )}

                  <form onSubmit={handleSignupSubmit} className="space-y-3.5" autoComplete="off">
                    {/* Hidden trap inputs to prevent browser from auto-filling credentials on load */}
                    <input
                      type="text"
                      name="fake_signup_username_trap"
                      style={{ position: 'absolute', opacity: 0, height: 0, width: 0, zIndex: -1, pointerEvents: 'none' }}
                      tabIndex={-1}
                      aria-hidden="true"
                      autoComplete="off"
                    />
                    <input
                      type="password"
                      name="fake_signup_password_trap"
                      style={{ position: 'absolute', opacity: 0, height: 0, width: 0, zIndex: -1, pointerEvents: 'none' }}
                      tabIndex={-1}
                      aria-hidden="true"
                      autoComplete="new-password"
                    />

                    <div className="p-3 rounded-xl bg-slate-850/60 border border-slate-800 text-xs text-slate-300 flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] leading-relaxed text-slate-400">
                        All new registrations are reviewed and authorized before workspace access is granted.
                      </p>
                    </div>

                    <Input
                      label="Full Name"
                      name="hros_signup_fullname"
                      type="text"
                      autoComplete="off"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jane Doe"
                      icon={<User className="w-4 h-4" />}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        label="Work Email"
                        name="hros_signup_email"
                        type="email"
                        autoComplete="off"
                        required
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="jane@company.com"
                        icon={<Mail className="w-4 h-4" />}
                      />

                      <Input
                        label="Phone Number"
                        name="hros_signup_phone"
                        type="tel"
                        autoComplete="off"
                        inputMode="numeric"
                        maxLength={10}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit mobile number"
                        icon={<Phone className="w-4 h-4" />}
                        labelRight={
                          phone.length > 0 ? (
                            <span className={cn('text-xs font-semibold', phone.length === 10 ? 'text-emerald-400' : 'text-amber-400')}>
                              {phone.length}/10 digits
                            </span>
                          ) : undefined
                        }
                        helperText={phone.length > 0 && phone.length < 10 ? `${10 - phone.length} more digit${10 - phone.length > 1 ? 's' : ''} required` : undefined}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        label="Password"
                        name="hros_signup_password"
                        type={showSignupPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        placeholder="••••••••"
                        icon={<Lock className="w-4 h-4" />}
                        rightElement={
                          <button
                            type="button"
                            onClick={() => setShowSignupPassword((prev) => !prev)}
                            className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1"
                          >
                            {showSignupPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        }
                      />

                      <Input
                        label="Confirm Password"
                        name="hros_signup_confirm_password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        icon={<Lock className="w-4 h-4" />}
                        rightElement={
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1"
                          >
                            {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        }
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      isLoading={signupLoading}
                      className="w-full mt-2 font-semibold"
                      icon={<ArrowRight className="w-4 h-4" />}
                    >
                      {role === 'ADMIN' ? 'Request Admin Access' : 'Create Account'}
                    </Button>
                  </form>

                  {/* Mobile link to switch to login */}
                  <div className="md:hidden mt-4 text-center">
                    <p className="text-xs text-slate-400">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => toggleMode(false)}
                        className="font-bold text-brand-400 hover:underline"
                      >
                        Sign In
                      </button>
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* DESKTOP CORNER-TO-CORNER DIAGONAL GLASS WIPE (UP & DOWN)       */}
          {/* ============================================================== */}
          {/* Left-Down / Top-Left corner-to-corner glass wedge:
              Visible on Sign Up; goes UP slowly when clicking Login */}
          <div
            aria-hidden="true"
            className={`hidden md:block pointer-events-none absolute inset-0 z-10 backdrop-blur-2xl transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSignUp ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
            }`}
            style={{
              clipPath: 'polygon(0% 0%, 100% 0%, 0% 100%)',
              background:
                'linear-gradient(135deg, rgba(2, 16, 36, 0.86) 0%, rgba(5, 38, 89, 0.82) 55%, rgba(30, 77, 123, 0.78) 100%)',
              boxShadow: 'inset 0 0 0 1px rgba(193, 232, 255, 0.2)',
            }}
          />

          {/* Right-Top / Bottom-Right corner-to-corner glass wedge:
              Comes DOWN slowly when clicking Login; goes UP when clicking Sign Up */}
          <div
            aria-hidden="true"
            className={`hidden md:block pointer-events-none absolute inset-0 z-10 backdrop-blur-2xl transition-all duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              !isSignUp ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
            }`}
            style={{
              clipPath: 'polygon(100% 0%, 100% 100%, 0% 100%)',
              background:
                'linear-gradient(135deg, rgba(2, 16, 36, 0.86) 0%, rgba(5, 38, 89, 0.82) 55%, rgba(30, 77, 123, 0.78) 100%)',
              boxShadow: 'inset 0 0 0 1px rgba(193, 232, 255, 0.2)',
            }}
          />

          {/* Overlay content panel aligned to the active corner half */}
          <div
            className={`hidden md:flex absolute top-0 bottom-0 w-1/2 z-30 p-10 flex-col justify-between pointer-events-none transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSignUp ? 'left-0 -translate-y-2' : 'left-1/2 translate-y-2'
            }`}
          >
            {/* Top spacer */}
            <div />

            {/* Middle Message that shifts based on state */}
            <div
              className={`pointer-events-auto space-y-4 my-auto transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isSignUp ? '-translate-y-3' : 'translate-y-3'
              }`}
            >
              {isSignUp ? (
                /* When on Sign Up: Show invitation to Sign In */
                <div className="space-y-4 animate-in fade-in duration-500">
                  <div className="w-12 h-12 rounded-2xl bg-[#052659] dark:bg-[#C1E8FF]/15 border border-[#052659]/30 dark:border-[#C1E8FF]/25 flex items-center justify-center text-[#C1E8FF] shadow-md">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <h3
                    className="text-3xl font-black !text-white tracking-tight"
                    style={{ color: '#FFFFFF', textShadow: '0 1px 3px rgba(2, 16, 36, 0.9), 0 2px 10px rgba(2, 16, 36, 0.7)' }}
                  >
                    <span style={{ color: '#FFFFFF' }}>Already part of HROS?</span>
                  </h3>
                  <p
                    className="text-sm text-[#C1E8FF] dark:text-[#7DA0CA] leading-relaxed max-w-sm"
                    style={{ textShadow: '0 1px 2px rgba(2, 16, 36, 0.75)' }}
                  >
                    Sign in with your verified credentials to access your real-time analytics, task boards, and member directories.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleMode(false)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C1E8FF] text-[#021024] font-bold text-sm shadow-lg hover:bg-white hover:scale-105 active:scale-95 transition-all"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Switch to Sign In</span>
                    </button>
                  </div>
                </div>
              ) : isForgotPassword ? (
                /* When on Forgot Password: Show Account Recovery Details */
                <div className="space-y-4 animate-in fade-in duration-500">
                  <div className="w-12 h-12 rounded-2xl bg-[#052659] dark:bg-[#C1E8FF]/15 border border-[#052659]/30 dark:border-[#C1E8FF]/25 flex items-center justify-center text-[#C1E8FF] shadow-md">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h3
                    className="text-3xl font-black !text-white tracking-tight"
                    style={{ color: '#FFFFFF', textShadow: '0 1px 3px rgba(2, 16, 36, 0.9), 0 2px 10px rgba(2, 16, 36, 0.7)' }}
                  >
                    <span style={{ color: '#FFFFFF' }}>Account Recovery &amp; OTP</span>
                  </h3>
                  <p
                    className="text-sm text-[#C1E8FF] dark:text-[#7DA0CA] leading-relaxed max-w-sm"
                    style={{ textShadow: '0 1px 2px rgba(2, 16, 36, 0.75)' }}
                  >
                    We verify password resets with a secure 6-digit One-Time Password dispatched directly to the registered User or Admin email.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        setForgotStep('EMAIL');
                        setForgotError('');
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C1E8FF] text-[#021024] font-bold text-sm shadow-lg hover:bg-white hover:scale-105 active:scale-95 transition-all"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* When on Sign In: Show invitation to Sign Up */
                <div className="space-y-4 animate-in fade-in duration-500">
                  <div className="w-12 h-12 rounded-2xl bg-[#052659] dark:bg-[#C1E8FF]/15 border border-[#052659]/30 dark:border-[#C1E8FF]/25 flex items-center justify-center text-[#C1E8FF] shadow-md">
                    <Users className="w-6 h-6" />
                  </div>
                  <h3
                    className="text-3xl font-black !text-white tracking-tight"
                    style={{ color: '#FFFFFF', textShadow: '0 1px 3px rgba(2, 16, 36, 0.9), 0 2px 10px rgba(2, 16, 36, 0.7)' }}
                  >
                    <span style={{ color: '#FFFFFF' }}>New to the Workspace?</span>
                  </h3>
                  <p
                    className="text-sm text-[#C1E8FF] dark:text-[#7DA0CA] leading-relaxed max-w-sm"
                    style={{ textShadow: '0 1px 2px rgba(2, 16, 36, 0.75)' }}
                  >
                    Create an account to join initiatives. Choose between standard <strong>User</strong> access or request <strong>Admin</strong> governance.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => toggleMode(true)}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C1E8FF] text-[#021024] font-bold text-sm shadow-lg hover:bg-white hover:scale-105 active:scale-95 transition-all"
                    >
                      <span>Create Account</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom spacer */}
            <div />
          </div>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-center text-xs text-slate-500 mt-6">
          <span>HROS Workspace &bull; Enterprise-grade role-based access control</span>
        </div>
      </div>
    </div>
  );
}
