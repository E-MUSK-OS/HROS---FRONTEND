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
      'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)] disabled:opacity-55 disabled:cursor-not-allowed select-none active:scale-[0.98] text-center max-w-full cursor-pointer';

    const variants = {
      primary:
        'hros-brand-cta bg-[var(--primary)] hover:bg-[var(--primary-hover)] active:bg-[var(--primary-active)] !text-[var(--primary-foreground)] font-bold shadow-md',
      secondary:
        'bg-[var(--secondary)] hover:bg-[var(--secondary-hover)] text-[var(--secondary-foreground)] border border-[var(--border-default)] font-semibold',
      outline:
        'border border-[var(--border-strong)] bg-transparent hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] font-semibold',
      danger:
        'bg-[var(--danger-base)] hover:bg-[var(--danger-hover)] !text-white shadow-md border border-[var(--danger-base)]',
      success:
        'bg-[var(--success-base)] hover:bg-[var(--success-hover)] !text-white shadow-md border border-[var(--success-base)]',
      ghost:
        'bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]',
      amber:
        'bg-amber-500 hover:bg-amber-400 !text-slate-950 font-bold border border-amber-400/50 shadow-md',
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
