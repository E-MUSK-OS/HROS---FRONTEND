import React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export function Card({ className, children, hoverEffect = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'hros-glass-panel rounded-2xl p-4 sm:p-6',
        hoverEffect &&
          'transition-all duration-200 hover:border-[#7DA0CA]/60 dark:hover:border-[#C1E8FF]/30 hover:-translate-y-0.5',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function StatCard({
  title,
  value,
  icon,
  trend,
  subtext,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: string; positive: boolean };
  subtext?: string;
}) {
  return (
    <Card hoverEffect className="flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA] break-words">
          {title}
        </span>
        <div className="p-2 sm:p-2.5 rounded-xl bg-[#2563EB]/12 dark:bg-blue-500/15 border border-[#7DA0CA]/35 dark:border-blue-400/25 text-[#2563EB] dark:text-[#C1E8FF] shrink-0">
          {icon}
        </div>
      </div>
      <div className="mt-3 sm:mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-2xl sm:text-3xl font-black text-[#021024] dark:text-white tracking-tight break-words">
          {value}
        </span>
        {trend && (
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
              trend.positive
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/15'
                : 'text-rose-600 dark:text-rose-400 bg-rose-500/15'
            }`}
          >
            {trend.value}
          </span>
        )}
      </div>
      {subtext && (
        <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] mt-1.5 sm:mt-2 font-medium break-words">{subtext}</p>
      )}
    </Card>
  );
}
