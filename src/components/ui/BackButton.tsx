'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BackButtonProps {
  href?: string;
  onClick?: () => void;
  label?: string;
  iconOnly?: boolean;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

export function BackButton({
  href,
  onClick,
  label = 'Back',
  iconOnly = false,
  ariaLabel,
  title,
  className,
}: BackButtonProps) {
  const sharedClasses = cn(
    'hros-brand-cta bg-[var(--primary)] hover:bg-[var(--primary-hover)] active:bg-[var(--primary-active)] !text-[var(--primary-foreground)] font-bold shadow-md',
    'inline-flex items-center justify-center shrink-0 rounded-xl h-9 transition-all duration-200 select-none active:scale-[0.98] group cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)]',
    iconOnly ? 'w-9' : 'px-[14px] gap-2 text-sm',
    className
  );

  const content = (
    <>
      <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 shrink-0" />
      {!iconOnly && <span>{label}</span>}
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label={ariaLabel || (iconOnly ? label : undefined)}
        title={title}
        className={sharedClasses}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || (iconOnly ? label : undefined)}
      title={title}
      className={sharedClasses}
    >
      {content}
    </button>
  );
}

