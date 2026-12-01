'use client';

import React, { useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface CtaCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Styled conversion/CTA banner card with soft light/dark gradients,
 * subtle dot-grid texture, ambient corner glows, and cursor-tracking spotlight.
 */
export function CtaCard({ children, className }: CtaCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={cn(
        'relative overflow-hidden rounded-3xl p-8 sm:p-14 text-center transition-all duration-300',
        'bg-gradient-to-br from-[#EAF4FC] via-[#FFFFFF] to-[#DCEEFF]',
        'dark:bg-gradient-to-r dark:from-blue-950/75 dark:via-slate-900 dark:to-indigo-950/75',
        'border border-[#7DA0CA]/45 dark:border-blue-500/30',
        'shadow-[0_20px_50px_-15px_rgba(5,38,89,0.14)] dark:shadow-[0_25px_60px_-15px_rgba(37,99,235,0.22)]',
        'hover:-translate-y-0.5 hover:border-blue-500/50',
        className
      )}
    >
      {/* Subtle dot-grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35 dark:opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(59, 130, 246, 0.28) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* Ambient corner glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-sky-400/20 dark:bg-blue-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-72 h-72 rounded-full bg-blue-500/15 dark:bg-indigo-500/15 blur-3xl"
      />

      {/* Cursor-following spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: isHovered ? 1 : 0,
          background:
            'radial-gradient(500px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(59, 130, 246, 0.14), transparent 45%)',
        }}
      />

      {/* Top specular highlight line */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/60 to-transparent"
      />

      {/* Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
