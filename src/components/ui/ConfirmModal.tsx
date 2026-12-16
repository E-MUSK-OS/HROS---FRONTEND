'use client';

import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, Trash2, CheckCircle2 } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  description?: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
}

interface ConfirmContextType {
  confirm: (options: ConfirmOptions | string) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextType | undefined>(undefined);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions>({});
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((input: ConfirmOptions | string): Promise<boolean> => {
    const opts: ConfirmOptions =
      typeof input === 'string'
        ? {
            title: 'Confirm Action',
            description: input,
            confirmText: 'Confirm',
            cancelText: 'Cancel',
            variant: 'danger',
          }
        : input;

    // Resolve any prior pending dialog defensively
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    setOptions({
      title: opts.title || 'Confirm Action',
      description: opts.description,
      message: opts.message,
      confirmText: opts.confirmText || 'Confirm',
      cancelText: opts.cancelText || 'Cancel',
      variant: opts.variant || 'danger',
    });
    setIsOpen(true);

    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleClose = useCallback((result: boolean) => {
    setIsOpen(false);
    const resolve = resolverRef.current;
    resolverRef.current = null;
    if (resolve) {
      resolve(result);
    }
  }, []);

  const isDanger = options.variant !== 'primary';

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <Modal
        isOpen={isOpen}
        onClose={() => handleClose(false)}
        title={options.title || 'Confirm Action'}
        description={options.description}
        maxWidth="sm"
        className="sm:min-h-0"
      >
        <div className="space-y-5">
          {options.message ? (
            <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
              {options.message}
            </p>
          ) : (
            <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] leading-relaxed">
              Please confirm if you want to proceed with this action.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2.5 pt-3 pb-1 border-t border-[#C1E8FF]/40 dark:border-white/10">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleClose(false)}
            >
              {options.cancelText || 'Cancel'}
            </Button>
            <Button
              type="button"
              variant={isDanger ? 'danger' : 'primary'}
              size="sm"
              icon={
                isDanger ? (
                  <Trash2 className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )
              }
              onClick={() => handleClose(true)}
            >
              {options.confirmText || 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context.confirm;
}
