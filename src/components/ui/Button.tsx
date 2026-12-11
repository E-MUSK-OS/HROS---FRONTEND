import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'success' | 'amber';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      icon,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98] text-center max-w-full';

    const variants = {
      primary:
        'hros-brand-cta font-bold focus:ring-[#2563EB]',
      secondary:
        'hros-glass-panel text-[#052659] dark:text-[#C1E8FF] hover:text-[#021024] dark:hover:text-white focus:ring-[#7DA0CA] font-semibold',
      outline:
        'border border-[#7DA0CA]/50 dark:border-white/15 hover:bg-[#C1E8FF]/30 dark:hover:bg-white/10 text-[#052659] dark:text-[#C1E8FF] focus:ring-[#7DA0CA] font-semibold',
      danger:
        'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20 border border-rose-500/30 focus:ring-rose-500',
      success:
        'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 border border-emerald-500/30 focus:ring-emerald-500',
      ghost:
        'text-[#1E4D7B] dark:text-[#7DA0CA] hover:text-[#021024] dark:hover:text-white hover:bg-[#C1E8FF]/25 dark:hover:bg-white/10 focus:ring-[#7DA0CA]',
      amber:
        'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-400/50 shadow-lg shadow-amber-500/20 focus:ring-amber-500',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[36px] sm:min-h-0',
      md: 'text-sm px-4 py-2 gap-2 min-h-[44px] sm:min-h-0',
      lg: 'text-base px-6 py-2.5 gap-2.5 min-h-[44px] sm:min-h-0',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
        {!isLoading && icon && <span className="shrink-0">{icon}</span>}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
