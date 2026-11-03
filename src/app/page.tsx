'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Logo } from '@/components/ui/Logo';

export default function RootPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    if (user) {
      router.replace('/dashboard');
      return;
    }

    // If setup was already confirmed in previous session, route immediately to login
    if (typeof window !== 'undefined' && localStorage.getItem('hros_setup_done') === 'true') {
      router.replace('/login');
      return;
    }

    // Check if initial admin setup is required
    api.auth
      .checkSetup()
      .then((res) => {
        if (!res.adminExists) {
          router.replace('/setup');
        } else {
          if (typeof window !== 'undefined') {
            localStorage.setItem('hros_setup_done', 'true');
          }
          router.replace('/login');
        }
      })
      .catch(() => {
        router.replace('/login');
      });
  }, [user, loading, router]);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="flex flex-col items-center gap-4 animate-pulse">
        <Logo size="lg" />
        <p className="text-sm text-[#1E4D7B] dark:text-slate-300 font-medium">Loading workspace...</p>
      </div>
    </div>
  );
}
