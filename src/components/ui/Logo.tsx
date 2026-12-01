import React from 'react';
import Link from 'next/link';
import { APP_NAME, APP_TAGLINE } from '@/config/app';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitleText?: string;
  subtitleClassName?: string;
  showText?: boolean;
  iconOnly?: boolean;
  href?: string;
  onClick?: () => void;
}

export function Logo({
  size = 'md',
  showSubtitle = false,
  subtitleText,
  subtitleClassName,
  showText = true,
  iconOnly = false,
  href,
  onClick,
}: LogoProps) {
  const iconSizes = {
    sm: 'w-7 h-7 text-sm rounded-lg',
    md: 'w-9 h-9 text-base rounded-xl',
    lg: 'w-12 h-12 text-xl rounded-2xl',
    xl: 'w-14 h-14 sm:w-16 sm:h-16 text-2xl sm:text-3xl rounded-2xl',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl sm:text-4xl',
  };

  const shouldRenderText = showText && !iconOnly;

  const content = (
    <div className={`flex items-center select-none min-w-0 max-w-full ${shouldRenderText ? 'gap-2.5' : 'justify-center'}`}>
      <div
        className={`flex items-center justify-center font-black shadow-md transition-colors bg-brand-600 avatar-badge border border-brand-500/40 shrink-0 ${iconSizes[size]}`}
        style={{ color: '#FFFFFF' }}
      >
        H
      </div>
      {shouldRenderText && (
        <div className="min-w-0 overflow-hidden">
          <div className={`font-black tracking-tight text-slate-100 flex items-center gap-1.5 ${textSizes[size]}`}>
            <span className="truncate">{APP_NAME}</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shrink-0"></span>
          </div>
          {showSubtitle && (
            <p className={`text-[10px] font-semibold tracking-wider uppercase text-slate-400 dark:text-slate-400 truncate max-w-full ${subtitleClassName || ''}`}>
              {subtitleText || APP_TAGLINE}
            </p>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} onClick={onClick} className="inline-flex items-center min-w-0 max-w-full transition-opacity hover:opacity-90">
        {content}
      </Link>
    );
  }

  return (
    <div onClick={onClick} className={`min-w-0 max-w-full ${onClick ? 'cursor-pointer' : undefined}`}>
      {content}
    </div>
  );
}
