'use client';

import React from 'react';
import { useTheme, Theme } from '@/context/ThemeContext';
import { Sun, Moon, Monitor } from 'lucide-react';
import { cn } from '@/lib/utils';

const THEME_META: Record<Theme, { label: string; next: string }> = {
  light: { label: 'Light', next: 'Switch to Dark mode' },
  dark: { label: 'Dark', next: 'Switch to System mode' },
  system: { label: 'System', next: 'Switch to Light mode' },
};

export function ThemeToggle({
  className,
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const meta = THEME_META[theme];

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl transition-all duration-200 cursor-pointer',
        showLabel ? 'px-3 py-2' : 'w-9 h-9 sm:w-auto sm:h-auto sm:p-2',
        'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-strong)]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] shadow-sm active:scale-95 select-none',
        className
      )}
      title={`Theme: ${meta.label} (${meta.next})`}
      aria-label={`Theme: ${meta.label}. ${meta.next}`}
    >
      <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
        {theme === 'light' && (
          <Sun className="w-4 h-4 text-amber-600 transition-transform duration-300" />
        )}
        {theme === 'dark' && (
          <Moon className="w-4 h-4 text-sky-400 transition-transform duration-300" />
        )}
        {theme === 'system' && (
          <Monitor className="w-4 h-4 text-[var(--text-secondary)] transition-transform duration-300" />
        )}
      </div>
      {showLabel && (
        <span className="text-xs font-bold tracking-tight">{meta.label}</span>
      )}
    </button>
  );
}
