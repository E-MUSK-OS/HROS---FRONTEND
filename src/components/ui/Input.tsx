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
  ({ className, label, labelRight, error, helperText, icon, rightElement, id, ...props }, ref) => {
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
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 dark:text-slate-400">
              {icon}
            </div>
          )}
          <input
            id={generatedId}
            ref={ref}
            className={cn(
              'w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 transition-all duration-200',
              'focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:bg-slate-900',
              'disabled:opacity-50 disabled:bg-slate-950 disabled:cursor-not-allowed',
              icon && 'pl-10',
              rightElement && 'pr-11',
              error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500',
              className
            )}
            {...props}
          />
          {rightElement && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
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
  ({ className, label, error, helperText, id, ...props }, ref) => {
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
          className={cn(
            'w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-500 transition-all duration-200',
            'focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:bg-slate-900',
            'disabled:opacity-50 disabled:bg-slate-950',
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

