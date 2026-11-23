import React from 'react';
import { cn } from '@/lib/utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverEffect?: boolean;
}

export function Card({ className, children, hoverEffect = false, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-md',
        hoverEffect && 'transition-all duration-200 hover:border-slate-700 hover:shadow-lg',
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
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 break-words">{title}</span>
        <div className="p-2 sm:p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-brand-400 shrink-0">
          {icon}
        </div>
      </div>
      <div className="mt-3 sm:mt-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-2xl sm:text-3xl font-black text-white tracking-tight break-words">{value}</span>
        {trend && (
          <span
            className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
              trend.positive ? 'text-emerald-400 bg-emerald-950/60' : 'text-rose-400 bg-rose-950/60'
            }`}
          >
            {trend.value}
          </span>
        )}
      </div>
      {subtext && <p className="text-xs text-slate-400 mt-1.5 sm:mt-2 font-medium break-words">{subtext}</p>}
    </Card>
  );
}
