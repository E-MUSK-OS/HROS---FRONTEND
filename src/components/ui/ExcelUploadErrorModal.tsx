'use client';

import React from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { AlertTriangle, FileSpreadsheet } from 'lucide-react';

interface ExcelUploadErrorModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  fileName?: string;
  message: string;
}

export function ExcelUploadErrorModal({
  isOpen,
  onClose,
  title = 'Invalid Excel File',
  fileName,
  message,
}: ExcelUploadErrorModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description="There is an issue with the uploaded file format or contents"
      maxWidth="md"
    >
      <div className="space-y-4">
        {fileName && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EAF4FC] dark:bg-slate-800/80 border border-[#7DA0CA]/40 dark:border-slate-700 text-xs font-semibold text-[#052659] dark:text-slate-200 max-w-full">
            <FileSpreadsheet className="w-4 h-4 text-[#2563EB] dark:text-brand-400 shrink-0" />
            <span className="truncate">{fileName}</span>
          </div>
        )}

        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 flex items-start gap-3">
          <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs sm:text-sm font-bold text-rose-900 dark:text-rose-200">
              Could not process this file
            </p>
            <p className="text-xs sm:text-sm text-rose-800 dark:text-rose-200/90 leading-relaxed break-words">
              {message}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#1E4D7B] dark:text-slate-400">
          Please check the file format and required columns, then upload again.
        </p>

        <div className="flex justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
          <Button
            type="button"
            variant="primary"
            onClick={onClose}
            className="w-full sm:w-auto justify-center"
          >
            Got It
          </Button>
        </div>
      </div>
    </Modal>
  );
}
