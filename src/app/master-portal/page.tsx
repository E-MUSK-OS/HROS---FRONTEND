'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MasterPortalRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/master-admin');
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium">Directing to Master Admin Command Center...</p>
      </div>
    </div>
  );
}
