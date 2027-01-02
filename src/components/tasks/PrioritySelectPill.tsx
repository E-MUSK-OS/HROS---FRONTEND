'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';

export type TaskPriorityValue = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

const PRIORITY_OPTIONS: Array<{
  value: TaskPriorityValue;
  label: string;
  pillCls: string;
}> = [
  {
    value: 'LOW',
    label: 'Low',
    pillCls:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  {
    value: 'MEDIUM',
    label: 'Medium',
    pillCls:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
  {
    value: 'HIGH',
    label: 'High',
    pillCls:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  },
  {
    value: 'URGENT',
    label: 'Urgent',
    pillCls:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
];

interface PrioritySelectPillProps {
  priority: string;
  canEdit?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onChange?: (next: TaskPriorityValue) => void | Promise<void>;
}

export function PrioritySelectPill({
  priority,
  canEdit = false,
  disabled = false,
  compact = false,
  onChange,
}: PrioritySelectPillProps) {
  const normalized = (String(priority || 'MEDIUM').toUpperCase() as TaskPriorityValue);
  const current = PRIORITY_OPTIONS.find((o) => o.value === normalized) || PRIORITY_OPTIONS[1];

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePlacement = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const edgePad = 12;
    const menuWidth = 148;
    const estimatedHeight = 160;
    const spaceBelow = window.innerHeight - edgePad - rect.bottom - 4;
    const spaceAbove = rect.top - edgePad - 4;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const left = Math.max(
      edgePad,
      Math.min(rect.left, window.innerWidth - edgePad - menuWidth)
    );
    setCoords({
      top: openUpward ? undefined : rect.bottom + 4,
      bottom: openUpward ? window.innerHeight - rect.top + 4 : undefined,
      left,
      openUpward,
    });
  }, []);

  useLockBackgroundScroll(open, triggerRef, menuRef);

  useEffect(() => {
    if (!open) return;
    updatePlacement();
    const onResize = () => updatePlacement();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open, updatePlacement]);

  if (!canEdit || disabled || !onChange) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full font-semibold border whitespace-nowrap',
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]',
          current.pillCls
        )}
      >
        {current.label}
      </span>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        title="Change priority"
        className={cn(
          'inline-flex items-center gap-1 rounded-full font-semibold border whitespace-nowrap transition-opacity hover:opacity-85 cursor-pointer disabled:opacity-60',
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]',
          current.pillCls
        )}
      >
        <span>{current.label}</span>
        <ChevronDown className={cn('w-3 h-3 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              zIndex: 9999,
            }}
            className={cn(
              'w-[148px] rounded-xl border border-[#7DA0CA]/45 dark:border-slate-700 bg-white dark:bg-[#071528] shadow-xl p-1.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-150',
              coords.openUpward ? 'origin-bottom-left' : 'origin-top-left'
            )}
          >
            {PRIORITY_OPTIONS.map((opt) => {
              const isSelected = opt.value === current.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={busy}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setOpen(false);
                    if (opt.value === current.value) return;
                    setBusy(true);
                    try {
                      await onChange(opt.value);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[#EAF4FC] dark:bg-[#12315A] text-[#052659] dark:text-white'
                      : 'text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
                      opt.pillCls
                    )}
                  >
                    {opt.label}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-brand-500 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
