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
  if (['COMPLETED', 'ACTIVE', 'APPROVED'].includes(upper)) {
    return 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]';
  }
  if (['IN_PROGRESS', 'URGENT'].includes(upper)) {
    return 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]';
  }
  if (['HIGH', 'REJECTED', 'CANCELLED'].includes(upper)) {
    return 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.5)]';
  }
  if (['TODO', 'SUBMITTED', 'IN_REVIEW', 'CHANGES_REQUESTED'].includes(upper)) {
    return 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.5)]';
  }
  if (['ADMIN'].includes(upper)) {
    return 'bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.5)]';
  }
  if (['MANAGER'].includes(upper)) {
    return 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.5)]';
  }
  if (['LOW'].includes(upper)) {
    return 'bg-slate-400';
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

    // Check viewport space to flip upward if near screen bottom
    useEffect(() => {
      if (isOpen && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        if (spaceBelow < 220 && rect.top > spaceBelow) {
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
          e.preventDefault();
          setIsOpen(false);
          setSearchQuery('');
          break;
        case 'Tab':
          setIsOpen(false);
          setSearchQuery('');
          break;
      }
    };

    const sizeStyles = {
      sm: 'py-1.5 px-3 text-xs rounded-lg',
      md: 'py-2.5 px-4 text-xs sm:text-sm rounded-xl',
      lg: 'py-3 px-4.5 text-sm sm:text-base rounded-2xl',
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
            {label} {required && <span className="text-rose-400">*</span>}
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
              'w-full flex items-center justify-between gap-2.5 transition-all duration-200 cursor-pointer select-none text-left',
              'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700/80 text-[#052659] dark:text-slate-100 shadow-sm',
              'hover:border-brand-500/70 dark:hover:border-brand-400/70 hover:bg-slate-50/60 dark:hover:bg-slate-850 focus:outline-none',
              isOpen && 'border-brand-500 dark:border-brand-400 ring-2 ring-brand-500/20 dark:ring-brand-400/25 bg-white dark:bg-slate-900',
              disabled && 'opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700/80',
              error && 'border-rose-500 focus:border-rose-500 ring-rose-500/20',
              sizeStyles[size],
              className
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate">
              {icon && <span className="text-slate-500 dark:text-slate-400 shrink-0">{icon}</span>}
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
                {selectedOption ? selectedOption.label : placeholder}
              </span>
            </div>

            <ChevronDown
              className={cn(
                'w-4 h-4 text-slate-400 dark:text-slate-400 shrink-0 transition-transform duration-200',
                isOpen && 'rotate-180 text-brand-600 dark:text-brand-400'
              )}
            />
          </button>

          {/* Hidden Native Select for standard form submissions & ref access */}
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
              className={cn(
                'absolute left-0 right-0 z-50 p-1.5 rounded-2xl shadow-2xl',
                openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
                'bg-white/98 dark:bg-slate-900/98 backdrop-blur-2xl border border-slate-200 dark:border-slate-700/90 shadow-slate-900/15 dark:shadow-black/80',
                'animate-in fade-in zoom-in-95 duration-150'
              )}
            >
              {/* Optional Search Box */}
              {shouldShowSearch && (
                <div className="relative mb-1.5 px-1 pt-1" onClick={(e) => e.stopPropagation()}>
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search options..."
                    className={cn(
                      'w-full bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-7 py-1.5',
                      'text-xs text-[#021024] dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-brand-500 dark:focus:border-brand-400 transition'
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
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Options Scrollable List */}
              <div className="max-h-60 overflow-y-auto space-y-0.5 px-0.5 py-0.5 custom-scrollbar">
                {filteredOptions.length === 0 ? (
                  <div className="py-6 px-3 text-center">
                    <Search className="w-5 h-5 text-slate-400 dark:text-slate-600 mx-auto mb-1.5" />
                    <p className="text-xs text-[#1E4D7B] dark:text-slate-400 font-medium">No options found</p>
                    {searchQuery && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-500 mt-0.5">
                        No match for &quot;{searchQuery}&quot;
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
                          'w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left transition-all duration-150',
                          'text-xs sm:text-sm font-medium',
                          isSelected
                            ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 font-bold border border-brand-200 dark:border-brand-500/40'
                            : isHighlighted
                            ? 'bg-brand-50/90 dark:bg-slate-800/90 text-[#021024] dark:text-white'
                            : 'text-[#052659] dark:text-slate-300 hover:bg-brand-50/80 dark:hover:bg-slate-800/80 hover:text-[#021024] dark:hover:text-white'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                          {optBadge && (
                            <span className={cn('w-2 h-2 rounded-full shrink-0', optBadge)} />
                          )}
                          <div className="min-w-0 flex-1">
                            <span className="truncate block">{opt.label}</span>
                            {opt.description && (
                              <span className="block text-[10px] text-slate-500 dark:text-slate-400 font-normal truncate mt-0.5">
                                {opt.description}
                              </span>
                            )}
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-4 h-4 rounded-full bg-brand-500/20 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[2.5]" />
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
