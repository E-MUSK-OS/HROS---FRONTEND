import React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelRight?: React.ReactNode;
  error?: string;
  helperText?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, labelRight, error, helperText, icon, rightElement, id, autoComplete, ...props }, ref) => {
    const generatedId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {(label || labelRight) && (
          <div className="flex items-center justify-between gap-2">
            {label ? (
              <label htmlFor={generatedId} className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-200">
                {label}
              </label>
            ) : <span />}
            {labelRight && <div className="text-right">{labelRight}</div>}
          </div>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute inset-y-0 left-0 z-10 pl-3.5 flex items-center pointer-events-none text-[#1E4D7B] dark:text-[#7DA0CA]">
              {icon}
            </div>
          )}
          <input
            id={generatedId}
            ref={ref}
            autoComplete={autoComplete ?? 'off'}
            className={cn(
              'w-full bg-white/80 dark:bg-[#021024]/60 backdrop-blur-md border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/15 rounded-xl px-4 py-2.5 text-sm text-[#021024] dark:text-white placeholder-[#5483B3] dark:placeholder-[#7DA0CA]/60 transition-all duration-200',
              'focus:outline-none focus:border-[#2563EB] dark:focus:border-[#C1E8FF]/50 focus:ring-2 focus:ring-[#2563EB]/15 focus:bg-white dark:focus:bg-[#021024]/80',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              icon && 'pl-10',
              rightElement && 'pr-11',
              error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500',
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-0 z-10 pr-3 flex items-center">
              {rightElement}
            </div>
          )}
        </div>
        {error && <p className="text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>}
        {!error && helperText && <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">{helperText}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, autoComplete, ...props }, ref) => {
    const generatedId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={generatedId} className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-200">
            {label}
          </label>
        )}
        <textarea
          id={generatedId}
          ref={ref}
          autoComplete={autoComplete ?? 'off'}
          className={cn(
            'w-full bg-white/80 dark:bg-[#021024]/60 backdrop-blur-md border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/15 rounded-xl px-4 py-2.5 text-sm text-[#021024] dark:text-white placeholder-[#5483B3] dark:placeholder-[#7DA0CA]/60 transition-all duration-200',
            'focus:outline-none focus:border-[#2563EB] dark:focus:border-[#C1E8FF]/50 focus:ring-2 focus:ring-[#2563EB]/15 focus:bg-white dark:focus:bg-[#021024]/80',
            'disabled:opacity-50',
            error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500',
            className
          )}
          {...props}
        />
        {error && <p className="text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>}
        {!error && helperText && <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">{helperText}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export { Select, type SelectProps, type SelectOption } from './Select';

