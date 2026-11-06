'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full';
  minHeight?: string;
  className?: string;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  minHeight,
  className,
}: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidths = {
    sm: 'max-w-md sm:max-w-lg',
    md: 'max-w-xl sm:max-w-2xl lg:max-w-3xl',
    lg: 'max-w-2xl sm:max-w-3xl lg:max-w-4xl',
    xl: 'max-w-3xl sm:max-w-4xl lg:max-w-5xl',
    '2xl': 'max-w-4xl sm:max-w-5xl lg:max-w-6xl',
    '3xl': 'max-w-5xl sm:max-w-6xl lg:max-w-7xl',
    '4xl': 'max-w-6xl sm:max-w-7xl',
    '5xl': 'max-w-7xl',
    full: 'max-w-[96vw]',
  };

  const minHeights: Record<string, string> = {
    sm: 'min-h-[260px] sm:min-h-[300px]',
    md: 'min-h-[500px] sm:min-h-[580px] lg:min-h-[620px]',
    lg: 'min-h-[540px] sm:min-h-[620px] lg:min-h-[660px]',
    xl: 'min-h-[580px] sm:min-h-[660px] lg:min-h-[720px]',
    '2xl': 'min-h-[620px] sm:min-h-[720px]',
    '3xl': 'min-h-[650px] sm:min-h-[750px]',
    '4xl': 'min-h-[680px] sm:min-h-[780px]',
    '5xl': 'min-h-[700px] sm:min-h-[800px]',
    full: 'min-h-[85vh]',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal Dialog Card */}
      <div
        className={cn(
          'relative w-full max-h-[92vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl z-10 transition-all transform animate-in fade-in zoom-in-95 my-auto',
          maxWidths[maxWidth] || 'max-w-xl sm:max-w-2xl lg:max-w-3xl',
          minHeight || minHeights[maxWidth] || 'min-h-[500px] sm:min-h-[580px] lg:min-h-[620px]',
          className
        )}
      >
        <div className="flex items-start justify-between gap-3 pb-3 sm:pb-4 border-b border-slate-800 shrink-0">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">{title}</h3>
            {description && <p className="text-xs text-slate-400 mt-0.5 sm:mt-1">{description}</p>}
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 sm:mt-5 overflow-y-auto flex-1 custom-scrollbar pr-0.5 flex flex-col">{children}</div>
      </div>
    </div>
  );
}
