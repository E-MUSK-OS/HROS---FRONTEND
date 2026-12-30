'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DatePickerProps {
  label?: string;
  value?: string; // YYYY-MM-DD
  defaultValue?: string; // YYYY-MM-DD
  onChange?: (value: string) => void;
  min?: string; // YYYY-MM-DD
  max?: string; // YYYY-MM-DD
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
  menuPlacement?: 'auto' | 'top' | 'bottom';
  disabledDates?: Record<string, string>; // YYYY-MM-DD -> reason
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// Helper to format ISO date to readable string
function formatDisplayDate(isoString?: string): string {
  if (!isoString) return '';
  const parts = isoString.split('-');
  if (parts.length !== 3) return isoString;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const d = new Date(year, month, day);
  if (isNaN(d.getTime())) return isoString;

  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function padZero(num: number): string {
  return num < 10 ? `0${num}` : `${num}`;
}

function getTodayString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${padZero(now.getMonth() + 1)}-${padZero(now.getDate())}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  label,
  value,
  defaultValue,
  onChange,
  min,
  max,
  placeholder = 'Select date...',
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
  disabledDates,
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
  const [viewMode, setViewMode] = useState<'days' | 'months' | 'years'>('days');

  // Internal value
  const [internalValue, setInternalValue] = useState<string>(
    value !== undefined ? value : defaultValue || ''
  );

  useEffect(() => {
    if (value !== undefined) {
      setInternalValue(value);
    }
  }, [value]);

  // Determine current active date for calendar view navigation
  const activeDate = useMemo(() => {
    if (internalValue && internalValue.includes('-')) {
      const parts = internalValue.split('-').map(Number);
      if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
      }
    }
    return new Date();
  }, [internalValue]);

  const [viewYear, setViewYear] = useState<number>(activeDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(activeDate.getMonth());

  // When dropdown opens, sync view to selected date
  useEffect(() => {
    if (isOpen) {
      setViewYear(activeDate.getFullYear());
      setViewMonth(activeDate.getMonth());
      setViewMode('days');
    }
  }, [isOpen, activeDate]);

  // Position portaled calendar popover within nearest dialog/viewport bounds
  const updatePlacement = useCallback(() => {
    const el = triggerRef.current || containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dialogEl = el.closest('[role="dialog"]') as HTMLElement | null;
    const dialogRect = dialogEl ? dialogEl.getBoundingClientRect() : null;
    const estimatedHeight = 310;
    const dialogHasRoom =
      dialogRect &&
      (dialogRect.bottom - 8 - rect.bottom - 6 >= estimatedHeight ||
        rect.top - (dialogRect.top + 8) - 6 >= estimatedHeight);
    const boundsTop = dialogHasRoom && dialogRect ? Math.max(8, dialogRect.top + 8) : 10;
    const boundsBottom =
      dialogHasRoom && dialogRect ? Math.min(window.innerHeight - 8, dialogRect.bottom - 8) : window.innerHeight - 10;
    const boundsLeft = dialogRect ? Math.max(8, dialogRect.left + 8) : 8;
    const boundsRight = dialogRect ? Math.min(window.innerWidth - 8, dialogRect.right - 8) : window.innerWidth - 8;

    const popoverWidth = Math.min(296, boundsRight - boundsLeft);
    const spaceBelow = boundsBottom - rect.bottom - 6;
    const spaceAbove = rect.top - boundsTop - 6;
    const shouldOpenUpward =
      menuPlacement === 'bottom'
        ? false
        : menuPlacement === 'top'
        ? spaceAbove >= 200 || spaceAbove > spaceBelow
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
      maxHeight: Math.max(150, available),
      openUpward: shouldOpenUpward,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setPopoverCoords(null);
      return;
    }

    updatePlacement();
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector('main') as HTMLElement | null;
    const prevMainOverflowY = mainEl ? mainEl.style.overflowY : '';
    document.body.style.overflow = 'hidden';
    if (mainEl) mainEl.style.overflowY = 'hidden';

    const handleScrollOrResize = (e: Event) => {
      if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
        return;
      }
      updatePlacement();
    };
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflowY = prevMainOverflowY;
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
    };
  }, [isOpen, updatePlacement]);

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

  const handleSelectDate = (dateString: string) => {
    setInternalValue(dateString);
    onChange?.(dateString);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInternalValue('');
    onChange?.('');
  };

  const handleSetToday = () => {
    const today = getTodayString();
    if (min && today < min) return;
    if (max && today > max) return;
    handleSelectDate(today);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Generate calendar grid days
  const calendarDays = useMemo(() => {
    // Days in current view month
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    // First day of current view month (Monday as index 0)
    const firstDayOfWeek = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;

    // Previous month info
    const prevMonthYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const prevMonthIndex = viewMonth === 0 ? 11 : viewMonth - 1;
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    // Next month info
    const nextMonthYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonthIndex = viewMonth === 11 ? 0 : viewMonth + 1;

    const days: {
      dateString: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isDisabled: boolean;
      isSelected: boolean;
      isToday: boolean;
    }[] = [];

    const todayStr = getTodayString();

    // Padding from previous month
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const dateStr = `${prevMonthYear}-${padZero(prevMonthIndex + 1)}-${padZero(dayNum)}`;
      const isDisabled = Boolean(
        (min && dateStr < min) || (max && dateStr > max) || disabledDates?.[dateStr]
      );
      days.push({
        dateString: dateStr,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isDisabled,
        isSelected: internalValue === dateStr,
        isToday: todayStr === dateStr,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${padZero(viewMonth + 1)}-${padZero(d)}`;
      const isDisabled = Boolean(
        (min && dateStr < min) || (max && dateStr > max) || disabledDates?.[dateStr]
      );
      days.push({
        dateString: dateStr,
        dayNumber: d,
        isCurrentMonth: true,
        isDisabled,
        isSelected: internalValue === dateStr,
        isToday: todayStr === dateStr,
      });
    }

    // Next month padding to fill grid
    const remaining = (7 - (days.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dateStr = `${nextMonthYear}-${padZero(nextMonthIndex + 1)}-${padZero(d)}`;
      const isDisabled = Boolean(
        (min && dateStr < min) || (max && dateStr > max) || disabledDates?.[dateStr]
      );
      days.push({
        dateString: dateStr,
        dayNumber: d,
        isCurrentMonth: false,
        isDisabled,
        isSelected: internalValue === dateStr,
        isToday: todayStr === dateStr,
      });
    }

    return days;
  }, [viewYear, viewMonth, internalValue, min, max]);

  const yearRange = useMemo(() => {
    const start = Math.floor(viewYear / 12) * 12;
    const years: number[] = [];
    for (let i = 0; i < 12; i++) {
      years.push(start + i);
    }
    return years;
  }, [viewYear]);

  const generatedId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <label
          htmlFor={generatedId}
          className="block mb-1.5 text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-slate-200"
        >
          {label}
        </label>
      )}

      {/* Hidden input for native form submission */}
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
          'hover:border-brand-500/80 dark:hover:border-brand-500/80',
          size === 'sm' && 'px-3 py-1.5 text-xs',
          size === 'md' && 'px-3.5 py-2.5 text-sm min-h-[42px]',
          size === 'lg' && 'px-4 py-3 text-base',
          isOpen
            ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-md'
            : 'border-slate-300 dark:border-slate-700/80 shadow-sm',
          error && 'border-rose-500 ring-2 ring-rose-500/20',
          disabled && 'cursor-not-allowed bg-[var(--bg-surface-hover)] text-[var(--text-disabled)] border-[var(--border-strong)]'
        )}
      >
        <div className="flex items-center gap-2.5 truncate">
          <CalendarIcon
            className={cn(
              'w-4 h-4 shrink-0 transition-colors',
              isOpen
                ? 'text-brand-600 dark:text-brand-400'
                : 'text-slate-400 dark:text-slate-500'
            )}
          />
          <span
            className={cn(
              'truncate font-medium',
              internalValue
                ? 'text-[#021024] dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500'
            )}
          >
            {internalValue ? formatDisplayDate(internalValue) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          {clearable && internalValue && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-1 rounded-md !text-slate-500 hover:!text-rose-600 dark:!text-slate-400 dark:hover:!text-rose-400 hover:!bg-rose-50 dark:hover:!bg-slate-800 transition-colors"
              title="Clear date"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'w-4 h-4 text-slate-400 transition-transform duration-200',
              isOpen && 'rotate-180 text-brand-500'
            )}
          />
        </div>
      </button>

      {/* Calendar Popover (Portaled to body to prevent clipping & modal scrolling) */}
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
              'dp-popover w-72 sm:w-80 max-w-[calc(100vw-16px)] overflow-y-auto p-3 rounded-2xl shadow-2xl backdrop-blur-xl border',
              'animate-in fade-in zoom-in-95 duration-150',
              popoverCoords.openUpward ? 'origin-bottom' : 'origin-top'
            )}
          >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-1.5 border-b border-slate-100 dark:border-slate-800/80">
            {viewMode === 'days' && (
              <>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1.5 rounded-xl text-[#052659] dark:text-slate-300 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-colors"
                  aria-label="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('months')}
                    className="px-2.5 py-1 text-xs font-bold text-[#021024] dark:text-slate-100 rounded-lg hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-colors"
                  >
                    {MONTH_NAMES[viewMonth]}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('years')}
                    className="px-2.5 py-1 text-xs font-bold text-[#2563EB] dark:text-brand-400 rounded-lg hover:bg-[#EAF4FC] dark:hover:bg-brand-950/40 transition-colors"
                  >
                    {viewYear}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1.5 rounded-xl text-[#052659] dark:text-slate-300 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-colors"
                  aria-label="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {viewMode === 'months' && (
              <div className="w-full flex items-center justify-between">
                <span className="text-xs font-bold text-[#021024] dark:text-slate-100">
                  Select Month
                </span>
                <button
                  type="button"
                  onClick={() => setViewMode('days')}
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  Back to days
                </button>
              </div>
            )}

            {viewMode === 'years' && (
              <div className="w-full flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y - 12)}
                  className="p-1.5 rounded-xl text-[#052659] dark:text-slate-300 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold text-[#021024] dark:text-slate-100">
                  {yearRange[0]} – {yearRange[yearRange.length - 1]}
                </span>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y + 12)}
                  className="p-1.5 rounded-xl text-[#052659] dark:text-slate-300 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Body: Days Mode */}
          {viewMode === 'days' && (
            <div>
              {/* Weekday headers */}
              <div className="grid grid-cols-7 mb-1 text-center">
                {WEEKDAYS.map((wd) => (
                  <span
                    key={wd}
                    className="text-[11px] font-bold text-[#1E4D7B] dark:text-slate-400 py-1"
                  >
                    {wd}
                  </span>
                ))}
              </div>

              {/* Grid of days */}
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((d, idx) => {
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={d.isDisabled}
                      title={disabledDates?.[d.dateString] || undefined}
                      onClick={() => handleSelectDate(d.dateString)}
                      className={cn(
                        'h-7 text-xs font-semibold rounded-lg flex items-center justify-center transition-all relative',
                        // Selected day
                        d.isSelected &&
                          'dp-btn-active font-bold shadow-md shadow-blue-500/30 scale-105 z-10',
                        // Non-selected day
                        !d.isSelected && [
                          d.isCurrentMonth
                            ? 'text-[#021024] dark:text-slate-200 hover:bg-[#EAF4FC] dark:hover:bg-blue-950/40 hover:text-[#2563EB] dark:hover:text-blue-300'
                            : 'text-[#5483B3] dark:text-slate-500 opacity-75 hover:bg-[#F0F8FF] dark:hover:bg-slate-800/60',
                        ],
                        // Today indicator
                        d.isToday &&
                          !d.isSelected &&
                          'border border-blue-500 text-blue-600 dark:text-blue-400 font-bold',
                        // Disabled
                        d.isDisabled &&
                          'opacity-20 cursor-not-allowed hover:bg-transparent pointer-events-none'
                      )}
                    >
                      {d.dayNumber}
                      {d.isToday && !d.isSelected && (
                        <span className="absolute bottom-1 w-1 h-1 rounded-full bg-brand-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Body: Months Mode */}
          {viewMode === 'months' && (
            <div className="grid grid-cols-3 gap-2 py-2">
              {MONTH_NAMES.map((name, idx) => {
                const isSelected = viewMonth === idx;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setViewMode('days');
                    }}
                    className={cn(
                      'py-2.5 text-xs font-bold rounded-xl transition-all',
                      isSelected
                        ? 'dp-btn-active shadow-md'
                        : 'dp-btn-inactive hover:brightness-95'
                    )}
                  >
                    {name.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Body: Years Mode */}
          {viewMode === 'years' && (
            <div className="grid grid-cols-3 gap-2 py-2">
              {yearRange.map((yr) => {
                const isSelected = viewYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setViewYear(yr);
                      setViewMode('months');
                    }}
                    className={cn(
                      'py-2.5 text-xs font-bold rounded-xl transition-all',
                      isSelected
                        ? 'dp-btn-active shadow-md'
                        : 'dp-btn-inactive hover:brightness-95'
                    )}
                  >
                    {yr}
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleSetToday}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline px-1 py-0.5"
            >
              Today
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
                    const now = new Date();
                    const todayFormatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    setInternalValue(todayFormatted);
                    onChange?.(todayFormatted);
                  }
                  setIsOpen(false);
                }}
                className="dp-btn-active text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition-all hover:brightness-110"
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

DatePicker.displayName = 'DatePicker';
