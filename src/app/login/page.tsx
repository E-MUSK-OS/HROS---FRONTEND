'use client';

import React, { Suspense } from 'react';
import { AuthSlider } from '@/components/auth/AuthSlider';
import { Logo } from '@/components/ui/Logo';

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
          <Logo size="lg" />
          <p className="mt-4 text-xs font-semibold text-slate-400 tracking-wider uppercase animate-pulse">
            Loading HROS Authentication...
          </p>
        </div>
      }
    >
      <AuthSlider initialMode="login" />
    </Suspense>
  );
}
