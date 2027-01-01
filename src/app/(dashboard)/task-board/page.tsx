'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TaskBoardRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/tasks?tab=board');
  }, [router]);

  return null;
}
