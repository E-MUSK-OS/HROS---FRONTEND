'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
  icon?: React.ReactNode;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  error?: string;
  helperText?: string;
  options: SelectOption[];
  icon?: React.ReactNode;
  searchable?: boolean;
  size?: 'sm' | 'md' | 'lg';
  placeholder?: string;
  menuMaxHeightClass?: string;
}

interface OptionTone {
  text: string;
  hover: string;
  highlighted: string;
  selected: string;
  checkBg: string;
}

function getOptionTone(val: string): OptionTone | null {
  if (!val) return null;
  const upper = String(val).toUpperCase();
  if (['COMPLETED', 'ACTIVE', 'APPROVED', 'RESOLVED'].includes(upper)) {
    return {
      text: 'text-emerald-700 dark:text-emerald-400',
      hover: 'hover:bg-emerald-500/15 hover:text-emerald-800 dark:hover:bg-emerald-500/25 dark:hover:text-emerald-200',
      highlighted: 'bg-emerald-500/15 dark:bg-emerald-500/25 text-emerald-800 dark:text-emerald-200',
      selected: 'bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold ring-1 ring-inset ring-emerald-500/35',
      checkBg: 'bg-emerald-500',
    };
  }
  if (['IN_PROGRESS', 'URGENT', 'WARNING'].includes(upper)) {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      hover: 'hover:bg-amber-500/15 hover:text-amber-800 dark:hover:bg-amber-500/25 dark:hover:text-amber-200',
      highlighted: 'bg-amber-500/15 dark:bg-amber-500/25 text-amber-800 dark:text-amber-200',
      selected: 'bg-amber-500/15 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold ring-1 ring-inset ring-amber-500/35',
      checkBg: 'bg-amber-500',
    };
  }
  if (['HIGH', 'REJECTED', 'CANCELLED', 'OVERDUE'].includes(upper)) {
    return {
      text: 'text-rose-600 dark:text-rose-400',
      hover: 'hover:bg-rose-500/15 hover:text-rose-700 dark:hover:bg-rose-500/25 dark:hover:text-rose-200',
      highlighted: 'bg-rose-500/15 dark:bg-rose-500/25 text-rose-700 dark:text-rose-200',
      selected: 'bg-rose-500/15 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold ring-1 ring-inset ring-rose-500/35',
      checkBg: 'bg-rose-500',
    };
  }
  if (['TODO', 'PLANNING', 'PENDING'].includes(upper)) {
    return {
      text: 'text-sky-600 dark:text-sky-400',
      hover: 'hover:bg-sky-500/20 hover:text-sky-800 dark:hover:bg-sky-500/25 dark:hover:text-sky-200',
      highlighted: 'bg-sky-500/20 dark:bg-sky-500/25 text-sky-800 dark:text-sky-200',
      selected: 'bg-sky-500/20 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300 font-bold ring-1 ring-inset ring-sky-500/40',
      checkBg: 'bg-sky-500',
    };
  }
  if (['IN_REVIEW', 'SUBMITTED', 'CHANGES_REQUESTED'].includes(upper)) {
    return {
      text: 'text-indigo-600 dark:text-indigo-400',
      hover: 'hover:bg-indigo-500/20 hover:text-indigo-800 dark:hover:bg-indigo-500/25 dark:hover:text-indigo-200',
      highlighted: 'bg-indigo-500/20 dark:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200',
      selected: 'bg-indigo-500/20 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 font-bold ring-1 ring-inset ring-indigo-500/40',
      checkBg: 'bg-indigo-500',
    };
  }
  if (['ADMIN', 'MASTER_ADMIN'].includes(upper)) {
    return {
      text: 'text-purple-700 dark:text-purple-400',
      hover: 'hover:bg-purple-500/20 hover:text-purple-800 dark:hover:bg-purple-500/25 dark:hover:text-purple-200',
      highlighted: 'bg-purple-500/20 dark:bg-purple-500/25 text-purple-800 dark:text-purple-200',
      selected: 'bg-purple-500/20 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 font-bold ring-1 ring-inset ring-purple-500/40',
      checkBg: 'bg-purple-500',
    };
  }
  if (['MEDIUM', 'MANAGER'].includes(upper)) {
    return {
      text: 'text-blue-600 dark:text-blue-400',
      hover: 'hover:bg-blue-500/20 hover:text-blue-800 dark:hover:bg-blue-500/25 dark:hover:text-blue-200',
      highlighted: 'bg-blue-500/20 dark:bg-blue-500/25 text-blue-800 dark:text-blue-200',
      selected: 'bg-blue-500/20 dark:bg-blue-500/20 text-blue-800 dark:text-blue-300 font-bold ring-1 ring-inset ring-blue-500/40',
      checkBg: 'bg-blue-500',
    };
  }
  if (['LOW'].includes(upper)) {
    return {
      text: 'text-[#1E4D7B] dark:text-[#7DA0CA]',
      hover: 'hover:bg-[#5483B3]/20 hover:text-[#021024] dark:hover:bg-white/15 dark:hover:text-white',
      highlighted: 'bg-[#5483B3]/20 dark:bg-white/15 text-[#021024] dark:text-white',
      selected: 'bg-[#5483B3]/20 dark:bg-white/15 text-[#021024] dark:text-white font-bold ring-1 ring-inset ring-[#5483B3]/45',
      checkBg: 'bg-[#5483B3]',
    };
  }
  return null;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      options = [],
      icon,
      searchable,
      size = 'md',
      placeholder = 'Select an option...',
      menuMaxHeightClass,
      id,
      value,
      defaultValue,
      onChange,
      disabled,
      required,
      name,
      ...props
    },
    ref
  ) => {
    const generatedId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const optionsListRef = useRef<HTMLDivElement>(null);

    const [isOpen, setIsOpen] = useState(false);
    const [menuCoords, setMenuCoords] = useState<{
      top?: number;
      bottom?: number;
      left: number;
      width: number;
      maxListHeight: number;
      openUpward: boolean;
    } | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);

    const [selectedValue, setSelectedValue] = useState<string>(
      value !== undefined
        ? String(value)
        : defaultValue !== undefined
        ? String(defaultValue)
        : ''
    );

    useEffect(() => {
      if (value !== undefined) {
        setSelectedValue(String(value));
      }
    }, [value]);

    // Lock parent scroll when scrolling inside dropdown options
    useEffect(() => {
      const el = optionsListRef.current;
      if (!el || !isOpen) return;

      const onWheel = (e: WheelEvent) => {
        e.stopPropagation();
        const { scrollTop, scrollHeight, clientHeight } = el;
        if (scrollHeight <= clientHeight) {
          e.preventDefault();
          return;
        }
        const isAtTop = scrollTop <= 0;
        const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1;
        if ((isAtTop && e.deltaY < 0) || (isAtBottom && e.deltaY > 0)) {
          e.preventDefault();
        }
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      return () => el.removeEventListener('wheel', onWheel);
    }, [isOpen]);

    const shouldShowSearch = searchable ?? options.length >= 7;

    // Position portaled dropdown menu within nearest dialog/viewport bounds without clipping
    const updatePosition = useCallback(() => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const dialogEl = triggerRef.current.closest('[role="dialog"]') as HTMLElement | null;
      const bounds = dialogEl
        ? dialogEl.getBoundingClientRect()
        : { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
      const spaceBelow = Math.min(window.innerHeight, bounds.bottom) - rect.bottom - 12;
      const spaceAbove = rect.top - Math.max(0, bounds.top) - 12;
      const shouldOpenUp = spaceBelow < 220 && spaceAbove > spaceBelow;
      const available = shouldOpenUp ? spaceAbove : spaceBelow;
      const searchHeight = shouldShowSearch ? 48 : 0;
      const minHeight = dialogEl ? 110 : 140;
      const viewportCap = Math.min(480, Math.floor(window.innerHeight * 0.7));
      const maxListHeight = Math.max(minHeight, Math.min(viewportCap, available - searchHeight - 16));

      setMenuCoords({
        top: shouldOpenUp ? undefined : rect.bottom + 6,
        bottom: shouldOpenUp ? window.innerHeight - rect.top + 6 : undefined,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 160) - 8)),
        width: Math.max(rect.width, 160),
        maxListHeight,
        openUpward: shouldOpenUp,
      });
    }, [shouldShowSearch]);

    useEffect(() => {
      if (!isOpen) {
        setMenuCoords(null);
        return;
      }
      updatePosition();

      const handleScrollOrResize = (e: Event) => {
        if (listboxRef.current && e.target instanceof Node && listboxRef.current.contains(e.target)) {
          return;
        }
        updatePosition();
      };

      window.addEventListener('resize', handleScrollOrResize);
      window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
      return () => {
        window.removeEventListener('resize', handleScrollOrResize);
        window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
      };
    }, [isOpen, updatePosition]);

    // Close on outside click
    useEffect(() => {
      const handleClickOutside = (e: MouseEvent | TouchEvent) => {
        const target = e.target as Node;
        if (
          containerRef.current &&
          !containerRef.current.contains(target) &&
          (!listboxRef.current || !listboxRef.current.contains(target))
        ) {
          setIsOpen(false);
          setSearchQuery('');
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

    useEffect(() => {
      if (isOpen && shouldShowSearch) {
        const t = setTimeout(() => searchInputRef.current?.focus(), 40);
        return () => clearTimeout(t);
      }
    }, [isOpen, shouldShowSearch]);

    const filteredOptions = searchQuery.trim()
      ? options.filter(
          (opt) =>
            opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
            opt.value.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : options;

    const selectedOption = options.find((opt) => String(opt.value) === String(selectedValue));
    const currentTone = selectedOption ? getOptionTone(selectedOption.value) : null;

    const handleSelect = (optionValue: string) => {
      setSelectedValue(optionValue);
      setIsOpen(false);
      setSearchQuery('');
      setHighlightedIndex(-1);

      if (onChange) {
        const syntheticEvent = {
          target: { value: optionValue, name: name || generatedId },
          currentTarget: { value: optionValue, name: name || generatedId },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;

      if (!isOpen) {
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          setIsOpen(true);
          const idx = filteredOptions.findIndex((o) => String(o.value) === String(selectedValue));
          setHighlightedIndex(idx >= 0 ? idx : 0);
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        setSearchQuery('');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredOptions.length - 1));
      } else if (e.key === 'Enter' && highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
        e.preventDefault();
        handleSelect(filteredOptions[highlightedIndex].value);
      }
    };

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-xl min-h-[34px]',
      md: 'px-3.5 py-2.5 text-sm rounded-xl min-h-[42px]',
      lg: 'px-4 py-3 text-base rounded-2xl min-h-[48px]',
    };

    return (
      <div
        className={cn('w-full space-y-1.5 text-left', isOpen && 'relative z-50')}
        ref={containerRef}
        onClick={(e) => e.stopPropagation()}
      >
        {label && (
          <label
            htmlFor={generatedId}
            className="block text-xs font-bold uppercase tracking-wider text-[#052659] dark:text-[#C1E8FF]"
          >
            {label.replace(/\s*\*+\s*$/, '')} {required && <span className="text-rose-500">*</span>}
          </label>
        )}

        <div className="relative">
          {/* Trigger Button */}
          <button
            ref={triggerRef}
            type="button"
            id={generatedId}
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled) setIsOpen((prev) => !prev);
            }}
            onKeyDown={handleKeyDown}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            className={cn(
              'group w-full flex items-center justify-between gap-2 transition-all duration-200 cursor-pointer select-none text-left',
              'bg-white/90 dark:bg-[#0b162a]/85 backdrop-blur-md',
              'border border-[#7DA0CA]/55 dark:border-[#C1E8FF]/20',
              'shadow-xs hover:border-[#2563EB]/70 dark:hover:border-[#C1E8FF]/45 hover:shadow-sm',
              'focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] dark:focus:border-[#C1E8FF]/60',
              isOpen && 'border-[#2563EB] dark:border-[#C1E8FF]/60 ring-2 ring-[#2563EB]/20 shadow-md',
              disabled && 'opacity-50 cursor-not-allowed shadow-none',
              error && 'border-rose-500 focus:border-rose-500 ring-rose-500/20',
              sizeStyles[size],
              className
            )}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1 truncate">
              {icon && (
                <span className="text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0 transition-colors">
                  {icon}
                </span>
              )}
              <span
                className={cn(
                  'truncate',
                  !selectedOption || selectedOption.value === ''
                    ? 'text-[#5483B3] dark:text-[#7DA0CA]/70 font-medium'
                    : currentTone
                    ? cn(currentTone.text, 'font-bold')
                    : 'text-[#021024] dark:text-white font-semibold'
                )}
              >
                {selectedOption && selectedOption.value !== '' ? selectedOption.label : placeholder}
              </span>
            </div>

            <ChevronDown
              className={cn(
                'w-4 h-4 text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0 transition-transform duration-200',
                isOpen && 'rotate-180 text-[#2563EB] dark:text-[#C1E8FF]'
              )}
            />
          </button>

          {/* Hidden Native Select for forms */}
          <select
            ref={ref}
            name={name}
            value={selectedValue}
            onChange={onChange}
            required={required}
            disabled={disabled}
            className="sr-only pointer-events-none"
            tabIndex={-1}
            aria-hidden="true"
            {...props}
          >
            {placeholder && (
              <option value="" disabled hidden>
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {/* Dropdown Menu Panel (Portaled to body to prevent clipping) */}
          {typeof document !== 'undefined' &&
            isOpen &&
            menuCoords &&
            createPortal(
              <div
                ref={listboxRef}
                role="listbox"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                style={{
                  position: 'fixed',
                  top: menuCoords.top,
                  bottom: menuCoords.bottom,
                  left: menuCoords.left,
                  minWidth: menuCoords.width,
                  zIndex: 9999,
                }}
                className={cn(
                  'p-1.5 rounded-2xl overscroll-contain',
                  menuCoords.openUpward ? 'origin-bottom' : 'origin-top',
                  'bg-white/98 dark:bg-[#061229]/95 backdrop-blur-2xl',
                  'border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/20',
                  'shadow-[0_20px_50px_-12px_rgba(2,16,36,0.18)] dark:shadow-[0_25px_55px_-12px_rgba(0,0,0,0.75)]',
                  'animate-in fade-in-0 zoom-in-95 duration-150 ease-out'
                )}
              >
                {/* Search Box */}
                {shouldShowSearch && (
                  <div className="relative mb-1.5 px-0.5 pt-0.5" onClick={(e) => e.stopPropagation()}>
                    <Search className="w-3.5 h-3.5 text-[#5483B3] dark:text-[#7DA0CA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Type to filter..."
                      className={cn(
                        'w-full bg-[#EAF4FC]/70 dark:bg-[#021024]/70 border border-[#7DA0CA]/40 dark:border-[#C1E8FF]/15 rounded-xl pl-8 pr-7 py-1.5',
                        'text-xs sm:text-sm text-[#021024] dark:text-white placeholder-[#5483B3] dark:placeholder-[#7DA0CA]/60',
                        'focus:outline-none focus:border-[#2563EB] dark:focus:border-[#C1E8FF]/50 focus:ring-2 focus:ring-[#2563EB]/15 transition'
                      )}
                      onKeyDown={handleKeyDown}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5483B3] hover:text-[#021024] dark:text-[#7DA0CA] dark:hover:text-white rounded-lg transition"
                        title="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {/* Scrollable Options List */}
                <div
                  ref={optionsListRef}
                  onMouseLeave={() => setHighlightedIndex(-1)}
                  onWheel={(e) => e.stopPropagation()}
                  style={{ maxHeight: `${menuCoords.maxListHeight}px` }}
                  className={cn(
                    menuMaxHeightClass,
                    'overflow-y-auto overscroll-contain space-y-1 px-0.5 py-0.5 custom-scrollbar'
                  )}
                >
                  {filteredOptions.length === 0 ? (
                    <div className="py-6 px-3 text-center">
                      <Search className="w-4 h-4 mx-auto mb-1.5 text-[#5483B3] dark:text-[#7DA0CA]" />
                      <p className="text-xs font-semibold text-[#021024] dark:text-white">No matching options</p>
                    </div>
                  ) : (
                    filteredOptions.map((opt, idx) => {
                      const isSelected = String(opt.value) === String(selectedValue);
                      const isHighlighted = idx === highlightedIndex;
                      const optTone = getOptionTone(opt.value);

                      return (
                        <button
                          key={`${opt.value}-${idx}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelect(opt.value);
                          }}
                          onMouseEnter={() => setHighlightedIndex(idx)}
                          className={cn(
                            'group w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors duration-150',
                            'text-xs sm:text-sm font-semibold cursor-pointer',
                            optTone
                              ? isSelected
                                ? optTone.selected
                                : isHighlighted
                                ? optTone.highlighted
                                : cn(optTone.text, optTone.hover)
                              : isSelected
                              ? 'bg-[#C1E8FF]/65 dark:bg-[#2563EB]/25 text-[#021024] dark:text-white font-bold ring-1 ring-inset ring-[#7DA0CA]/60 dark:ring-[#C1E8FF]/35'
                              : isHighlighted
                              ? 'bg-[#EAF4FC] dark:bg-white/10 text-[#021024] dark:text-white'
                              : 'text-[#052659] dark:text-[#C1E8FF] hover:bg-[#EAF4FC] dark:hover:bg-white/10 hover:text-[#021024] dark:hover:text-white'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                            <div className="min-w-0 flex-1">
                              <span className="truncate block">{opt.label}</span>
                              {opt.description && (
                                <span className="block text-[11px] opacity-75 font-normal truncate mt-0.5">
                                  {opt.description}
                                </span>
                              )}
                            </div>
                          </div>

                          {isSelected && (
                            <span
                              className={cn(
                                'w-5 h-5 rounded-full flex items-center justify-center shrink-0 shadow-xs',
                                optTone ? optTone.checkBg : 'bg-[#2563EB]'
                              )}
                            >
                              <Check className="w-3 h-3 !text-white stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>,
              document.body
            )}
        </div>

        {error && <p className="text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>}
        {!error && helperText && <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA]">{helperText}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
