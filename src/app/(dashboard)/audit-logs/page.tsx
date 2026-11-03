'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AuditLogsPage() {
  const router = useRouter();
  const { isSuperAdmin } = useAuth();

  useEffect(() => {
    router.replace(isSuperAdmin ? '/master-admin' : '/dashboard');
  }, [router, isSuperAdmin]);

  return null;
}
