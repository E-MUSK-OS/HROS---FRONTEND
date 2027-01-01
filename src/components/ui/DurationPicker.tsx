'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Clock, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';

export interface DurationPickerProps {
  value?: string; // decimal hours string e.g. "1", "1.25", "1.5", "1.75"
  onChange?: (value: string) => void;
  onInvalidBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const HOURS = [1, 2, 3, 4, 5, 6, 7];
const MINUTES = [0, 15, 30, 45];

function parseDecimalHours(val?: string): { hour: number | null; minute: number | null } {
  const num = parseFloat((val || '').trim());
  if (!Number.isFinite(num) || num <= 0) return { hour: null, minute: null };
  const totalMins = Math.round(num * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return { hour: h, minute: m };
}

function toDecimalHours(hour: number, minute: number): string {
  const total = hour + minute / 60;
  return Number.isInteger(total) ? String(total) : String(Number(total.toFixed(2)));
}

export const DurationPicker: React.FC<DurationPickerProps> = ({
  value,
  onChange,
  onInvalidBlur,
  placeholder = 'Hours (optional)',
  disabled = false,
  size = 'md',
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [draftText, setDraftText] = useState(value || '');
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    maxHeight: number;
    openUpward: boolean;
  } | null>(null);

  const parsed = useMemo(() => parseDecimalHours(value), [value]);

  const updatePlacement = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dialogEl = el.closest('[role="dialog"]') as HTMLElement | null;
    const dialogRect = dialogEl ? dialogEl.getBoundingClientRect() : null;
    const edgePad = dialogRect ? 12 : 24;
    const boundsTop = dialogRect ? Math.max(edgePad, dialogRect.top + edgePad) : edgePad;
    const boundsBottom = dialogRect
      ? Math.min(window.innerHeight - edgePad, dialogRect.bottom - edgePad)
      : window.innerHeight - edgePad;
    const boundsLeft = dialogRect ? Math.max(edgePad, dialogRect.left + edgePad) : edgePad;
    const boundsRight = dialogRect
      ? Math.min(window.innerWidth - edgePad, dialogRect.right - edgePad)
      : window.innerWidth - edgePad;

    const popoverWidth = Math.min(204, boundsRight - boundsLeft);
    const estimatedHeight = 200;
    const spaceBelow = boundsBottom - rect.bottom - 6;
    const spaceAbove = rect.top - boundsTop - 6;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const available = openUpward ? spaceAbove : spaceBelow;
    const left = Math.max(
      boundsLeft,
      Math.min(rect.left, boundsRight - popoverWidth)
    );

    setCoords({
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      left,
      maxHeight: Math.max(180, available),
      openUpward,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setCoords(null);
      return;
    }
    updatePlacement();
    const onScrollOrResize = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePlacement();
    };
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, updatePlacement]);

  useLockBackgroundScroll(isOpen, containerRef, popoverRef);

  const handleSelectHour = (h: number) => {
    const m = parsed.minute !== null && MINUTES.includes(parsed.minute) ? parsed.minute : 0;
    const dec = toDecimalHours(h, m);
    setDraftText(dec);
    onChange?.(dec);
  };

  const handleSelectMinute = (m: number) => {
    const h = parsed.hour !== null && HOURS.includes(parsed.hour) ? parsed.hour : 1;
    const dec = toDecimalHours(h, m);
    setDraftText(dec);
    onChange?.(dec);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/[^0-9.:]/g, '');
    if (val.includes(':')) {
      const [hStr, mStr = ''] = val.split(':');
      const h = parseInt(hStr, 10);
      const m = parseInt(mStr.slice(0, 2), 10);
      setDraftText(`${hStr}:${mStr.slice(0, 2)}`);
      if (!isNaN(h) && !isNaN(m) && (m === 0 || m === 15 || m === 30 || m === 45) && h >= 0 && h <= 12) {
        onChange?.(toDecimalHours(h, m));
      }
      return;
    }
    const parts = val.split('.');
    if (parts.length > 2) {
      val = `${parts[0]}.${parts.slice(1).join('')}`;
    }
    const num = parseFloat(val);
    if (Number.isFinite(num) && num > 12) {
      val = '12';
    }
    setDraftText(val);
    onChange?.(val);
  };

  const handleInputBlur = () => {
    setIsFocused(false);
    const raw = (value || '').trim();
    if (!raw) return;
    const validFormat = /^\d+(\.\d{1,2})?$/.test(raw);
    const num = parseFloat(raw);
    const dec = raw.includes('.') ? raw.split('.')[1].padEnd(2, '0') : '00';
    const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
    if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
      onInvalidBlur?.();
    }
  };

  const formattedDisplay =
    parsed.hour !== null && parsed.minute !== null
      ? `${parsed.hour}:${String(parsed.minute).padStart(2, '0')}`
      : value || '';

  const sizeClasses =
    size === 'sm'
      ? 'h-[32px] px-2.5 text-xs rounded-lg'
      : size === 'lg'
      ? 'h-[46px] px-3.5 text-sm rounded-xl'
      : 'h-[42px] px-3 text-sm rounded-xl';

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div
        className={cn(
          'w-full flex items-center gap-1.5 border transition-colors',
          'bg-[var(--input-bg)] border-[var(--input-border)] hover:border-[var(--input-border-hover)] focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20',
          disabled && 'opacity-60 cursor-not-allowed',
          sizeClasses
        )}
      >
        <Clock className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          disabled={disabled}
          value={isFocused ? draftText : formattedDisplay}
          placeholder={placeholder}
          aria-label={placeholder}
          onFocus={() => {
            if (disabled) return;
            setIsFocused(true);
            setDraftText(value || '');
            setIsOpen(true);
          }}
          onClick={() => !disabled && setIsOpen(true)}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
              setIsOpen(false);
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className="w-full min-w-0 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 !outline-none !border-none !shadow-none text-[var(--text-primary)] placeholder:text-[var(--placeholder)] font-medium tabular-nums"
        />
        {Boolean(value) && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange?.('');
              inputRef.current?.focus();
            }}
            className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-[var(--text-muted)] shrink-0 cursor-pointer"
            aria-label="Clear hours"
          >
            <X className="w-3 h-3" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (disabled) return;
            setIsOpen((o) => !o);
          }}
          className="p-0.5 text-[var(--text-muted)] shrink-0 cursor-pointer"
          aria-label="Toggle hours dropdown"
        >
          <ChevronDown className={cn('w-3.5 h-3.5 transition-transform duration-150', isOpen && 'rotate-180')} />
        </button>
      </div>

      {isOpen &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseDown={(e) => e.preventDefault()}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 9999,
            }}
            className={cn(
              'tp-popover w-[204px] max-w-[calc(100vw-32px)] overflow-y-auto rounded-2xl border border-[#7DA0CA]/45 dark:border-slate-700/80 bg-white/95 dark:bg-[#071528]/95 backdrop-blur-xl shadow-2xl p-2 space-y-2 animate-in fade-in zoom-in-95 duration-150',
              coords.openUpward ? 'origin-bottom' : 'origin-top'
            )}
          >
            <div className="grid grid-cols-2 gap-1.5">
              {/* Hours Column (1-7) */}
              <div className="rounded-xl bg-[#F4F9FF] dark:bg-slate-900/70 p-1 border border-[#7DA0CA]/25 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-center text-[#1E4D7B] dark:text-slate-400 pb-1 mb-1 border-b border-[#7DA0CA]/20 dark:border-slate-800">
                  Hours
                </p>
                <div className="h-[108px] overflow-y-auto custom-scrollbar pr-0.5 space-y-0.5">
                  {HOURS.map((h) => {
                    const active = parsed.hour === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleSelectHour(h)}
                        className={cn(
                          'w-full py-1.5 rounded-lg text-xs font-bold text-center tabular-nums transition-all cursor-pointer',
                          active
                            ? 'bg-[#052659] text-white shadow-xs dark:bg-blue-600'
                            : 'text-[#052659] dark:text-slate-200 hover:bg-[#DCEBFF] dark:hover:bg-[#12315A]'
                        )}
                      >
                        {String(h).padStart(2, '0')} hr
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Minutes Column (00, 15, 30, 45) */}
              <div className="rounded-xl bg-[#F4F9FF] dark:bg-slate-900/70 p-1 border border-[#7DA0CA]/25 dark:border-slate-800 flex flex-col">
                <p className="text-[10px] font-bold uppercase tracking-wider text-center text-[#1E4D7B] dark:text-slate-400 pb-1 mb-1 border-b border-[#7DA0CA]/20 dark:border-slate-800">
                  Minutes
                </p>
                <div className="h-[108px] overflow-y-auto custom-scrollbar pr-0.5 space-y-0.5">
                  {MINUTES.map((m) => {
                    const active = parsed.minute === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelectMinute(m)}
                        className={cn(
                          'w-full py-1.5 rounded-lg text-xs font-bold text-center tabular-nums transition-all cursor-pointer',
                          active
                            ? 'bg-[#052659] text-white shadow-xs dark:bg-blue-600'
                            : 'text-[#052659] dark:text-slate-200 hover:bg-[#DCEBFF] dark:hover:bg-[#12315A]'
                        )}
                      >
                        {String(m).padStart(2, '0')} min
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-[#7DA0CA]/20 dark:border-slate-800 px-1">
              <button
                type="button"
                onClick={() => {
                  onChange?.('');
                  setIsOpen(false);
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  inputRef.current?.blur();
                }}
                className="px-3 py-1 rounded-lg text-[11px] font-bold bg-[#052659] text-white hover:bg-[#0B3B82] dark:bg-blue-600 dark:hover:bg-blue-500 transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
