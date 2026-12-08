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
    <Card className={`relative overflow-hidden ${className}`}>
      {/* Decorative subtle single-color background glow */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-52 h-52 rounded-full bg-[#2563EB]/10 blur-2xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#C1E8FF]/60 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB]/15 dark:bg-[#2563EB]/20 border border-[#2563EB]/30 dark:border-[#60A5FA]/30 flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] shadow-xs">
            <Cake className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[#021024] dark:text-white tracking-tight">
                Birthdays & Celebrations
              </h3>
              {hasBirthdaysToday && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] border border-[#2563EB]/30">
                  <PartyPopper className="w-3 h-3" />
                  {todayList.length} Today!
                </span>
              )}
            </div>
            <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA]">
              Celebrate your teammates and never miss a milestone
            </p>
          </div>
        </div>

        <Link
          href="/chat"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:text-[#052659] dark:hover:text-white transition self-start sm:self-center"
        >
          <span>Open Team Chat</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="pt-4 space-y-6">
        {/* Today's Birthdays Section */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              Today&apos;s Birthdays
            </span>
          </div>

          {hasBirthdaysToday ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {todayList.map((emp) => (
                <div
                  key={emp.id}
                  className="relative group p-4 rounded-2xl bg-[#EAF4FC] dark:bg-[#0b1b3a]/85 border border-[#7DA0CA]/45 dark:border-[#60A5FA]/25 hover:border-[#2563EB]/60 dark:hover:border-[#60A5FA]/50 transition-all duration-200 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Avatar with Celebration Badge */}
                      <div className="relative shrink-0">
                        {emp.avatarUrl ? (
                          <img
                            src={emp.avatarUrl}
                            alt={emp.fullName}
                            className="w-12 h-12 rounded-2xl object-cover border-2 border-[#2563EB]/35 dark:border-[#60A5FA]/40 shadow-sm"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#2563EB] text-white font-black text-sm flex items-center justify-center shadow-sm">
                            {getInitials(emp.fullName)}
                          </div>
                        )}
                        <span className="absolute -bottom-1 -right-1 text-sm bg-white dark:bg-[#061229] rounded-full p-0.5 shadow-sm border border-[#C1E8FF] dark:border-white/20 leading-none">
                          🎂
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-[#021024] dark:text-white truncate">
                            {emp.fullName}
                          </h4>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] border border-[#2563EB]/30">
                            🎉 Celebrating Today!
                          </span>
                        </div>
                        <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] truncate mt-0.5">
                          {emp.jobTitle || emp.department || 'Team Member'}
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/chat"
                      className="shrink-0 p-2 rounded-xl bg-white dark:bg-[#061229] hover:bg-[#F0F8FF] dark:hover:bg-[#13294f] border border-[#C1E8FF] dark:border-white/15 text-[#2563EB] dark:text-[#60A5FA] transition shadow-xs"
                      title={`Wish ${emp.fullName} a Happy Birthday`}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-[#F0F8FF]/90 dark:bg-[#061229]/60 border border-dashed border-[#7DA0CA]/55 dark:border-[#C1E8FF]/20 text-center flex flex-col items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-white dark:bg-[#0b1b3a] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] mb-2 border border-[#C1E8FF] dark:border-white/15 shadow-2xs">
                <Cake className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-[#021024] dark:text-white">
                No birthdays today
              </p>
              <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] font-medium mt-0.5">
                Check upcoming celebrations below to plan team wishes in advance!
              </p>
            </div>
          )}
        </div>

        {/* Upcoming Birthdays Section (Next 7 Days) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              Upcoming in the next 7 days
            </span>
            {hasUpcomingBirthdays && (
              <span className="text-[11px] font-semibold text-[#1E4D7B] dark:text-[#7DA0CA]">
                {upcomingList.length} coming up
              </span>
            )}
          </div>

          {hasUpcomingBirthdays ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {upcomingList.map((emp) => (
                <div
                  key={emp.id}
                  className="p-3 rounded-xl bg-[#F0F8FF]/90 dark:bg-[#061229]/65 border border-[#C1E8FF] dark:border-white/15 flex items-center justify-between gap-3 hover:border-[#2563EB]/60 dark:hover:border-[#C1E8FF]/35 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {emp.avatarUrl ? (
                      <img
                        src={emp.avatarUrl}
                        alt={emp.fullName}
                        className="w-9 h-9 rounded-xl object-cover shrink-0 border border-[#7DA0CA]/50 dark:border-white/20"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#2563EB]/15 text-[#2563EB] dark:text-[#C1E8FF] font-bold text-xs flex items-center justify-center shrink-0 border border-[#2563EB]/25">
                        {getInitials(emp.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h5 className="text-xs font-bold text-[#021024] dark:text-white truncate">
                        {emp.fullName}
                      </h5>
                      <p className="text-[11px] text-[#1E4D7B] dark:text-[#7DA0CA] truncate">
                        {emp.birthdayFormatted}
                      </p>
                    </div>
                  </div>

                  <span
                    className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] border-[#2563EB]/25"
                  >
                    {emp.relativeLabel}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] italic py-2">
              No upcoming birthdays approaching in the next 7 days.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

