'use client';

import React from 'react';
import { useTheme } from '@/context/ThemeContext';
import { Sun, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ThemeToggle({
  className,
  showLabel = false,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl transition-all duration-200',
        showLabel ? 'px-3 py-2' : 'w-9 h-9 sm:w-auto sm:h-auto sm:p-2',
        'bg-slate-900 border border-slate-750 text-slate-300 hover:text-slate-100 hover:border-slate-600',
        'focus:outline-none focus:ring-2 focus:ring-brand-500/50 shadow-sm active:scale-95 select-none',
        className
      )}
      title={
        theme === 'dark'
          ? 'Dark Mode Active (Midnight Navy #021024). Click to switch to Light Mode'
          : 'Light Mode Active (Ice Blue #C1E8FF). Click to switch to Dark Mode'
      }
      aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
    >
      <div className="relative w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-500 transition-transform duration-300 hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-[#052659] transition-transform duration-300 hover:-rotate-12" />
        )}
      </div>
      {showLabel && (
        <span className="text-xs font-bold tracking-tight">
          {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
    </button>
  );
}
