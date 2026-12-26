import type { Metadata } from 'next';
import { HomeLanding } from '@/components/landing/HomeLanding';

export const metadata: Metadata = {
  title: 'HROS | Task Board, Real-Time Chat, Attendance & Payroll Workspace',
  description:
    'Run your workplace in one connected system: Task Board checklists with live workload and task hours, real-time team chat, leave approvals, biometric payroll, and performance reports.',
};

export default function HomePage() {
  return <HomeLanding />;
}
