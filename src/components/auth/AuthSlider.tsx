'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Logo } from '@/components/ui/Logo';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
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

function validatePasswordComplexity(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one capital letter.';
  }
  if (!/\d/.test(password)) {
    return 'Password must contain at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must contain at least one special character.';
  }
  return null;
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
  const loginScreenRef = useRef<HTMLDivElement>(null);
  const signupScreenRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);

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

  // Keep inactive screen inert for keyboard & screen readers
  useEffect(() => {
    const loginEl = loginScreenRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    const signupEl = signupScreenRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (loginEl) loginEl.inert = isSignUp;
    if (signupEl) signupEl.inert = !isSignUp;
  }, [isSignUp]);

  const toggleMode = async (targetIsSignUp: boolean) => {
    if (busyRef.current || targetIsSignUp === isSignUp) return;

    const outgoingEl = isSignUp ? signupScreenRef.current : loginScreenRef.current;
    const incomingEl = targetIsSignUp ? signupScreenRef.current : loginScreenRef.current;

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

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!outgoingEl || !incomingEl || prefersReduced || typeof outgoingEl.animate !== 'function') {
      if (outgoingEl) {
        outgoingEl.style.visibility = 'hidden';
        outgoingEl.style.pointerEvents = 'none';
      }
      if (incomingEl) {
        incomingEl.style.visibility = 'visible';
        incomingEl.style.pointerEvents = 'auto';
      }
      setIsSignUp(targetIsSignUp);
      requestAnimationFrame(() => {
        const firstInput = incomingEl?.querySelector<HTMLInputElement>(
          'input:not([type="hidden"]):not([disabled])'
        );
        firstInput?.focus({ preventScroll: true });
      });
      return;
    }

    busyRef.current = true;

    const isNarrow = window.innerWidth < 760;
    const angle = isNarrow ? 20 : 35;
    const dir = targetIsSignUp ? 1 : -1;

    outgoingEl.style.visibility = 'visible';
    outgoingEl.style.zIndex = '10';
    outgoingEl.style.pointerEvents = 'none';

    incomingEl.style.visibility = 'visible';
    incomingEl.style.zIndex = '20';
    incomingEl.style.pointerEvents = 'none';

    const timing: KeyframeAnimationOptions = {
      duration: 900,
      easing: 'cubic-bezier(0.76, 0, 0.24, 1)',
      fill: 'forwards',
    };

    const outAnim = outgoingEl.animate(
      [
        { transform: 'none', opacity: 1 },
        {
          transform: `translateX(${-60 * dir}%) rotateY(${angle * dir}deg) scale(0.7)`,
          opacity: 0,
        },
      ],
      timing
    );

    const inAnim = incomingEl.animate(
      [
        {
          transform: `translateX(${60 * dir}%) rotateY(${-angle * dir}deg) scale(0.7)`,
          opacity: 0,
        },
        { transform: 'none', opacity: 1 },
      ],
      timing
    );

    // Staggered reveal on .rv elements inside the incoming screen
    const revealItems = Array.from(incomingEl.querySelectorAll<HTMLElement>('.rv'));
    const revealAnims = revealItems.map((el, idx) =>
      el.animate(
        [
          { transform: 'translateY(22px)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        {
          duration: 700,
          delay: 380 + idx * 70,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        }
      )
    );

    try {
      await Promise.all([outAnim.finished, inAnim.finished]);
    } catch {
      // Ignore cancelled animations
    }

    outgoingEl.style.visibility = 'hidden';
    outgoingEl.style.zIndex = '0';
    outgoingEl.style.pointerEvents = 'none';

    incomingEl.style.visibility = 'visible';
    incomingEl.style.zIndex = '20';
    incomingEl.style.pointerEvents = 'auto';

    outAnim.cancel();
    inAnim.cancel();
    revealAnims.forEach((a) => {
      try {
        a.cancel();
      } catch {
        // ignore
      }
    });

    setIsSignUp(targetIsSignUp);
    busyRef.current = false;

    requestAnimationFrame(() => {
      const firstInput = incomingEl.querySelector<HTMLInputElement>(
        'input:not([type="hidden"]):not([disabled])'
      );
      firstInput?.focus({ preventScroll: true });
    });
  };

  const toggleForgotPassword = async (targetForgot: boolean) => {
    if (busyRef.current || targetForgot === isForgotPassword) return;
    const screenEl = loginScreenRef.current;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!screenEl || prefersReduced || typeof screenEl.animate !== 'function') {
      setIsForgotPassword(targetForgot);
      setForgotStep('EMAIL');
      setForgotError('');
      if (targetForgot) {
        setForgotEmail(loginEmail || '');
      }
      return;
    }

    busyRef.current = true;
    const isNarrow = window.innerWidth < 760;
    const angle = isNarrow ? 20 : 35;
    const dir = targetForgot ? 1 : -1;

    const outAnim = screenEl.animate(
      [
        { transform: 'none', opacity: 1 },
        {
          transform: `translateX(${-60 * dir}%) rotateY(${angle * dir}deg) scale(0.7)`,
          opacity: 0,
        },
      ],
      { duration: 450, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' }
    );

    try {
      await outAnim.finished;
    } catch {
      // ignore
    }

    setIsForgotPassword(targetForgot);
    setForgotStep('EMAIL');
    setForgotError('');
    if (targetForgot) {
      setForgotEmail(loginEmail || '');
    }
    outAnim.cancel();

    const inAnim = screenEl.animate(
      [
        {
          transform: `translateX(${60 * dir}%) rotateY(${-angle * dir}deg) scale(0.7)`,
          opacity: 0,
        },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 450, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' }
    );

    const revealItems = Array.from(screenEl.querySelectorAll<HTMLElement>('.rv'));
    const revealAnims = revealItems.map((el, idx) =>
      el.animate(
        [
          { transform: 'translateY(16px)', opacity: 0 },
          { transform: 'translateY(0)', opacity: 1 },
        ],
        {
          duration: 500,
          delay: 120 + idx * 55,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        }
      )
    );

    try {
      await inAnim.finished;
    } catch {
      // ignore
    }

    inAnim.cancel();
    revealAnims.forEach((a) => {
      try {
        a.cancel();
      } catch {
        // ignore
      }
    });

    busyRef.current = false;
    requestAnimationFrame(() => {
      const firstInput = screenEl.querySelector<HTMLInputElement>(
        'input:not([type="hidden"]):not([disabled])'
      );
      firstInput?.focus({ preventScroll: true });
    });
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

    const pwdError = validatePasswordComplexity(forgotNewPassword);
    if (pwdError) {
      setForgotError(pwdError);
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

    const loginPwdError = validatePasswordComplexity(loginPassword);
    if (loginPwdError) {
      setLoginError(loginPwdError);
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

    const signupPwdError = validatePasswordComplexity(signupPassword);
    if (signupPwdError) {
      setSignupError(signupPwdError);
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
    <div className="min-h-screen bg-[#EAF4FC] dark:bg-[#05080f] flex flex-col justify-center py-8 sm:py-10 px-3 sm:px-6 lg:px-8 relative overflow-hidden transition-colors">
      {/* Ambient background glows */}
      <div className="absolute -top-24 -left-24 w-[520px] h-[520px] bg-[#2563eb]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-[460px] h-[460px] bg-[#cfe8ff]/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-20 w-[500px] h-[500px] bg-[#2563eb]/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container */}
      <div className="sm:mx-auto w-full max-w-[1120px] relative z-10">
        {/* Mobile Segmented Glassy Toggle Bar */}
        <div className="min-[760px]:hidden mb-4 sm:mb-5">
          <div className="relative flex rounded-2xl p-1 hros-glass-panel-strong shadow-lg">
            {/* Sliding Pill Indicator */}
            <div
              className={`absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-xl hros-brand-cta shadow transition-transform duration-150 ease-out ${
                isSignUp ? 'translate-x-[calc(100%+8px)]' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              onClick={() => toggleMode(false)}
              className={`relative z-10 w-1/2 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-75 cursor-pointer text-center touch-manipulation ${
                !isSignUp ? 'text-white' : 'text-[#1E4D7B] dark:text-[#7DA0CA] hover:bg-[#2563eb]/10 dark:hover:bg-white/10 hover:text-[#021024] dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => toggleMode(true)}
              className={`relative z-10 w-1/2 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-75 cursor-pointer text-center touch-manipulation ${
                isSignUp ? 'text-white' : 'text-[#1E4D7B] dark:text-[#7DA0CA] hover:bg-[#2563eb]/10 dark:hover:bg-white/10 hover:text-[#021024] dark:hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>
        </div>

        {/* 3D Carousel Stage */}
        <div
          style={{ perspective: '1800px' }}
          className="relative w-full"
        >
          <div className="relative w-full rounded-2xl sm:rounded-[28px] border border-[#7DA0CA]/40 dark:border-[#cfe8ff]/15 shadow-[0_25px_70px_-15px_rgba(2,16,36,0.22)] dark:shadow-[0_30px_90px_-20px_rgba(0,0,0,0.85)] overflow-hidden grid grid-cols-1 min-h-0 md:min-h-[620px]">
            {/* ============================================================== */}
            {/* SCREEN 1: SIGN IN TO HROS (Two-Column 3D Carousel Slide)       */}
            {/* ============================================================== */}
            <div
              ref={loginScreenRef}
              aria-hidden={isSignUp}
              style={{
                visibility: isSignUp ? 'hidden' : 'visible',
                zIndex: isSignUp ? 0 : 20,
                pointerEvents: isSignUp ? 'none' : 'auto',
              }}
              className={`col-start-1 row-start-1 w-full bg-white dark:bg-[#0a0f1c] grid-cols-1 min-[760px]:grid-cols-12 min-h-0 md:min-h-[620px] ${
                isSignUp ? 'hidden min-[760px]:grid' : 'grid'
              }`}
            >
              {/* Left Column: Sign In Form (Clean Reference Spacing) */}
              <div className="min-[760px]:col-span-7 px-4 pt-5 pb-6 sm:px-8 sm:py-8 md:px-10 lg:px-12 flex flex-col justify-start min-[760px]:justify-center">
                <div className="rv min-[760px]:hidden max-w-[480px] w-full mx-auto mb-6 flex justify-center">
                  <Logo size="lg" href="/" />
                </div>
                <div className="rv max-w-[480px] w-full mx-auto">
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
                            onClick={() => toggleForgotPassword(false)}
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
                            onClick={() => toggleForgotPassword(false)}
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
                  <div className="mb-6 sm:mb-9">
                    <span className="block text-xs sm:text-sm font-bold uppercase tracking-[0.16em] sm:tracking-[0.18em] text-[#2563eb] dark:text-[#7DA0CA] mb-2 sm:mb-3">
                      Welcome Back
                    </span>
                    <h2 className="text-3xl leading-tight sm:text-4xl font-black text-[#021024] dark:text-white tracking-tight">
                      Sign In to HROS
                    </h2>
                    <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] mt-2 sm:mt-3 leading-relaxed">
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
                          onClick={() => toggleForgotPassword(true)}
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
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                            className="relative z-20 cursor-pointer text-[#1E4D7B] hover:text-[#052659] dark:text-slate-400 dark:hover:text-slate-200 transition focus:outline-none p-1.5 rounded-md"
                            title={showLoginPassword ? 'Hide password' : 'Show password'}
                            aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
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
                      className="w-full mt-2 font-semibold hover:-translate-y-0.5 transition-all duration-100"
                      icon={<ArrowRight className="w-4 h-4" />}
                    >
                      {loginOtpStep ? 'Verify OTP & Sign In' : 'Sign In'}
                    </Button>
                  </form>

                  {/* OR Divider + Switch link to Create Account */}
                  <div className="mt-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-[#7DA0CA]/25 dark:bg-[#cfe8ff]/10" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E4D7B]/70 dark:text-[#7DA0CA]/70">
                      OR
                    </span>
                    <div className="h-px flex-1 bg-[#7DA0CA]/25 dark:bg-[#cfe8ff]/10" />
                  </div>
                  <div className="mt-5 text-center">
                    <p className="text-sm text-[#1E4D7B] dark:text-slate-400">
                      Don&apos;t have an account?{' '}
                      <button
                        type="button"
                        onClick={() => toggleMode(true)}
                        className="font-bold text-[#2563eb] dark:text-[#cfe8ff] hover:underline cursor-pointer"
                      >
                        Create account
                      </button>
                    </p>
                  </div>
                </>
              )}
                </div>
              </div>

              {/* Right Column: Decorative Dark-Blue Panel (Hidden < 760px) */}
              <div className="auth-dark-panel hidden min-[760px]:flex min-[760px]:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#061229] via-[#0a1836] to-[#05080f] border-l border-[#cfe8ff]/10 p-10 sm:p-12 lg:p-14 flex-col justify-center gap-10">
                <div className="rv relative z-10 [&_span]:!text-white">
                  <Logo size="xl" href="/" />
                </div>

                {/* Left-Aligned Editorial Invitation Copy */}
                <div className="relative z-10 flex flex-col items-start text-left space-y-5">
                  <div className="rv w-10 h-10 rounded-xl bg-[#2563eb]/20 border border-[#cfe8ff]/25 flex items-center justify-center text-[#cfe8ff] shadow-md">
                    {isForgotPassword ? <KeyRound className="w-5 h-5" /> : <Users className="w-5 h-5" />}
                  </div>
                  <h3 className="rv text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-[1.15]">
                    {isForgotPassword ? 'Account Recovery & OTP' : 'New to the Workspace?'}
                  </h3>
                  <p className="rv text-base lg:text-lg text-[#cfe8ff]/85 leading-relaxed max-w-[420px]">
                    {isForgotPassword
                      ? 'We verify password resets with a secure 6-digit One-Time Password dispatched directly to the registered User or Admin email.'
                      : 'Create an account to join initiatives. Choose between standard User access or request Admin governance.'}
                  </p>
                  <div className="rv pt-4">
                    {isForgotPassword ? (
                      <button
                        type="button"
                        onClick={() => toggleForgotPassword(false)}
                        className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#cfe8ff] text-[#05080f] font-bold text-base shadow-lg hover:bg-white hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                        <span>Back to Sign In</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleMode(true)}
                        className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#cfe8ff] text-[#05080f] font-bold text-base shadow-lg hover:bg-white hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
                      >
                        <span>Create account</span>
                        <ArrowRight className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* SCREEN 2: CREATE YOUR ACCOUNT (Two-Column 3D Carousel Slide)   */}
            {/* ============================================================== */}
            <div
              ref={signupScreenRef}
              aria-hidden={!isSignUp}
              style={{
                visibility: !isSignUp ? 'hidden' : 'visible',
                zIndex: !isSignUp ? 0 : 20,
                pointerEvents: !isSignUp ? 'none' : 'auto',
              }}
              className={`col-start-1 row-start-1 w-full bg-white dark:bg-[#0a0f1c] grid-cols-1 min-[760px]:grid-cols-12 min-h-0 md:min-h-[620px] ${
                !isSignUp ? 'hidden min-[760px]:grid' : 'grid'
              }`}
            >
              {/* Right Column: Sign Up Form (Alternating Opposite Side) */}
              <div className="min-[760px]:col-span-7 min-[760px]:order-2 px-4 pt-5 pb-6 sm:px-8 sm:py-8 md:px-10 lg:px-12 flex flex-col justify-start min-[760px]:justify-center">
                <div className="rv min-[760px]:hidden max-w-[480px] w-full mx-auto mb-6 flex justify-center">
                  <Logo size="lg" href="/" />
                </div>
                <div className="rv max-w-[480px] w-full mx-auto">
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
                  <div className="mb-6 sm:mb-8">
                    <span className="block text-xs sm:text-sm font-bold uppercase tracking-[0.16em] sm:tracking-[0.18em] text-[#2563eb] dark:text-[#7DA0CA] mb-2 sm:mb-2.5">
                      Create Account
                    </span>
                    <h2 className="text-3xl sm:text-4xl font-black text-[#021024] dark:text-white tracking-tight">
                      Join HROS Workspace
                    </h2>
                    <p className="text-sm sm:text-base text-[#1E4D7B] dark:text-[#7DA0CA] mt-2 sm:mt-3 leading-relaxed">
                      Create your account to access your workspace.
                    </p>
                  </div>

                  {signupError && (
                    <div className="mb-5 p-4 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-sm font-medium leading-relaxed">
                      {signupError}
                    </div>
                  )}

                  <form onSubmit={handleSignupSubmit} className="space-y-5" autoComplete="off">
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
                      className="w-full mt-2 font-semibold hover:-translate-y-0.5 transition-all duration-100"
                      icon={<ArrowRight className="w-4 h-4" />}
                    >
                      {role === 'ADMIN' ? 'Request Admin Access' : 'Create Account'}
                    </Button>
                  </form>

                  {/* OR Divider + Switch link to Sign In */}
                  <div className="mt-5 flex items-center gap-3">
                    <div className="h-px flex-1 bg-[#7DA0CA]/25 dark:bg-[#cfe8ff]/10" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#1E4D7B]/70 dark:text-[#7DA0CA]/70">
                      OR
                    </span>
                    <div className="h-px flex-1 bg-[#7DA0CA]/25 dark:bg-[#cfe8ff]/10" />
                  </div>
                  <div className="mt-5 text-center">
                    <p className="text-sm text-[#1E4D7B] dark:text-slate-400">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => toggleMode(false)}
                        className="font-bold text-[#2563eb] dark:text-[#cfe8ff] hover:underline cursor-pointer"
                      >
                        Sign in
                      </button>
                    </p>
                  </div>
                </>
              )}
                </div>
              </div>

              {/* Left Column: Decorative Dark-Blue Panel (Hidden < 760px) */}
              <div className="auth-dark-panel hidden min-[760px]:flex min-[760px]:col-span-5 min-[760px]:order-1 relative overflow-hidden bg-gradient-to-br from-[#061229] via-[#0a1836] to-[#05080f] border-r border-[#cfe8ff]/10 p-10 sm:p-12 lg:p-14 flex-col justify-center gap-10">
                <div className="rv relative z-10 [&_span]:!text-white">
                  <Logo size="xl" href="/" />
                </div>

                {/* Left-Aligned Editorial Invitation Copy */}
                <div className="relative z-10 flex flex-col items-start text-left space-y-5">
                  <div className="rv w-10 h-10 rounded-xl bg-[#2563eb]/20 border border-[#cfe8ff]/25 flex items-center justify-center text-[#cfe8ff] shadow-md">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="rv text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-[1.15]">
                    Already part of HROS?
                  </h3>
                  <p className="rv text-base lg:text-lg text-[#cfe8ff]/85 leading-relaxed max-w-[420px]">
                    Sign in with your verified credentials to access your real-time analytics, task boards, and member directories.
                  </p>
                  <div className="rv pt-4">
                    <button
                      type="button"
                      onClick={() => toggleMode(false)}
                      className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl bg-[#cfe8ff] text-[#05080f] font-bold text-base shadow-lg hover:bg-white hover:-translate-y-0.5 active:scale-95 transition-all cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5" />
                      <span>Sign in</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
