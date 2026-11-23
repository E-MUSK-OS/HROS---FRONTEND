'use client';

import React from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { getInitials } from '@/lib/utils';
import { Cake, Calendar, Sparkles, MessageSquare, PartyPopper, ChevronRight } from 'lucide-react';

export interface BirthdayEmployee {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  department: string | null;
  jobTitle: string | null;
  workspaceName?: string;
  birthdayFormatted: string;
  isToday?: boolean;
}

export interface UpcomingBirthdayEmployee extends BirthdayEmployee {
  daysRemaining: number;
  relativeLabel: string;
}

interface BirthdaySectionProps {
  birthdays?: {
    today: BirthdayEmployee[];
    upcoming: UpcomingBirthdayEmployee[];
  };
  className?: string;
}

export function BirthdaySection({ birthdays, className = '' }: BirthdaySectionProps) {
  const todayList = birthdays?.today || [];
  const upcomingList = birthdays?.upcoming || [];
  const hasBirthdaysToday = todayList.length > 0;
  const hasUpcomingBirthdays = upcomingList.length > 0;

  return (
    <Card className={`relative overflow-hidden border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/90 shadow-sm ${className}`}>
      {/* Decorative subtle background gradient */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-52 h-52 rounded-full bg-gradient-to-br from-purple-500/10 via-pink-500/10 to-amber-500/10 blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-500 via-rose-500 to-amber-400 p-[1px] shadow-sm">
            <div className="w-full h-full rounded-[11px] bg-white dark:bg-slate-900 flex items-center justify-center text-pink-500 dark:text-pink-400">
              <Cake className="w-5 h-5 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Birthdays & Celebrations
              </h3>
              {hasBirthdaysToday && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-pink-500/15 text-pink-600 dark:text-pink-300 border border-pink-500/30 animate-pulse">
                  <PartyPopper className="w-3 h-3" />
                  {todayList.length} Today!
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Celebrate your teammates and never miss a milestone
            </p>
          </div>
        </div>

        <Link
          href="/chat"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-500 transition self-start sm:self-center"
        >
          <span>Open Team Chat</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="pt-4 space-y-6">
        {/* Today's Birthdays Section */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              Today's Birthdays
            </span>
          </div>

          {hasBirthdaysToday ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {todayList.map((emp) => (
                <div
                  key={emp.id}
                  className="relative group p-4 rounded-2xl bg-gradient-to-r from-pink-500/10 via-amber-500/5 to-purple-500/10 dark:from-pink-950/30 dark:via-slate-900/40 dark:to-purple-950/20 border border-pink-500/25 dark:border-pink-500/30 hover:border-pink-500/50 transition-all duration-200 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Avatar with Celebration Badge */}
                      <div className="relative shrink-0">
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.fullName}
                            className="w-12 h-12 rounded-2xl object-cover border-2 border-pink-500/40 shadow-sm"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-pink-600 to-purple-600 text-white font-black text-sm flex items-center justify-center shadow-sm">
                            {getInitials(emp.fullName)}
                          </div>
                        )}
                        <span className="absolute -bottom-1 -right-1 text-sm bg-white dark:bg-slate-900 rounded-full p-0.5 shadow-sm border border-pink-500/30 leading-none">
                          🎂
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {emp.fullName}
                          </h4>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-pink-500/20 text-pink-600 dark:text-pink-300 border border-pink-500/40">
                            🎉 Celebrating Today!
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {emp.jobTitle || emp.department || 'Team Member'}
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/chat"
                      className="shrink-0 p-2 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-pink-50 dark:hover:bg-pink-950/40 border border-slate-200 dark:border-slate-700/80 text-pink-600 dark:text-pink-400 transition shadow-xs"
                      title={`Wish ${emp.fullName} a Happy Birthday`}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-[#F0F8FF] dark:bg-slate-950/50 border border-dashed border-[#C1E8FF] dark:border-slate-800 text-center flex flex-col items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center text-pink-500 dark:text-pink-400 mb-2 border border-[#C1E8FF] dark:border-slate-700 shadow-2xs">
                <Cake className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#021024] dark:text-slate-200">
                No birthdays today
              </p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-slate-400 font-medium mt-0.5">
                Check upcoming celebrations below to plan team wishes in advance!
              </p>
            </div>
          )}
        </div>

        {/* Upcoming Birthdays Section (Next 7 Days) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-500" />
              Upcoming in the next 7 days
            </span>
            {hasUpcomingBirthdays && (
              <span className="text-[11px] font-semibold text-slate-400">
                {upcomingList.length} coming up
              </span>
            )}
          </div>

          {hasUpcomingBirthdays ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {upcomingList.map((emp) => (
                <div
                  key={emp.id}
                  className="p-3 rounded-xl bg-[#F0F8FF] dark:bg-slate-950/50 border border-[#C1E8FF] dark:border-slate-800/80 flex items-center justify-between gap-3 hover:border-brand-400 dark:hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {emp.avatarUrl ? (
                      <img
                        src={emp.avatarUrl}
                        alt={emp.fullName}
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-brand-500/15 text-brand-600 dark:text-brand-300 font-bold text-xs flex items-center justify-center shrink-0 border border-brand-500/20">
                        {getInitials(emp.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h5 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                        {emp.fullName}
                      </h5>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {emp.birthdayFormatted}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      emp.daysRemaining === 1
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                        : 'bg-brand-500/10 text-brand-600 dark:text-brand-300 border-brand-500/20'
                    }`}
                  >
                    {emp.relativeLabel}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500 italic py-2">
              No upcoming birthdays approaching in the next 7 days.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

