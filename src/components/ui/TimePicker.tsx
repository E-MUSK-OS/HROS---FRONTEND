'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Clock,
  ChevronDown,
  X,
  Check,
  ChevronUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [alignRight, setAlignRight] = useState(false);

  const [internalValue, setInternalValue] = useState<string>(
    value !== undefined ? value : defaultValue || ''
  );

  useEffect(() => {
    if (value !== undefined) {
      setInternalValue(value);
    }
  }, [value]);

  // Parsed hour12, minute, period
  const parsedTime = useMemo(() => {
    if (internalValue && internalValue.includes(':')) {
      const [hStr, mStr] = internalValue.split(':');
      const h24 = parseInt(hStr, 10);
      const m = parseInt(mStr, 10);
      if (!isNaN(h24) && !isNaN(m)) {
        const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
        const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
        return { hour12, minute: m, period };
      }
    }
    // Default to 9:00 AM
    return { hour12: 9, minute: 0, period: 'AM' as const };
  }, [internalValue]);

  // Flip upward if near viewport bottom & align right if near right edge
  useEffect(() => {
    if (isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceBelow < 380 && rect.top > spaceBelow) {
        setOpenUpward(true);
      } else {
        setOpenUpward(false);
      }

      if (rect.left + 320 > window.innerWidth || rect.left > window.innerWidth / 2) {
        setAlignRight(true);
      } else {
        setAlignRight(false);
      }
    }
  }, [isOpen]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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
    const time24 = to24HourString(newHour12, newMin, newPeriod);
    setInternalValue(time24);
    onChange?.(time24);
  };

  const handleSelectHour = (h: number) => {
    updateTime(h, parsedTime.minute, parsedTime.period);
  };

  const handleSelectMinute = (m: number) => {
    updateTime(parsedTime.hour12, m, parsedTime.period);
  };

  const handleTogglePeriod = (period: 'AM' | 'PM') => {
    updateTime(parsedTime.hour12, parsedTime.minute, period);
  };

  const handleStepMinute = (delta: number) => {
    let newMin = parsedTime.minute + delta;
    if (newMin >= 60) newMin = 0;
    if (newMin < 0) newMin = 59;
    updateTime(parsedTime.hour12, newMin, parsedTime.period);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInternalValue('');
    onChange?.('');
  };

  const handleSetNow = () => {
    const now = new Date();
    const h24 = now.getHours();
    const m = now.getMinutes();
    const time24 = `${padZero(h24)}:${padZero(m)}`;
    setInternalValue(time24);
    onChange?.(time24);
  };

  const handleApplyPreset = (timeStr: string) => {
    setInternalValue(timeStr);
    onChange?.(timeStr);
  };

  const generatedId = id || (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : undefined);

  // Minutes options: 00, 05, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55
  const minuteOptions = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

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
        id={generatedId}
        name={name}
        value={internalValue}
        required={required}
      />

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between text-left rounded-xl transition-all duration-200 outline-none',
          'bg-white dark:bg-slate-900 border text-slate-800 dark:text-white',
          'hover:border-brand-500/80 dark:hover:border-brand-500/80',
          size === 'sm' && 'px-3 py-1.5 text-xs',
          size === 'md' && 'px-3.5 py-2.5 text-sm',
          size === 'lg' && 'px-4 py-3 text-base',
          isOpen
            ? 'border-brand-500 ring-2 ring-brand-500/20 shadow-md'
            : 'border-slate-300 dark:border-slate-700/80 shadow-sm',
          error && 'border-rose-500 ring-2 ring-rose-500/20',
          disabled && 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-950'
        )}
      >
        <div className="flex items-center gap-2.5 truncate">
          <Clock
            className={cn(
              'w-4 h-4 shrink-0 transition-colors',
              isOpen
                ? 'text-brand-600 dark:text-brand-400'
                : 'text-slate-400 dark:text-slate-500'
            )}
          />
          <span
            className={cn(
              'truncate font-medium font-mono',
              internalValue
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500 font-sans'
            )}
          >
            {internalValue ? formatDisplayTime(internalValue) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-2">
          {clearable && internalValue && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Clear time"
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

      {/* Time Popover */}
      {isOpen && (
        <div
          className={cn(
            'absolute z-50 w-72 sm:w-80 p-4 rounded-2xl shadow-2xl backdrop-blur-xl',
            'bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800',
            'animate-in fade-in zoom-in-95 duration-150 space-y-3.5',
            alignRight ? 'right-0' : 'left-0',
            openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
          )}
        >
          {/* Header Preview & AM/PM Selector */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80">
            {/* Digital Clock Display */}
            <div className="flex items-baseline gap-1.5 font-mono">
              <span className="text-2xl font-black text-slate-900 dark:text-white tracking-wider">
                {padZero(parsedTime.hour12)}:{padZero(parsedTime.minute)}
              </span>
              <span className="text-xs font-bold text-brand-600 dark:text-brand-400 uppercase">
                {parsedTime.period}
              </span>
            </div>

            {/* Segmented AM / PM Switch */}
            <div className="flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleTogglePeriod('AM')}
                className={cn(
                  'px-3 py-1 text-xs font-bold rounded-lg transition-all',
                  parsedTime.period === 'AM'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => handleTogglePeriod('PM')}
                className={cn(
                  'px-3 py-1 text-xs font-bold rounded-lg transition-all',
                  parsedTime.period === 'PM'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                PM
              </button>
            </div>
          </div>

          {/* Hour Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Hour
              </span>
              <span className="text-[11px] text-slate-400">1 – 12</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => {
                const isSelected = parsedTime.hour12 === h;
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => handleSelectHour(h)}
                    className={cn(
                      'h-8 text-xs font-mono font-semibold rounded-xl flex items-center justify-center transition-all',
                      isSelected
                        ? 'bg-brand-600 text-white font-bold shadow-md shadow-brand-500/25 scale-105'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    )}
                  >
                    {padZero(h)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minute Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Minute
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStepMinute(-1)}
                  className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 transition-colors"
                  title="Minus 1 minute"
                >
                  -1m
                </button>
                <button
                  type="button"
                  onClick={() => handleStepMinute(1)}
                  className="px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded hover:bg-slate-200 transition-colors"
                  title="Plus 1 minute"
                >
                  +1m
                </button>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {minuteOptions.map((m) => {
                const isSelected = parsedTime.minute === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectMinute(m)}
                    className={cn(
                      'h-8 text-xs font-mono font-semibold rounded-xl flex items-center justify-center transition-all',
                      isSelected
                        ? 'bg-brand-600 text-white font-bold shadow-md shadow-brand-500/25 scale-105'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    )}
                  >
                    {padZero(m)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
              Quick Select
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {COMMON_PRESETS.map((preset) => {
                const isSelected = internalValue === preset.time;
                return (
                  <button
                    key={preset.time}
                    type="button"
                    onClick={() => handleApplyPreset(preset.time)}
                    className={cn(
                      'px-2 py-1 text-[11px] font-mono rounded-lg transition-all text-center',
                      isSelected
                        ? 'bg-brand-500/20 text-brand-600 dark:text-brand-300 border border-brand-500 font-bold'
                        : 'bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="button"
              onClick={handleSetNow}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline px-1 py-0.5"
            >
              Current Time
            </button>
            <div className="flex items-center gap-2">
              {clearable && internalValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-xs font-semibold px-3 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded-lg shadow-sm transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>}
      {!error && helperText && (
        <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">{helperText}</p>
      )}
    </div>
  );
};

TimePicker.displayName = 'TimePicker';
