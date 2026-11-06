'use client';

import React, { useState, useRef, useEffect } from 'react';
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
}

function getOptionBadge(val: string) {
  if (!val) return null;
  const upper = String(val).toUpperCase();
  if (['COMPLETED', 'ACTIVE', 'APPROVED', 'RESOLVED'].includes(upper)) {
    return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]';
  }
  if (['IN_PROGRESS', 'URGENT', 'WARNING'].includes(upper)) {
    return 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]';
  }
  if (['HIGH', 'REJECTED', 'CANCELLED', 'OVERDUE'].includes(upper)) {
    return 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]';
  }
  if (['TODO', 'SUBMITTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'PENDING'].includes(upper)) {
    return 'bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.6)]';
  }
  if (['ADMIN', 'MASTER_ADMIN'].includes(upper)) {
    return 'bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]';
  }
  if (['MANAGER', 'CALL', 'MEETING'].includes(upper)) {
    return 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]';
  }
  if (['LOW', 'PERSONAL', 'GENERAL'].includes(upper)) {
    return 'bg-slate-400 shadow-[0_0_6px_rgba(148,163,184,0.4)]';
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
    const searchInputRef = useRef<HTMLInputElement>(null);
    const optionsListRef = useRef<HTMLDivElement>(null);

    const [isOpen, setIsOpen] = useState(false);
    const [openUpward, setOpenUpward] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);

    const [selectedValue, setSelectedValue] = useState<string>(
      value !== undefined
        ? String(value)
        : defaultValue !== undefined
        ? String(defaultValue)
        : ''
    );

    // Keep state synced with controlled value prop
    useEffect(() => {
      if (value !== undefined) {
        setSelectedValue(String(value));
      }
    }, [value]);

    // Prevent wheel events inside dropdown from scrolling the parent container / modal card
    useEffect(() => {
      const el = optionsListRef.current;
      if (!el || !isOpen) return;

      const onWheel = (e: WheelEvent) => {
        e.stopPropagation();

        const { scrollTop, scrollHeight, clientHeight } = el;
        const isScrollable = scrollHeight > clientHeight;

        // If not scrollable at all, prevent parent scroll
        if (!isScrollable) {
          e.preventDefault();
          return;
        }

        const isAtTop = scrollTop <= 0;
        const isAtBottom = scrollTop + clientHeight >= scrollHeight - 1;

        // If at top and scrolling up, or at bottom and scrolling down, prevent parent scroll
        if ((e.deltaY < 0 && isAtTop) || (e.deltaY > 0 && isAtBottom)) {
          e.preventDefault();
        }
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', onWheel);
      };
    }, [isOpen]);

    // Check viewport space to flip upward if near screen bottom
    useEffect(() => {
      if (isOpen && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        if (spaceBelow < 240 && rect.top > spaceBelow) {
          setOpenUpward(true);
        } else {
          setOpenUpward(false);
        }
      }
    }, [isOpen]);

    // Close on click outside
    useEffect(() => {
      const handleClickOutside = (e: MouseEvent | TouchEvent) => {
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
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

    // Focus search input when dropdown opens
    useEffect(() => {
      if (isOpen && shouldShowSearch) {
        setTimeout(() => {
          searchInputRef.current?.focus();
        }, 50);
      }
    }, [isOpen]);

    const shouldShowSearch = searchable ?? options.length >= 7;

    const filteredOptions = searchQuery.trim()
      ? options.filter((opt) =>
          opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
          opt.value.toLowerCase().includes(searchQuery.toLowerCase())
        )
      : options;

    const selectedOption = options.find((opt) => String(opt.value) === String(selectedValue));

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

    // Keyboard navigation
    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;

      if (!isOpen) {
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          setIsOpen(true);
        }
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setHighlightedIndex((prev) =>
            prev < filteredOptions.length - 1 ? prev + 1 : 0
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setHighlightedIndex((prev) =>
            prev > 0 ? prev - 1 : filteredOptions.length - 1
          );
          break;
        case 'Enter':
          e.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            handleSelect(filteredOptions[highlightedIndex].value);
          } else if (filteredOptions.length > 0 && searchQuery) {
            handleSelect(filteredOptions[0].value);
          }
          break;
        case 'Escape':
        case 'Tab':
          setIsOpen(false);
          setSearchQuery('');
          break;
      }
    };

    const sizeStyles = {
      sm: 'py-1.5 px-3 text-xs rounded-xl',
      md: 'py-2.5 px-3.5 text-xs sm:text-sm rounded-xl',
      lg: 'py-3 px-4 text-sm sm:text-base rounded-2xl',
    };

    const currentBadge = selectedOption ? getOptionBadge(selectedOption.value) : null;

    return (
      <div
        className={cn('w-full space-y-1.5 text-left', isOpen && 'relative z-50')}
        ref={containerRef}
        onClick={(e) => e.stopPropagation()}
      >
        {label && (
          <label
            htmlFor={generatedId}
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300 dark:text-slate-300"
          >
            {label.replace(/\s*\*+\s*$/, '')} {required && <span className="text-rose-400">*</span>}
          </label>
        )}

        <div className="relative">
          {/* Custom Select Trigger Button */}
          <button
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
              'group w-full flex items-center justify-between gap-2.5 transition-all duration-200 cursor-pointer select-none text-left',
              'bg-white/95 dark:bg-slate-900/90 backdrop-blur-md',
              'border border-slate-300/80 dark:border-slate-800 text-[#052659] dark:text-slate-100',
              'shadow-sm hover:shadow-md hover:border-brand-500/80 dark:hover:border-brand-400/80 hover:bg-slate-50/70 dark:hover:bg-slate-850/80',
              'focus:outline-none focus:ring-4 focus:ring-brand-500/15 focus:border-brand-500',
              isOpen && 'border-brand-500 dark:border-brand-400 ring-4 ring-brand-500/15 dark:ring-brand-400/20 bg-white dark:bg-slate-900 shadow-md',
              disabled && 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-800 shadow-none',
              error && 'border-rose-500 focus:border-rose-500 ring-rose-500/20',
              sizeStyles[size],
              className
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate">
              {icon && <span className="text-slate-400 group-hover:text-brand-500 dark:group-hover:text-brand-400 transition-colors shrink-0">{icon}</span>}
              {currentBadge && (
                <span className={cn('w-2 h-2 rounded-full shrink-0', currentBadge)} />
              )}
              <span
                className={cn(
                  'truncate font-medium',
                  !selectedOption || selectedOption.value === ''
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-[#021024] dark:text-slate-100 font-semibold'
                )}
              >
                {selectedOption && selectedOption.value !== '' ? selectedOption.label : placeholder}
              </span>
            </div>

            <ChevronDown
              className={cn(
                'w-4 h-4 text-slate-400 dark:text-slate-400 shrink-0 transition-transform duration-200 ease-out group-hover:text-brand-500 dark:group-hover:text-brand-400',
                isOpen && 'rotate-180 text-brand-600 dark:text-brand-400'
              )}
            />
          </button>

          {/* Hidden Native Select for form submissions & ref access */}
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

          {/* Dropdown Menu Panel */}
          {isOpen && (
            <div
              role="listbox"
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              className={cn(
                'absolute left-0 right-0 z-50 p-2 rounded-2xl overscroll-contain',
                openUpward ? 'bottom-full mb-2 origin-bottom' : 'top-full mt-2 origin-top',
                'bg-white/98 dark:bg-slate-900/98 backdrop-blur-2xl',
                'border border-slate-200/90 dark:border-slate-700/80',
                'shadow-[0_20px_45px_-12px_rgba(0,0,0,0.18)] dark:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.75)]',
                'animate-in fade-in-0 zoom-in-95 duration-150 ease-out'
              )}
            >
              {/* Search Box */}
              {shouldShowSearch && (
                <div className="relative mb-2 px-1 pt-0.5" onClick={(e) => e.stopPropagation()}>
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type to filter..."
                    className={cn(
                      'w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-8 py-2',
                      'text-xs sm:text-sm text-[#021024] dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500',
                      'focus:outline-none focus:border-brand-500 dark:focus:border-brand-400 focus:ring-2 focus:ring-brand-500/15 transition shadow-inner'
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
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 transition"
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Options Scrollable List */}
              <div
                ref={optionsListRef}
                onWheel={(e) => e.stopPropagation()}
                className="max-h-60 overflow-y-auto overscroll-contain space-y-1 px-1 py-1 custom-scrollbar"
              >
                {filteredOptions.length === 0 ? (
                  <div className="py-7 px-4 text-center">
                    <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center mx-auto mb-2 text-slate-400">
                      <Search className="w-4 h-4" />
                    </div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No matching options</p>
                    {searchQuery && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        No results found for &quot;{searchQuery}&quot;
                      </p>
                    )}
                  </div>
                ) : (
                  filteredOptions.map((opt, idx) => {
                    const isSelected = String(opt.value) === String(selectedValue);
                    const isHighlighted = idx === highlightedIndex;
                    const optBadge = getOptionBadge(opt.value);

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
                          'group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all duration-150',
                          'text-xs sm:text-sm font-medium cursor-pointer',
                          isSelected
                            ? 'bg-brand-500/15 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 font-bold border border-brand-500/30 shadow-sm'
                            : isHighlighted
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {opt.icon && <span className="shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-colors">{opt.icon}</span>}
                          {optBadge && (
                            <span className={cn('w-2 h-2 rounded-full shrink-0', optBadge)} />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="truncate block font-medium group-hover:translate-x-0.5 transition-transform duration-150">{opt.label}</span>
                            {opt.description && (
                              <span className="block text-[11px] text-slate-400 dark:text-slate-500 font-normal truncate mt-0.5">
                                {opt.description}
                              </span>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-5 h-5 rounded-full bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </div>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {error && <p className="text-xs font-medium text-rose-400">{error}</p>}
        {!error && helperText && <p className="text-xs text-slate-400">{helperText}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
