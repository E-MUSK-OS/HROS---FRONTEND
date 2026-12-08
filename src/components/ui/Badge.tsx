  import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?:
    | 'default'
    | 'primary'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'purple'
    | 'slate';
  size?: 'sm' | 'md';
  className?: string;
}

export function Badge({ children, variant = 'default', size = 'md', className }: BadgeProps) {
  const variants = {
    default: 'bg-slate-800 text-slate-300 border-slate-700',
    primary: 'bg-brand-950/80 text-brand-300 border-brand-800/60',
    success: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60',
    warning: 'bg-amber-950/80 text-amber-300 border-amber-800/60',
    danger: 'bg-rose-950/80 text-rose-300 border-rose-800/60',
    info: 'bg-sky-950/80 text-sky-300 border-sky-800/60',
    purple: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/35',
    slate: 'bg-slate-800/60 text-slate-400 border-slate-700/50',
  };

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-semibold',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md border tracking-wide uppercase whitespace-nowrap shrink-0',
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'COMPLETED':
    case 'APPROVED':
    case 'ACTIVE':
    case 'RESOLVED':
      return <Badge variant="success">{status.replace('_', ' ')}</Badge>;
    case 'IN_PROGRESS':
    case 'UNDER_REVIEW':
    case 'BLOCKED':
    case 'CHANGES_REQUESTED':
      return <Badge variant="warning">{status.replace('_', ' ')}</Badge>;
    case 'IN_REVIEW':
    case 'SUBMITTED':
      return <Badge variant="purple">In Review</Badge>;
    case 'TODO':
    case 'PLANNING':
    case 'PENDING':
      return <Badge variant="info">{status.replace('_', ' ')}</Badge>;
    case 'CANCELLED':
    case 'REJECTED':
    case 'SUSPENDED':
    case 'EXPIRED':
      return <Badge variant="danger">{status.replace('_', ' ')}</Badge>;
    default:
      return <Badge variant="slate">{status}</Badge>;
  }
}

export function PriorityBadge({ priority }: { priority: string }) {
  switch (priority) {
    case 'URGENT':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/35 px-2.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
          URGENT
        </span>
      );
    case 'HIGH':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/15 border border-rose-500/35 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span>
          HIGH
        </span>
      );
    case 'MEDIUM':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-500/15 border border-blue-500/35 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
          MEDIUM
        </span>
      );
    case 'LOW':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4D7B] dark:text-[#7DA0CA] bg-slate-500/10 border border-slate-500/25 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#5483B3] shrink-0"></span>
          LOW
        </span>
      );
    default:
      return <Badge variant="slate">{priority}</Badge>;
  }
}
