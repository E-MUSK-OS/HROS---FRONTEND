'use client';

import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Loader2, X, Smile } from 'lucide-react';
import { Theme, EmojiStyle, SkinTonePickerLocation, SuggestionMode, EmojiClickData } from 'emoji-picker-react';

// Lazy-load emoji picker to maintain light bundle size
const DynamicEmojiPicker = dynamic(() => import('emoji-picker-react'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-64 sm:h-72 flex flex-col items-center justify-center bg-slate-900/95 text-slate-400 gap-2">
      <Loader2 className="w-6 h-6 animate-spin text-brand-400" />
      <span className="text-xs font-medium text-slate-400">Loading emojis...</span>
    </div>
  ),
});

export interface WhatsAppEmojiPickerProps {
  onEmojiSelect: (emoji: string) => void;
  onClose?: () => void;
  isOpen: boolean;
  position?: 'bottom-up' | 'top-down' | 'popover' | 'modal' | 'inline';
  className?: string;
  width?: string | number;
  height?: string | number;
  title?: string;
}

export function WhatsAppEmojiPicker({
  onEmojiSelect,
  onClose,
  isOpen,
  position = 'popover',
  className = '',
  width = '100%',
  height = 360,
  title,
}: WhatsAppEmojiPickerProps) {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Synchronize theme with HROS document dark class
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkDark = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'));
    };
    checkDark();

    const observer = new MutationObserver(checkDark);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  // Handle ESC key to dismiss
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Click outside to dismiss (only in popover/modal modes when visible)
  useEffect(() => {
    if (!isOpen || position === 'inline') return;
    const handleClickOutside = (e: MouseEvent) => {
      if (!containerRef.current || containerRef.current.offsetParent === null) {
        return;
      }
      if (!containerRef.current.contains(e.target as Node)) {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('.emoji-picker-trigger') ||
          target?.closest('.chat-reaction-picker') ||
          target?.closest('.mobile-emoji-drawer') ||
          target?.closest('.desktop-emoji-popover')
        ) {
          return;
        }
        onClose?.();
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 50);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, position, onClose]);

  if (!isOpen) return null;

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    onEmojiSelect(emojiData.emoji);
  };

  // WhatsApp styling overrides for EmojiPickerReact
  const customThemeStyles: React.CSSProperties = isDarkMode
    ? ({
        '--epr-bg-color': '#0f172a',
        '--epr-category-label-bg-color': '#0f172a',
        '--epr-category-label-text-color': '#cbd5e1',
        '--epr-category-label-height': '32px',
        '--epr-category-icon-active-color': '#38bdf8',
        '--epr-category-icon-inactive-color': '#64748b',
        '--epr-text-color': '#f1f5f9',
        '--epr-search-input-bg-color': '#1e293b',
        '--epr-search-input-text-color': '#f8fafc',
        '--epr-search-input-placeholder-color': '#94a3b8',
        '--epr-search-border-color': 'rgba(71, 85, 105, 0.6)',
        '--epr-hover-bg-color': 'rgba(51, 65, 85, 0.55)',
        '--epr-focus-bg-color': 'rgba(51, 65, 85, 0.75)',
        '--epr-border-color': 'rgba(51, 65, 85, 0.4)',
        '--epr-preview-text-color': '#94a3b8',
      } as any)
    : ({
        '--epr-bg-color': '#ffffff',
        '--epr-category-label-bg-color': '#f8fafc',
        '--epr-category-label-text-color': '#0f172a',
        '--epr-category-label-height': '32px',
        '--epr-category-icon-active-color': '#0284c7',
        '--epr-category-icon-inactive-color': '#64748b',
        '--epr-text-color': '#0f172a',
        '--epr-search-input-bg-color': '#f1f5f9',
        '--epr-search-input-text-color': '#0f172a',
        '--epr-search-input-placeholder-color': '#64748b',
        '--epr-search-border-color': '#cbd5e1',
        '--epr-hover-bg-color': '#e2e8f0',
        '--epr-focus-bg-color': '#cbd5e1',
        '--epr-border-color': '#e2e8f0',
        '--epr-preview-text-color': '#64748b',
      } as any);

  // 1. Centered Modal Mode (used for picking reactions)
  if (position === 'modal') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
        <div
          ref={containerRef}
          className="w-full max-w-sm sm:max-w-md bg-slate-900/98 backdrop-blur-xl rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.8)] border border-slate-700/80 overflow-hidden flex flex-col ring-1 ring-white/10 animate-in zoom-in-95 duration-150"
        >
          {/* Header */}
          <div className="px-4 py-2.5 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smile className="w-4 h-4 text-brand-400" />
              <span className="text-xs font-bold text-slate-200">
                {title || 'Choose Reaction'}
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Picker */}
          <div className="w-full" style={customThemeStyles}>
            <DynamicEmojiPicker
              onEmojiClick={handleEmojiClick}
              theme={isDarkMode ? Theme.DARK : Theme.LIGHT}
              emojiStyle={EmojiStyle.APPLE}
              width="100%"
              height={360}
              searchPlaceHolder="Search emoji..."
              lazyLoadEmojis={true}
              skinTonePickerLocation={SkinTonePickerLocation.NONE}
              skinTonesDisabled={true}
              suggestedEmojisMode={SuggestionMode.RECENT}
              previewConfig={{ showPreview: false }}
            />
          </div>
        </div>
      </div>
    );
  }

  // 2. Inline Drawer Mode (used for Mobile WhatsApp drawer directly in chat flow)
  if (position === 'inline') {
    return (
      <div
        ref={containerRef}
        className={`w-full overflow-hidden bg-slate-950/98 border-t border-slate-800 ${className}`}
        style={customThemeStyles}
      >
        <DynamicEmojiPicker
          onEmojiClick={handleEmojiClick}
          theme={isDarkMode ? Theme.DARK : Theme.LIGHT}
          emojiStyle={EmojiStyle.APPLE}
          width="100%"
          height={height || 280}
          searchPlaceHolder="Search emoji..."
          searchDisabled={true}
          lazyLoadEmojis={true}
          skinTonePickerLocation={SkinTonePickerLocation.NONE}
          skinTonesDisabled={true}
          suggestedEmojisMode={SuggestionMode.RECENT}
          previewConfig={{ showPreview: false }}
        />
      </div>
    );
  }

  // 3. Desktop Floating Popover Card
  return (
    <div
      ref={containerRef}
      className={`rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.35)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden ring-1 ring-slate-200/60 dark:ring-white/10 animate-in fade-in zoom-in-95 duration-150 ${className}`}
      style={customThemeStyles}
    >
      {title && (
        <div className="px-3.5 py-2 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs font-semibold text-slate-300">
          <div className="flex items-center gap-1.5">
            <Smile className="w-3.5 h-3.5 text-brand-400" />
            <span>{title}</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
      <DynamicEmojiPicker
        onEmojiClick={handleEmojiClick}
        theme={isDarkMode ? Theme.DARK : Theme.LIGHT}
        emojiStyle={EmojiStyle.APPLE}
        width={width}
        height={height}
        searchPlaceHolder="Search emoji..."
        lazyLoadEmojis={true}
        skinTonePickerLocation={SkinTonePickerLocation.NONE}
        skinTonesDisabled={true}
        suggestedEmojisMode={SuggestionMode.RECENT}
        previewConfig={{ showPreview: false }}
      />
    </div>
  );
}
