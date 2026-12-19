'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { CalendarDays, Edit2, Trash2, X, CheckCircle2, Ban, Plus, Lock } from 'lucide-react';

export interface HolidayItem {
  id: string;
  holidayDate: string; // YYYY-MM-DD
  reason: string;
  isPaid: boolean;
  createdBy?: string | null;
  createdAt?: string;
}

interface HolidayPanelProps {
  monthLabel: string;
  year: number;
  holidays: HolidayItem[];
  selectedDates: string[];
  isMonthLocked?: boolean;
  onRemoveSelectedDate: (dateKey: string) => void;
  onClearSelectedDates: () => void;
  onSaveHolidays: (payload: {
    editingId: string | null;
    dates: string[];
    reason: string;
    isPaid: boolean;
  }) => Promise<void>;
  onDeleteHoliday: (holiday: HolidayItem) => Promise<void>;
  saving: boolean;
  loading: boolean;
}

function formatHolidayDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function HolidayPanel({
  monthLabel,
  year,
  holidays,
  selectedDates,
  isMonthLocked = false,
  onRemoveSelectedDate,
  onClearSelectedDates,
  onSaveHolidays,
  onDeleteHoliday,
  saving,
  loading,
}: HolidayPanelProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayItem | null>(null);
  const [editDate, setEditDate] = useState('');
  const [reason, setReason] = useState('');
  const [isPaid, setIsPaid] = useState(true);

  useEffect(() => {
    if (editingHoliday) {
      setEditDate(editingHoliday.holidayDate);
      setReason(editingHoliday.reason);
      setIsPaid(editingHoliday.isPaid);
      setIsFormOpen(true);
    }
  }, [editingHoliday]);

  useEffect(() => {
    if (isMonthLocked) {
      setIsFormOpen(false);
      setEditingHoliday(null);
    }
  }, [isMonthLocked]);

  const handleOpenAdd = () => {
    if (isMonthLocked) return;
    setEditingHoliday(null);
    setEditDate('');
    setReason('');
    setIsPaid(true);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingHoliday(null);
    setEditDate('');
    setReason('');
    setIsPaid(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isMonthLocked) return;
    const trimmedReason = reason.trim();
    if (!trimmedReason) return;

    const targetDates = editingHoliday ? [editDate] : selectedDates;
    if (targetDates.length === 0) return;

    await onSaveHolidays({
      editingId: editingHoliday ? editingHoliday.id : null,
      dates: targetDates,
      reason: trimmedReason,
      isPaid,
    });

    handleCloseForm();
  };

  const sortedSelectedDates = [...selectedDates].sort();

  return (
    <div className="space-y-4">
      {/* Header Row with + Add button on the corner */}
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300 dark:text-slate-400 min-w-0">
          {monthLabel} {year} Holidays ({holidays.length})
        </h4>

        {isMonthLocked ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 shrink-0 whitespace-nowrap">
            <Lock className="w-3 h-3 shrink-0" />
            Month Paid &amp; Locked
          </span>
        ) : !isFormOpen ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenAdd}
            icon={<Plus className="w-3.5 h-3.5" />}
            className="text-xs font-bold shrink-0 whitespace-nowrap"
          >
            Add
          </Button>
        ) : null}
      </div>

      {/* Add / Edit Holiday Form (shown only when + Add or Edit is clicked) */}
      {isFormOpen && !isMonthLocked && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-2xl border border-slate-800 bg-slate-850/70 dark:bg-slate-900/60 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-100 dark:text-slate-200 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-brand-500" />
              <span>{editingHoliday ? 'Edit Holiday' : 'Add Holiday'}</span>
            </h4>
            <div className="flex items-center gap-2">
              {!editingHoliday && sortedSelectedDates.length > 0 && (
                <button
                  type="button"
                  onClick={onClearSelectedDates}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-300 dark:text-slate-300 hover:border-rose-500/50 hover:text-rose-500 transition cursor-pointer"
                >
                  Clear ({sortedSelectedDates.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseForm}
                className="px-2.5 py-1 rounded-lg border border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-100 dark:text-slate-200 hover:border-brand-500/60 hover:bg-slate-850 dark:hover:bg-slate-700 transition shadow-2xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>

          {/* Selected Date(s) Display */}
          {editingHoliday ? (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 dark:text-slate-400 mb-1">
                Holiday Date *
              </label>
              <input
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-50 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>
          ) : (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 dark:text-slate-400 mb-1.5">
                Selected Date(s) — click dates on calendar
              </label>
              {sortedSelectedDates.length === 0 ? (
                <div className="text-xs text-slate-400 px-3 py-2 rounded-xl border border-dashed border-slate-700 bg-white/70 dark:bg-slate-950/30">
                  Select one or more dates from the calendar grid.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {sortedSelectedDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-brand-500/15 text-brand-600 dark:text-brand-300 border border-brand-500/30"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() => onRemoveSelectedDate(d)}
                        className="hover:text-rose-500 cursor-pointer"
                        title={`Remove ${d}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reason */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 dark:text-slate-400 mb-1">
              Reason *
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Diwali, Republic Day, Maintenance..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Paid / Unpaid Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-300 dark:text-slate-400 mb-1.5">
              Holiday Type *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPaid(true)}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  isPaid
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 ring-1 ring-emerald-500'
                    : 'border-slate-700 bg-white dark:bg-slate-900 text-slate-300 dark:text-slate-400 hover:border-emerald-500/50'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Paid</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPaid(false)}
                className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  !isPaid
                    ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300 ring-1 ring-rose-500'
                    : 'border-slate-700 bg-white dark:bg-slate-900 text-slate-300 dark:text-slate-400 hover:border-rose-500/50'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Unpaid</span>
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={saving}
            disabled={
              saving ||
              !reason.trim() ||
              (!editingHoliday && sortedSelectedDates.length === 0) ||
              (Boolean(editingHoliday) && !editDate)
            }
            icon={<Plus className="w-3.5 h-3.5" />}
            className="w-full"
          >
            {editingHoliday
              ? 'Update Holiday'
              : `Save Holiday${sortedSelectedDates.length > 1 ? ` (${sortedSelectedDates.length} dates)` : ''}`}
          </Button>
        </form>
      )}

      {/* Current Month's Holiday List */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="space-y-2">
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
            <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
          </div>
        ) : holidays.length === 0 ? (
          <div className="text-center py-8 px-4 border border-dashed border-slate-700 rounded-2xl">
            <p className="text-xs font-semibold text-slate-100 dark:text-slate-300">
              No holidays declared for {monthLabel} {year}.
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              {isMonthLocked
                ? 'This month is over and all salaries have been paid.'
                : 'Click "+ Add" above and select dates on the calendar to declare a holiday.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {holidays.map((h) => (
              <div
                key={h.id}
                className="p-3 rounded-xl border border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-mono font-bold text-slate-200 dark:text-slate-200">
                      {formatHolidayDisplayDate(h.holidayDate)}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        h.isPaid
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {h.isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-50 dark:text-white truncate mt-1">
                    {h.reason}
                  </p>
                </div>

                {!isMonthLocked && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingHoliday(h)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-500 hover:bg-slate-850 dark:hover:bg-slate-800 transition cursor-pointer"
                      title="Edit holiday"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHoliday(h)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                      title="Delete holiday"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
