'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | 'full';
  className?: string;
  overflowVisible?: boolean;
  hideHeader?: boolean;
  disableClose?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  className,
  overflowVisible = false,
  hideHeader = false,
  disableClose = false,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, disableClose]);

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  const maxWidths = {
    sm: 'max-w-lg sm:max-w-xl',
    md: 'max-w-2xl sm:max-w-3xl lg:max-w-4xl',
    lg: 'max-w-3xl sm:max-w-4xl lg:max-w-5xl',
    xl: 'max-w-4xl sm:max-w-5xl lg:max-w-6xl',
    '2xl': 'max-w-5xl sm:max-w-6xl lg:max-w-7xl',
    '3xl': 'max-w-6xl sm:max-w-7xl',
    '4xl': 'max-w-7xl',
    '5xl': 'max-w-[92vw]',
    full: 'max-w-[96vw]',
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#021024]/75 backdrop-blur-sm transition-opacity"
        onClick={() => {
          if (!disableClose) onClose();
        }}
        aria-hidden="true"
      />

      {/* Modal Dialog Card */}
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          'relative w-[calc(100vw-1rem)] sm:w-full min-h-0 max-h-[92dvh] flex flex-col hros-glass-panel-strong rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-7 shadow-2xl z-10 transition-all transform animate-in fade-in zoom-in-95 my-auto',
          maxWidths[maxWidth] || 'max-w-2xl sm:max-w-3xl lg:max-w-4xl',
          className
        )}
      >
        {!hideHeader && (
          <div className="flex items-start justify-between gap-3 pb-3 sm:pb-4 border-b border-[#C1E8FF]/40 dark:border-white/10 shrink-0">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#021024] dark:text-white tracking-tight">{title}</h3>
              {description && <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] mt-0.5 sm:mt-1">{description}</p>}
            </div>
            <button
              onClick={() => {
                if (!disableClose) onClose();
              }}
              disabled={disableClose}
              aria-label="Close modal"
              className="text-[#1E4D7B] dark:text-[#7DA0CA] hover:text-[#021024] dark:hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center p-1.5 rounded-xl hover:bg-[#C1E8FF]/30 dark:hover:bg-white/10 transition shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div
          className={cn(
            'flex-1 min-h-0 flex flex-col',
            !hideHeader && 'mt-4 sm:mt-5 px-1 pb-2 overflow-y-auto custom-scrollbar'
          )}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
