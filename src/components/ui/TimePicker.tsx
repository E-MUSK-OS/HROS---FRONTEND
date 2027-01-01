'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  ChevronDown,
  X,
  Check,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';

export interface TimePickerProps {
  label?: string;
  value?: string; // HH:mm in 24h format (e.g. "17:00" or "09:30")
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  helperText?: string;
  className?: string;
  id?: string;
  name?: string;
  clearable?: boolean;
  size?: 'sm' | 'md' | 'lg';
  menuPlacement?: 'auto' | 'top';
  hoursOnly?: boolean;
  disablePastTimes?: boolean;
}

function padZero(num: number): string {
  return num < 10 ? `0${num}` : `${num}`;
}

// Convert "17:00" -> "05:00 PM"
function formatDisplayTime(time24?: string): string {
  if (!time24) return '';
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  const h24 = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h24) || isNaN(m)) return time24;

  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${padZero(h12)}:${padZero(m)} ${period}`;
}

// Convert 12h + period to "HH:mm" 24h string
function to24HourString(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  let h24 = hour12;
  if (period === 'AM') {
    if (h24 === 12) h24 = 0;
  } else {
    if (h24 !== 12) h24 += 12;
  }
  return `${padZero(h24)}:${padZero(minute)}`;
}

const COMMON_PRESETS = [
  { label: '09:00 AM', time: '09:00' },
  { label: '11:00 AM', time: '11:00' },
  { label: '02:00 PM', time: '14:00' },
  { label: '05:00 PM', time: '17:00' },
];

// Constants for circular endless scrolling
const ITEM_HEIGHT = 36; // 32px height + 4px gap
const HOUR_CYCLES = 5;
const MINUTE_CYCLES = 5;
const MID_CYCLE = 2;

// Generate repeated array for circular infinite hour list (12 * 5 = 60 items)
const REPEATED_HOURS: { hour: number; uniqueKey: string }[] = [];
for (let c = 0; c < HOUR_CYCLES; c++) {
  for (let h = 1; h <= 12; h++) {
    REPEATED_HOURS.push({ hour: h, uniqueKey: `h-${c}-${h}` });
  }
}

// Generate repeated array for circular infinite minute list (60 * 5 = 300 items)
const REPEATED_MINUTES: { minute: number; uniqueKey: string }[] = [];
for (let c = 0; c < MINUTE_CYCLES; c++) {
  for (let m = 0; m < 60; m++) {
    REPEATED_MINUTES.push({ minute: m, uniqueKey: `m-${c}-${m}` });
  }
}

export const TimePicker: React.FC<TimePickerProps> = ({
  label,
  value,
  defaultValue,
  onChange,
  placeholder = 'Select time...',
  disabled = false,
  required = false,
  error,
  helperText,
  className,
  id,
  name,
  clearable = true,
  size = 'md',
  menuPlacement = 'auto',
  hoursOnly = false,
  disablePastTimes = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    maxHeight: number;
    openUpward: boolean;
  } | null>(null);

  // References to scroll active items into view
  const hourScrollRef = useRef<HTMLDivElement>(null);
  const minuteScrollRef = useRef<HTMLDivElement>(null);
  const isScrollingWrapRef = useRef(false);
  const typeBufferRef = useRef<{ digits: string; timer: ReturnType<typeof setTimeout> | null }>({
    digits: '',
    timer: null,
  });

  const [internalValue, setInternalValue] = useState<string>(
    value !== undefined ? value : defaultValue || ''
  );

  useEffect(() => {
    if (value !== undefined) {
      setInternalValue(value);
    }
  }, [value]);

  const minHour24 = disablePastTimes ? Math.min(24, new Date().getHours() + 1) : -1;

  const isHourDisabled = useCallback(
    (h12: number, period: 'AM' | 'PM') => {
      if (!disablePastTimes) return false;
      let h24 = h12 % 12;
      if (period === 'PM') h24 += 12;
      return h24 < minHour24;
    },
    [disablePastTimes, minHour24]
  );

  const isPeriodDisabled = useCallback(
    (period: 'AM' | 'PM') => {
      if (!disablePastTimes) return false;
      if (period === 'AM') return minHour24 >= 12;
      return minHour24 >= 24;
    },
    [disablePastTimes, minHour24]
  );

  const isPresetDisabled = useCallback(
    (timeStr: string) => {
      if (!disablePastTimes) return false;
      const h24 = parseInt(timeStr.split(':')[0], 10);
      return !isNaN(h24) && h24 < minHour24;
    },
    [disablePastTimes, minHour24]
  );

  // Parsed hour12, minute, period
  const parsedTime = useMemo(() => {
    if (internalValue && internalValue.includes(':')) {
      const [hStr, mStr] = internalValue.split(':');
      const h24 = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (!isNaN(h24) && !isNaN(m)) {
        const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
        const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
        return { hour12, minute: hoursOnly ? 0 : m, period };
      }
    }
    if (disablePastTimes && minHour24 > 9) {
      const period: 'AM' | 'PM' = minHour24 >= 12 ? 'PM' : 'AM';
      const hour12 = minHour24 % 12 === 0 ? 12 : minHour24 % 12;
      return { hour12, minute: 0, period };
    }
    return { hour12: 9, minute: 0, period: 'AM' as const };
  }, [internalValue, hoursOnly, disablePastTimes, minHour24]);

  // Center the selected hour and minute in the middle cycle (h-36 is 144px, center offset: (144-36)/2 = 54px)
  const centerSelectedTime = useCallback(
    (h: number, m: number, smooth: boolean = false) => {
      if (hourScrollRef.current) {
        const targetIndex = MID_CYCLE * 12 + (h - 1);
        const targetScrollTop = targetIndex * ITEM_HEIGHT - 54;
        if (smooth) {
          hourScrollRef.current.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
        } else {
          hourScrollRef.current.scrollTop = targetScrollTop;
        }
      }

      if (minuteScrollRef.current) {
        const targetIndex = MID_CYCLE * 60 + m;
        const targetScrollTop = targetIndex * ITEM_HEIGHT - 54;
        if (smooth) {
          minuteScrollRef.current.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
        } else {
          minuteScrollRef.current.scrollTop = targetScrollTop;
        }
      }
    },
    []
  );

  // Scroll active hour and minute into center view when dropdown opens & lock page scroll
  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector('main') as HTMLElement | null;
    const prevMainOverflowY = mainEl ? mainEl.style.overflowY : '';
    document.body.style.overflow = 'hidden';
    if (mainEl) mainEl.style.overflowY = 'hidden';

    const timer = setTimeout(() => {
      centerSelectedTime(parsedTime.hour12, parsedTime.minute, false);
    }, 50);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflowY = prevMainOverflowY;
    };
  }, [isOpen, centerSelectedTime, parsedTime.hour12, parsedTime.minute]);

  // Infinite Circular Scroll wrapping for Hours
  const handleHourScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isScrollingWrapRef.current) return;
    const el = e.currentTarget;
    const cycleHeight = 12 * ITEM_HEIGHT; // 432px

    // When scrolling past the top threshold, jump down 2 cycles
    if (el.scrollTop < cycleHeight) {
      isScrollingWrapRef.current = true;
      el.scrollTop += cycleHeight * 2;
      requestAnimationFrame(() => {
        isScrollingWrapRef.current = false;
      });
    }
    // When scrolling past the bottom threshold, jump up 2 cycles
    else if (el.scrollTop > cycleHeight * 3) {
      isScrollingWrapRef.current = true;
      el.scrollTop -= cycleHeight * 2;
      requestAnimationFrame(() => {
        isScrollingWrapRef.current = false;
      });
    }
  };

  // Infinite Circular Scroll wrapping for Minutes
  const handleMinuteScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isScrollingWrapRef.current) return;
    const el = e.currentTarget;
    const cycleHeight = 60 * ITEM_HEIGHT; // 2160px

    // When scrolling past the top threshold, jump down 2 cycles
    if (el.scrollTop < cycleHeight) {
      isScrollingWrapRef.current = true;
      el.scrollTop += cycleHeight * 2;
      requestAnimationFrame(() => {
        isScrollingWrapRef.current = false;
      });
    }
    // When scrolling past the bottom threshold, jump up 2 cycles
    else if (el.scrollTop > cycleHeight * 3) {
      isScrollingWrapRef.current = true;
      el.scrollTop -= cycleHeight * 2;
      requestAnimationFrame(() => {
        isScrollingWrapRef.current = false;
      });
    }
  };

  // Flip upward if near viewport bottom & align right if near screen edge
  const updatePlacement = useCallback(() => {
    const el = triggerRef.current || containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dialogEl = el.closest('[role="dialog"]') as HTMLElement | null;
    const dialogRect = dialogEl ? dialogEl.getBoundingClientRect() : null;
    const estimatedHeight = 295;
    const dialogHasRoom =
      dialogRect &&
      (dialogRect.bottom - 8 - rect.bottom - 6 >= estimatedHeight ||
        rect.top - (dialogRect.top + 8) - 6 >= estimatedHeight);
    const boundsTop = dialogHasRoom && dialogRect ? Math.max(8, dialogRect.top + 8) : 10;
    const boundsBottom =
      dialogHasRoom && dialogRect ? Math.min(window.innerHeight - 8, dialogRect.bottom - 8) : window.innerHeight - 10;
    const boundsLeft = dialogRect ? Math.max(8, dialogRect.left + 8) : 8;
    const boundsRight = dialogRect ? Math.min(window.innerWidth - 8, dialogRect.right - 8) : window.innerWidth - 8;

    const popoverWidth = Math.min(hoursOnly ? 236 : 320, boundsRight - boundsLeft);
    const spaceBelow = boundsBottom - rect.bottom - 6;
    const spaceAbove = rect.top - boundsTop - 6;
    const shouldOpenUpward =
      menuPlacement === 'top'
        ? spaceAbove >= 160 || spaceAbove > spaceBelow
        : spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const available = shouldOpenUpward ? spaceAbove : spaceBelow;

    const alignRight =
      rect.left > (boundsLeft + boundsRight) / 2 || rect.left + popoverWidth > boundsRight;
    const left = alignRight
      ? Math.max(boundsLeft, Math.min(rect.right - popoverWidth, boundsRight - popoverWidth))
      : Math.max(boundsLeft, Math.min(rect.left, boundsRight - popoverWidth));

    setPopoverCoords({
      top: shouldOpenUpward ? undefined : rect.bottom + 6,
      bottom: shouldOpenUpward ? window.innerHeight - rect.top + 6 : undefined,
      left,
      maxHeight: Math.max(160, available),
      openUpward: shouldOpenUpward,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setPopoverCoords(null);
      return;
    }

    updatePlacement();
    const handleScrollOrResize = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePlacement();
    };
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
    };
  }, [isOpen, updatePlacement]);

  useLockBackgroundScroll(isOpen, triggerRef, popoverRef);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isOpen]);

  const updateTime = (newHour12: number, newMin: number, newPeriod: 'AM' | 'PM') => {
    const effectiveMin = hoursOnly ? 0 : newMin;
    const time24 = to24HourString(newHour12, effectiveMin, newPeriod);
    setInternalValue(time24);
    onChange?.(time24);
  };

  const handleSelectHour = (h: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (isHourDisabled(h, parsedTime.period)) return;
    updateTime(h, parsedTime.minute, parsedTime.period);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const handleSelectMinute = (m: number, e?: React.MouseEvent<HTMLButtonElement>) => {
    updateTime(parsedTime.hour12, m, parsedTime.period);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const handleTogglePeriod = (period: 'AM' | 'PM') => {
    if (isPeriodDisabled(period)) return;
    let nextHour12 = parsedTime.hour12;
    if (isHourDisabled(nextHour12, period) && minHour24 >= 0) {
      nextHour12 = minHour24 % 12 === 0 ? 12 : minHour24 % 12;
    }
    updateTime(nextHour12, parsedTime.minute, period);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInternalValue('');
    onChange?.('');
  };

  const handleSetNow = () => {
    const now = new Date();
    const rawH24 = now.getHours();
    const h24 = disablePastTimes ? Math.min(23, rawH24 + 1) : rawH24;
    if (disablePastTimes && rawH24 >= 23) return;
    const m = hoursOnly ? 0 : now.getMinutes();
    const time24 = `${padZero(h24)}:${padZero(m)}`;
    setInternalValue(time24);
    onChange?.(time24);

    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    centerSelectedTime(h12, m, true);
  };

  // Allow typing an hour (1-12) directly on keyboard when open in hoursOnly mode
  useEffect(() => {
    if (!isOpen || !hoursOnly) {
      typeBufferRef.current.digits = '';
      if (typeBufferRef.current.timer) {
        clearTimeout(typeBufferRef.current.timer);
        typeBufferRef.current.timer = null;
      }
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        return;
      }

      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        if (typeBufferRef.current.timer) {
          clearTimeout(typeBufferRef.current.timer);
        }

        let nextDigits = `${typeBufferRef.current.digits}${e.key}`;
        if (nextDigits.length > 2) {
          nextDigits = e.key;
        }
        let num = parseInt(nextDigits, 10);
        if (nextDigits.length === 2 && (num < 1 || num > 12)) {
          nextDigits = e.key;
          num = parseInt(e.key, 10);
        }

        typeBufferRef.current.digits = nextDigits;
        if (num >= 1 && num <= 12 && !isHourDisabled(num, parsedTime.period)) {
          const time24 = to24HourString(num, 0, parsedTime.period);
          setInternalValue(time24);
          onChange?.(time24);
          centerSelectedTime(num, 0, true);
        }

        typeBufferRef.current.timer = setTimeout(() => {
          typeBufferRef.current.digits = '';
          typeBufferRef.current.timer = null;
        }, 800);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, hoursOnly, parsedTime.period, onChange, centerSelectedTime]);

  const handleApplyPreset = (timeStr: string) => {
    setInternalValue(timeStr);
    onChange?.(timeStr);

    const [hStr, mStr] = timeStr.split(':');
    const h24 = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    centerSelectedTime(h12, m, true);
  };

  const generatedId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);

  return (
    <div ref={containerRef} className={cn('relative w-full space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={generatedId}
          className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-200"
        >
          {label}
        </label>
      )}

      {/* Hidden input for form submission */}
      <input
        type="hidden"
        hidden
        id={generatedId}
        name={name}
        value={internalValue}
        required={required}
      />

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between text-left rounded-xl transition-all duration-200 outline-none',
          'bg-white/85 dark:bg-[#021024]/70 backdrop-blur-md border text-[#021024] dark:text-white',
          'hover:border-blue-500/80 dark:hover:border-blue-500/80',
          size === 'sm' && 'px-3 py-1.5 text-xs',
          size === 'md' && 'px-3.5 py-2.5 text-sm min-h-[42px]',
          size === 'lg' && 'px-4 py-3 text-base',
          isOpen
            ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-md'
            : 'border-slate-300 dark:border-slate-700/80 shadow-sm',
          error && 'border-rose-500 ring-2 ring-rose-500/20',
          disabled && 'cursor-not-allowed bg-[var(--bg-surface-hover)] text-[var(--text-disabled)] border-[var(--border-strong)]'
        )}
      >
        <div className="flex items-center gap-2.5 truncate">
          <Clock
            className={cn(
              'w-4 h-4 shrink-0 transition-colors',
              isOpen ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
            )}
          />
          <span
            className={cn(
              'truncate font-semibold font-mono text-sm tracking-wide',
              internalValue
                ? 'text-[#021024] dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500 font-sans font-normal'
            )}
          >
            {internalValue ? formatDisplayTime(internalValue) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {clearable && internalValue && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-1 rounded-md !text-slate-500 hover:!text-rose-600 dark:!text-slate-400 dark:hover:!text-rose-400 hover:!bg-rose-50 dark:hover:!bg-slate-800 transition-colors"
              title="Clear time"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'w-4 h-4 text-slate-400 transition-transform duration-200',
              isOpen && 'rotate-180 text-blue-600 dark:text-blue-400'
            )}
          />
        </div>
      </button>

      {/* Modern Popover with Circular Infinite Scroll for Hour and Minute (Portaled to body) */}
      {typeof document !== 'undefined' &&
        isOpen &&
        popoverCoords &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: popoverCoords.top,
              bottom: popoverCoords.bottom,
              left: popoverCoords.left,
              maxHeight: `${popoverCoords.maxHeight}px`,
              zIndex: 9999,
            }}
            className={cn(
              'tp-popover max-w-[calc(100vw-16px)] overflow-y-auto p-3 rounded-2xl shadow-2xl backdrop-blur-xl border space-y-2',
              hoursOnly ? 'w-[236px]' : 'w-72 sm:w-80',
              'animate-in fade-in zoom-in-95 duration-150',
              popoverCoords.openUpward ? 'origin-bottom' : 'origin-top'
            )}
          >
          {/* Header Preview & AM/PM Selector */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            {/* Digital Clock Display */}
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-xl font-black text-[#021024] dark:text-white tracking-wider">
                {padZero(parsedTime.hour12)}:{padZero(parsedTime.minute)}
              </span>
              <span className="text-[11px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300">
                {parsedTime.period}
              </span>
            </div>

            {/* Segmented AM / PM Switch */}
            <div className="tp-toggle-container flex p-0.5 rounded-xl border">
              <button
                type="button"
                disabled={isPeriodDisabled('AM')}
                onClick={() => handleTogglePeriod('AM')}
                className={cn(
                  'px-3 py-0.5 text-xs font-bold rounded-lg transition-all duration-150',
                  isPeriodDisabled('AM')
                    ? 'tp-btn-inactive opacity-35 cursor-not-allowed'
                    : parsedTime.period === 'AM'
                    ? 'tp-btn-active bg-brand-600 shadow-md cursor-pointer'
                    : 'tp-btn-inactive cursor-pointer'
                )}
              >
                AM
              </button>
              <button
                type="button"
                disabled={isPeriodDisabled('PM')}
                onClick={() => handleTogglePeriod('PM')}
                className={cn(
                  'px-3 py-0.5 text-xs font-bold rounded-lg transition-all duration-150',
                  isPeriodDisabled('PM')
                    ? 'tp-btn-inactive opacity-35 cursor-not-allowed'
                    : parsedTime.period === 'PM'
                    ? 'tp-btn-active bg-brand-600 shadow-md cursor-pointer'
                    : 'tp-btn-inactive cursor-pointer'
                )}
              >
                PM
              </button>
            </div>
          </div>

          {hoursOnly ? (
            /* Compact 4x3 Hour Grid (01 to 12, minutes locked to 00) */
            <div className="py-0.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-center pb-1 border-b border-slate-100 dark:border-slate-800">
                Select Hour
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((hour) => {
                  const isSelected = parsedTime.hour12 === hour;
                  const hourDisabled = isHourDisabled(hour, parsedTime.period);
                  return (
                    <button
                      key={hour}
                      type="button"
                      disabled={hourDisabled}
                      onClick={() => handleSelectHour(hour)}
                      className={cn(
                        'h-8 text-xs font-mono font-bold rounded-lg flex items-center justify-center transition-all duration-150',
                        hourDisabled
                          ? 'tp-btn-inactive opacity-35 cursor-not-allowed'
                          : isSelected
                          ? 'tp-btn-active shadow-md cursor-pointer'
                          : 'tp-btn-inactive hover:brightness-95 cursor-pointer'
                      )}
                    >
                      {padZero(hour)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* 2 Columns with Circular Infinite Scroll: Hour & Minute */
            <div className="grid grid-cols-2 gap-2.5 py-0.5">
              {/* COLUMN 1: HOURS (Circular Infinite 1 to 12) */}
              <div className="flex flex-col">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-center pb-1 border-b border-slate-100 dark:border-slate-800">
                  Hour
                </div>
                <div
                  ref={hourScrollRef}
                  onScroll={handleHourScroll}
                  className="h-28 overflow-y-auto time-scroll-col pr-1 pt-1 flex flex-col gap-1"
                >
                  {REPEATED_HOURS.map(({ hour, uniqueKey }) => {
                    const isSelected = parsedTime.hour12 === hour;
                    const hourDisabled = isHourDisabled(hour, parsedTime.period);
                    return (
                      <button
                        key={uniqueKey}
                        type="button"
                        disabled={hourDisabled}
                        onClick={(e) => handleSelectHour(hour, e)}
                        className={cn(
                          'w-full h-8 shrink-0 text-xs font-mono font-bold rounded-lg flex items-center justify-center transition-all duration-150',
                          hourDisabled
                            ? 'tp-btn-inactive opacity-35 cursor-not-allowed'
                            : isSelected
                            ? 'tp-btn-active shadow-md scale-105 z-10'
                            : 'tp-btn-inactive hover:brightness-95'
                        )}
                      >
                        {padZero(hour)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* COLUMN 2: MINUTES (Circular Infinite 00 to 59) */}
              <div className="flex flex-col">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 text-center pb-1 border-b border-slate-100 dark:border-slate-800">
                  Minute
                </div>
                <div
                  ref={minuteScrollRef}
                  onScroll={handleMinuteScroll}
                  className="h-28 overflow-y-auto time-scroll-col pr-1 pt-1 flex flex-col gap-1"
                >
                  {REPEATED_MINUTES.map(({ minute, uniqueKey }) => {
                    const isSelected = parsedTime.minute === minute;
                    return (
                      <button
                        key={uniqueKey}
                        type="button"
                        onClick={(e) => handleSelectMinute(minute, e)}
                        className={cn(
                          'w-full h-8 shrink-0 text-xs font-mono font-bold rounded-lg flex items-center justify-center transition-all duration-150',
                          isSelected
                            ? 'tp-btn-active shadow-md scale-105 z-10'
                            : 'tp-btn-inactive hover:brightness-95'
                        )}
                      >
                        {padZero(minute)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Quick Presets Bar */}
          <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
              Quick Select
            </span>
            <div className={cn('grid gap-1.5', hoursOnly ? 'grid-cols-2' : 'grid-cols-4')}>
              {COMMON_PRESETS.map((preset) => {
                const isSelected = internalValue === preset.time;
                const presetDisabled = isPresetDisabled(preset.time);
                return (
                  <button
                    key={preset.time}
                    type="button"
                    disabled={presetDisabled}
                    onClick={() => handleApplyPreset(preset.time)}
                    className={cn(
                      'py-1 px-1 text-[10px] font-mono font-bold rounded-lg transition-all text-center',
                      presetDisabled
                        ? 'tp-btn-inactive opacity-35 cursor-not-allowed'
                        : isSelected
                        ? 'tp-btn-active shadow-sm cursor-pointer'
                        : 'tp-btn-inactive hover:brightness-95 cursor-pointer'
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSetNow}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5"
            >
              Current Time
            </button>
            <div className="flex items-center gap-2">
              {clearable && internalValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (!internalValue) {
                    let h24 = parsedTime.hour12 % 12;
                    if (parsedTime.period === 'PM') h24 += 12;
                    const formatted = `${String(h24).padStart(2, '0')}:${String(parsedTime.minute).padStart(2, '0')}`;
                    setInternalValue(formatted);
                    onChange?.(formatted);
                  }
                  setIsOpen(false);
                }}
                className="tp-btn-active text-xs font-bold px-3 py-1 rounded-lg shadow-md transition-all hover:brightness-110"
              >
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {error && <p className="text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">{helperText}</p>
      )}
    </div>
  );
};

TimePicker.displayName = 'TimePicker';
