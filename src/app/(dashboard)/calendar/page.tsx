'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmModal';
import { showDesktopNotification, playNotificationChime } from '@/lib/pushManager';
import { HolidayPanel, HolidayItem } from '@/components/calendar/HolidayPanel';
import {
  Calendar as CalendarIcon,
  CalendarDays,
  Clock,
  Plus,
  Phone,
  Users,
  CheckSquare,
  User,
  Trash2,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Bell,
  CheckCircle2,
  Circle,
  Tag,
  AlertCircle,
  Sparkles,
  Eye,
} from 'lucide-react';

interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  date: string;
  hasTime?: boolean;
  category: 'CALL' | 'MEETING' | 'TASK' | 'PERSONAL' | 'GENERAL';
  reminderMinutes: number;
  remindAt: string;
  isReminded: boolean;
  remindedAt?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
  color?: string | null;
  createdAt: string;
}

const CATEGORY_CONFIG = {
  CALL: {
    label: 'Call',
    icon: Phone,
    color: '#0284C7', // Sky
    badgeClass: 'calendar-pill-call',
    pillClass: 'calendar-pill-call',
  },
  MEETING: {
    label: 'Meeting',
    icon: Users,
    color: '#8B5CF6', // Purple
    badgeClass: 'calendar-pill-meeting',
    pillClass: 'calendar-pill-meeting',
  },
  TASK: {
    label: 'Task',
    icon: CheckSquare,
    color: '#10B981', // Emerald
    badgeClass: 'calendar-pill-task',
    pillClass: 'calendar-pill-task',
  },
  PERSONAL: {
    label: 'Personal',
    icon: User,
    color: '#F59E0B', // Amber
    badgeClass: 'calendar-pill-personal',
    pillClass: 'calendar-pill-personal',
  },
  GENERAL: {
    label: 'General',
    icon: Clock,
    color: '#64748B', // Slate
    badgeClass: 'calendar-pill-general',
    pillClass: 'calendar-pill-general',
  },
};

const REMINDER_OPTIONS = [
  { label: 'At event time (0m)', value: 0 },
  { label: '5 minutes before', value: 5 },
  { label: '10 minutes before (Default)', value: 10 },
  { label: '15 minutes before', value: 15 },
  { label: '30 minutes before', value: 30 },
  { label: '1 hour before', value: 60 },
];

// Helper to cleanly upsert an event without duplicates
const upsertEvent = (list: CalendarEvent[], item: CalendarEvent): CalendarEvent[] => {
  const index = list.findIndex((e) => e.id === item.id);
  if (index >= 0) {
    const next = [...list];
    next[index] = item;
    return next;
  }
  return [...list, item];
};

// Helper to deduplicate any array of events by id
const deduplicateEvents = (list: CalendarEvent[]): CalendarEvent[] => {
  const seen = new Set<string>();
  const unique: CalendarEvent[] = [];
  for (const item of list) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      unique.push(item);
    }
  }
  return unique;
};

export default function CalendarPage() {
  const { user, isAdmin: rawIsAdmin, hasPermission } = useAuth();
  const isAdmin = rawIsAdmin || hasPermission('manage_holidays');
  const { socket } = useSocket();
  const { success, error: toastError, info } = useToast();
  const confirmDialog = useConfirm();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // Holiday Management & Visibility State
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [holidaysLoading, setHolidaysLoading] = useState(true);
  const [isHolidayMonthLocked, setIsHolidayMonthLocked] = useState(false);
  const [rightPanelMode, setRightPanelMode] = useState<'REMINDERS' | 'HOLIDAY'>('REMINDERS');
  const [selectedHolidayDates, setSelectedHolidayDates] = useState<string[]>([]);
  const [savingHoliday, setSavingHoliday] = useState(false);

  // Filter
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [eventTime, setEventTime] = useState('09:00');
  const [category, setCategory] = useState<'CALL' | 'MEETING' | 'TASK' | 'PERSONAL' | 'GENERAL'>('GENERAL');
  const [reminderMinutes, setReminderMinutes] = useState<number>(10);
  const [saving, setSaving] = useState(false);
  const isSubmittingRef = React.useRef(false);

  // Month & Year calculations
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth(); // 0-11

  // Fetch all events for the current month
  const fetchMonthEvents = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.calendar.list({
        month: currentMonth + 1,
        year: currentYear,
      });
      setEvents(deduplicateEvents(res.events || []));
    } catch (err: any) {
      toastError(err.message || 'Failed to load calendar events');
    } finally {
      setLoading(false);
    }
  }, [currentMonth, currentYear, toastError]);

  useEffect(() => {
    fetchMonthEvents();
  }, [fetchMonthEvents]);

  // Fetch all holidays for the current month (all roles)
  const fetchMonthHolidays = useCallback(async () => {
    try {
      setHolidaysLoading(true);
      const res = await api.holidays.list({
        month: currentMonth + 1,
        year: currentYear,
      });
      setHolidays(res.holidays || []);
      setIsHolidayMonthLocked(Boolean(res.isMonthLocked));
    } catch (err: any) {
      toastError(err.message || 'Failed to load holidays');
    } finally {
      setHolidaysLoading(false);
    }
  }, [currentMonth, currentYear, toastError]);

  useEffect(() => {
    fetchMonthHolidays();
  }, [fetchMonthHolidays]);

  const toggleHolidayDateSelection = (dateKey: string) => {
    setSelectedHolidayDates((prev) =>
      prev.includes(dateKey) ? prev.filter((d) => d !== dateKey) : [...prev, dateKey]
    );
  };

  const handleSaveHolidays = async (payload: {
    editingId: string | null;
    dates: string[];
    reason: string;
    isPaid: boolean;
  }) => {
    try {
      setSavingHoliday(true);
      if (payload.editingId) {
        const res = await api.holidays.update(payload.editingId, {
          holidayDate: payload.dates[0],
          reason: payload.reason,
          isPaid: payload.isPaid,
        });
        success(
          res.recalculatedCount > 0
            ? `Holiday updated and ${res.recalculatedCount} salary record(s) recalculated.`
            : 'Holiday updated.'
        );
      } else {
        const res = await api.holidays.create({
          dates: payload.dates,
          reason: payload.reason,
          isPaid: payload.isPaid,
        });
        setSelectedHolidayDates([]);
        success(
          res.recalculatedCount > 0
            ? `Holiday saved and ${res.recalculatedCount} salary record(s) recalculated.`
            : 'Holiday saved.'
        );
      }
      await fetchMonthHolidays();
    } catch (err: any) {
      toastError(err.message || 'Failed to save holiday');
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (holiday: HolidayItem) => {
    const confirmed = await confirmDialog({
      title: 'Delete Holiday',
      description: `Delete holiday "${holiday.reason}" on ${holiday.holidayDate}?`,
      message: 'This holiday will be removed from the calendar and any affected salaries will be recalculated.',
      confirmText: 'Delete Holiday',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      const res = await api.holidays.delete(holiday.id);
      success(
        res.recalculatedCount > 0
          ? `Holiday deleted and ${res.recalculatedCount} salary record(s) recalculated.`
          : 'Holiday deleted.'
      );
      await fetchMonthHolidays();
    } catch (err: any) {
      toastError(err.message || 'Failed to delete holiday');
    }
  };

  // Real-time Socket.IO listeners
  useEffect(() => {
    if (!socket) return;

    const handleEventCreated = (newEvent: CalendarEvent) => {
      setEvents((prev) => deduplicateEvents(upsertEvent(prev, newEvent)));
    };

    const handleEventUpdated = (updatedEvent: CalendarEvent) => {
      setEvents((prev) => deduplicateEvents(upsertEvent(prev, updatedEvent)));
    };

    const handleEventDeleted = ({ id }: { id: string }) => {
      setEvents((prev) => prev.filter((e) => e.id !== id));
    };

    socket.on('calendar:event_created', handleEventCreated);
    socket.on('calendar:event_updated', handleEventUpdated);
    socket.on('calendar:event_deleted', handleEventDeleted);

    return () => {
      socket.off('calendar:event_created', handleEventCreated);
      socket.off('calendar:event_updated', handleEventUpdated);
      socket.off('calendar:event_deleted', handleEventDeleted);
    };
  }, [socket]);

  // Client-side timer for real-time notification precision while tab is open
  useEffect(() => {
    const checkInterval = setInterval(() => {
      const now = new Date();
      events.forEach((ev) => {
        if (ev.hasTime !== false && !ev.isReminded && !ev.isCompleted) {
          const remindTime = new Date(ev.remindAt);
          // If within 30 seconds of reminder time
          if (Math.abs(now.getTime() - remindTime.getTime()) < 35000 && now.getTime() >= remindTime.getTime()) {
            ev.isReminded = true;
            const timeStr = new Date(ev.date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });
            info(`⏰ Reminder: ${ev.title} (Starts ${timeStr})`);
            playNotificationChime();
            showDesktopNotification(`⏰ Reminder: ${ev.title}`, {
              body: `Starting at ${timeStr}${ev.description ? ' - ' + ev.description : ''}`,
              url: '/calendar',
              tag: `reminder-${ev.id}`,
            }).catch(() => {});
          }
        }
      });
    }, 15000);

    return () => clearInterval(checkInterval);
  }, [events, info]);

  // Format local date YYYY-MM-DD
  const getLocalDateKey = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayKey = getLocalDateKey(new Date());
  const selectedDateKey = getLocalDateKey(selectedDate);
  const isSelectedDatePast = selectedDateKey < todayKey;

  // Calendar matrix generator
  const calendarGrid = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sun
    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const days = [];

    // Prev month padding
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dateObj = new Date(currentYear, currentMonth - 1, d);
      days.push({
        date: dateObj,
        dayNum: d,
        isCurrentMonth: false,
        dateKey: getLocalDateKey(dateObj),
      });
    }

    // Current month days
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateObj = new Date(currentYear, currentMonth, d);
      days.push({
        date: dateObj,
        dayNum: d,
        isCurrentMonth: true,
        dateKey: getLocalDateKey(dateObj),
      });
    }

    // Next month padding (to reach 35 or 42 grid cells)
    const remaining = 35 - days.length >= 0 ? 35 - days.length : 42 - days.length;
    for (let d = 1; d <= remaining; d++) {
      const dateObj = new Date(currentYear, currentMonth + 1, d);
      days.push({
        date: dateObj,
        dayNum: d,
        isCurrentMonth: false,
        dateKey: getLocalDateKey(dateObj),
      });
    }

    return days;
  }, [currentYear, currentMonth]);

  // Group holidays by YYYY-MM-DD
  const holidaysByDate = useMemo(() => {
    const map: Record<string, HolidayItem> = {};
    for (const h of holidays) {
      map[h.holidayDate] = h;
    }
    return map;
  }, [holidays]);

  const selectedDayHoliday = holidaysByDate[selectedDateKey] || null;

  // Group events by local dateKey (YYYY-MM-DD)
  const eventsByDate = useMemo(() => {
    const map: { [key: string]: CalendarEvent[] } = {};
    const seen = new Set<string>();
    events.forEach((ev) => {
      if (seen.has(ev.id)) return;
      seen.add(ev.id);
      const key = getLocalDateKey(new Date(ev.date));
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [events]);

  // Selected Day's events
  const selectedDayEvents = useMemo(() => {
    const list = eventsByDate[selectedDateKey] || [];
    return list
      .filter((ev) => (categoryFilter === 'ALL' ? true : ev.category === categoryFilter))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [eventsByDate, selectedDateKey, categoryFilter]);

  // Upcoming reminders across the entire month
  const upcomingReminders = useMemo(() => {
    const now = new Date();
    const seen = new Set<string>();
    return events
      .filter((ev) => {
        if (seen.has(ev.id)) return false;
        seen.add(ev.id);
        return new Date(ev.date) >= now && !ev.isCompleted;
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 5);
  }, [events]);

  // Handlers for month navigation
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentYear, currentMonth + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentDate(now);
    setSelectedDate(now);
  };

  // Open modal to create new reminder (fallback to today if preset or selected date is in the past)
  const handleOpenCreateModal = (presetDate?: Date) => {
    let target = presetDate || selectedDate;
    const targetKey = getLocalDateKey(target);
    if (targetKey < todayKey) {
      target = new Date();
    }
    setEditingEvent(null);
    setTitle('');
    setDescription('');
    setEventDate(getLocalDateKey(target));
    setEventTime('');
    setCategory('GENERAL');
    setReminderMinutes(10);
    setIsModalOpen(true);
  };

  // Open modal to edit existing reminder
  const handleOpenEditModal = (ev: CalendarEvent) => {
    if (ev.isCompleted) {
      info('Completed reminders cannot be edited.');
      return;
    }
    const d = new Date(ev.date);
    if (getLocalDateKey(d) < todayKey) {
      info('Previous date tasks are view-only and cannot be edited.');
      return;
    }
    setEditingEvent(ev);
    setTitle(ev.title);
    setDescription(ev.description || '');
    setEventDate(getLocalDateKey(d));
    setEventTime(ev.hasTime === false ? '' : d.toTimeString().slice(0, 5));
    setCategory(ev.category);
    setReminderMinutes(ev.reminderMinutes);
    setIsModalOpen(true);
  };

  // Save (Create or Update)
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || isSubmittingRef.current) return;
    if (!title.trim()) {
      toastError('Please enter a reminder title.');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setSaving(true);
      const hasTime = Boolean(eventTime && eventTime.trim());
      const combinedDateTime = hasTime
        ? new Date(`${eventDate}T${eventTime}:00`)
        : new Date(`${eventDate}T00:00:00`);

      if (hasTime) {
        if (combinedDateTime.getTime() < Date.now() - 60000) {
          toastError('Cannot schedule a reminder in the past. Please choose a future time.');
          setSaving(false);
          isSubmittingRef.current = false;
          return;
        }
      } else if (eventDate < todayKey) {
        toastError('Cannot schedule a reminder for a past date.');
        setSaving(false);
        isSubmittingRef.current = false;
        return;
      }

      if (editingEvent) {
        const res = await api.calendar.update(editingEvent.id, {
          title: title.trim(),
          description: description.trim() || undefined,
          date: combinedDateTime.toISOString(),
          hasTime,
          category,
          reminderMinutes: hasTime ? reminderMinutes : 0,
          color: CATEGORY_CONFIG[category]?.color,
        });
        setEvents((prev) => deduplicateEvents(upsertEvent(prev, res.event)));
        success('Reminder updated successfully.');
      } else {
        const res = await api.calendar.create({
          title: title.trim(),
          description: description.trim() || undefined,
          date: combinedDateTime.toISOString(),
          hasTime,
          category,
          reminderMinutes: hasTime ? reminderMinutes : 0,
          color: CATEGORY_CONFIG[category]?.color,
        });
        setEvents((prev) => deduplicateEvents(upsertEvent(prev, res.event)));
        success(
          hasTime
            ? 'Personal reminder scheduled.'
            : 'All-day reminder scheduled. You will be notified on your first login that day.'
        );
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hros_calendar_updated'));
      }

      setIsModalOpen(false);
    } catch (err: any) {
      toastError(err.message || 'Failed to save reminder');
    } finally {
      isSubmittingRef.current = false;
      setSaving(false);
    }
  };

  // Toggle completion
  const handleToggleComplete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ev = events.find((item) => item.id === id);
    if (ev && getLocalDateKey(new Date(ev.date)) < todayKey) {
      info('Previous date tasks are view-only.');
      return;
    }
    try {
      const res = await api.calendar.toggleComplete(id);
      setEvents((prev) => prev.map((ev) => (ev.id === id ? res.event : ev)));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hros_calendar_updated'));
      }
      if (res.event.isCompleted) {
        success('Reminder marked as completed.');
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to update reminder status');
    }
  };

  // Delete event
  const handleDeleteEvent = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const ev = events.find((item) => item.id === id);
    if (ev && getLocalDateKey(new Date(ev.date)) < todayKey) {
      toastError('Previous date tasks are view-only and cannot be deleted.');
      return;
    }
    const confirmed = await confirmDialog({
      title: 'Delete Reminder',
      description: 'Are you sure you want to delete this reminder?',
      message: 'This reminder will be permanently removed from your calendar.',
      confirmText: 'Delete Reminder',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.calendar.delete(id);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hros_calendar_updated'));
      }
      success('Reminder deleted.');
    } catch (err: any) {
      toastError(err.message || 'Failed to delete reminder');
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  return (
    <div className="w-full space-y-6">
      {/* Top Banner & Header matching Dashboard UI */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-4 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-300 text-xs font-semibold uppercase tracking-wider mb-2">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Personal Calendar</span>
              <span className="w-1 h-1 rounded-full bg-brand-400"></span>
              <span>Self-Reminders & Alerts</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Self-Schedule & Smart Alerts
            </h2>
            <p className="text-sm text-[#EAF4FC] dark:text-[#BFDBFE] mt-1 max-w-2xl font-medium leading-relaxed">
              Create personal reminders for calls, meetings, and daily tasks with automatic advance notifications delivered to your screen and desktop.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  setRightPanelMode((prev) => (prev === 'HOLIDAY' ? 'REMINDERS' : 'HOLIDAY'))
                }
                icon={<CalendarDays className="w-4 h-4 text-white" />}
                className={`shadow-sm ${
                  rightPanelMode === 'HOLIDAY' ? 'ring-2 ring-brand-400 ring-offset-2 ring-offset-slate-900' : ''
                }`}
              >
                Holiday
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleOpenCreateModal()}
              icon={<Plus className="w-4 h-4 text-white" />}
              className="shadow-sm"
            >
              Schedule Reminder
            </Button>
          </div>
        </div>
      </div>

      {/* Main Calendar Body: 2 Columns on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch">
        {/* Left Column: Interactive Month Grid (7 cols) */}
        <div className="lg:col-span-7 flex flex-col">
          <Card className="p-2.5 sm:p-6 space-y-3 sm:space-y-5 h-full flex flex-col">
            {/* Calendar Month Header Controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl font-black text-slate-50 dark:text-white tracking-tight">
                  {monthNames[currentMonth]} {currentYear}
                </h2>
                <button
                  type="button"
                  onClick={handleJumpToToday}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-brand-600 dark:hover:text-white transition cursor-pointer"
                >
                  Today
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer shadow-xs"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer shadow-xs"
                  title="Next Month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Days of Week Header */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div><span className="sm:hidden">Su</span><span className="hidden sm:inline">Sun</span></div>
              <div><span className="sm:hidden">Mo</span><span className="hidden sm:inline">Mon</span></div>
              <div><span className="sm:hidden">Tu</span><span className="hidden sm:inline">Tue</span></div>
              <div><span className="sm:hidden">We</span><span className="hidden sm:inline">Wed</span></div>
              <div><span className="sm:hidden">Th</span><span className="hidden sm:inline">Thu</span></div>
              <div><span className="sm:hidden">Fr</span><span className="hidden sm:inline">Fri</span></div>
              <div><span className="sm:hidden">Sa</span><span className="hidden sm:inline">Sat</span></div>
            </div>

            {/* Calendar Days Matrix */}
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {calendarGrid.map((item, idx) => {
                const isSelected = item.dateKey === selectedDateKey;
                const isHolidaySelected =
                  isAdmin && rightPanelMode === 'HOLIDAY' && selectedHolidayDates.includes(item.dateKey);
                const dayHoliday = holidaysByDate[item.dateKey];
                const isToday = item.dateKey === todayKey;
                const isPast = item.dateKey < todayKey;
                const dayEvents = eventsByDate[item.dateKey] || [];
                const hasEvents = dayEvents.length > 0;

                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (isAdmin && rightPanelMode === 'HOLIDAY') {
                        toggleHolidayDateSelection(item.dateKey);
                      }
                      setSelectedDate(item.date);
                    }}
                    onDoubleClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (isAdmin && rightPanelMode === 'HOLIDAY') {
                        return;
                      }
                      setSelectedDate(item.date);
                      if (item.date.getMonth() !== currentMonth) {
                        setCurrentDate(new Date(item.date.getFullYear(), item.date.getMonth(), 1));
                      }
                      if (isPast) {
                        info('Previous date tasks are view-only.');
                        return;
                      }
                      handleOpenCreateModal(item.date);
                    }}
                    title={
                      isAdmin && rightPanelMode === 'HOLIDAY'
                        ? `Click to ${isHolidaySelected ? 'unselect' : 'select'} ${item.dateKey} for holiday`
                        : dayHoliday
                        ? `${dayHoliday.isPaid ? 'Paid Holiday' : 'Unpaid Holiday'}: ${dayHoliday.reason}`
                        : isPast
                        ? 'Past date (view only)'
                        : isToday
                        ? 'Today • Double-click to schedule reminder'
                        : 'Double-click to schedule reminder'
                    }
                    className={`h-11 sm:h-auto sm:min-h-[82px] p-0.5 sm:p-2 rounded-xl sm:rounded-2xl border transition-all flex flex-col items-center justify-center sm:items-stretch sm:justify-between relative group cursor-pointer select-none ${
                      isHolidaySelected
                        ? 'border-2 border-amber-500 bg-amber-500/15 dark:bg-amber-500/20 shadow-md ring-2 ring-amber-500/40'
                        : isSelected
                        ? 'border-2 border-brand-600 dark:border-brand-400 bg-brand-500/10 dark:bg-brand-500/20 shadow-md ring-2 ring-brand-500/40'
                        : dayHoliday
                        ? dayHoliday.isPaid
                          ? 'border-emerald-500/50 bg-emerald-500/5 dark:bg-emerald-500/10 hover:border-emerald-500'
                          : 'border-rose-500/50 bg-rose-500/5 dark:bg-rose-500/10 hover:border-rose-500'
                        : isToday
                        ? 'border-2 border-brand-500/70 bg-white dark:bg-slate-850 shadow-xs'
                        : isPast
                        ? 'border-slate-200/70 dark:border-slate-850 bg-slate-100/50 dark:bg-slate-900/40 hover:border-slate-400 dark:hover:border-slate-700'
                        : item.isCurrentMonth
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-500/50 hover:shadow-xs'
                        : 'border-slate-100 dark:border-slate-900/50 bg-slate-850/30 dark:bg-slate-950/30 opacity-40'
                    }`}
                  >
                    <div className="flex items-center justify-center sm:justify-between w-full">
                      <span
                        className={`calendar-day-badge text-xs sm:text-sm font-bold rounded-lg w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center transition-all ${
                          isSelected
                            ? 'calendar-day-selected bg-brand-600/20 border-2 border-brand-600 text-slate-50 dark:bg-blue-600 dark:border-blue-400 dark:text-white font-black shadow-sm'
                            : isToday
                            ? 'border-2 border-brand-600 dark:border-brand-400 bg-brand-500/15 text-brand-700 dark:text-brand-300 font-black'
                            : isPast
                            ? 'text-slate-500 dark:text-slate-400 font-medium'
                            : item.isCurrentMonth
                            ? 'text-slate-50 dark:text-slate-200 font-bold'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {item.dayNum}
                      </span>

                      {hasEvents && (
                        <span className="hidden sm:inline text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    {/* Desktop Event & Holiday Preview Pills */}
                    <div className="hidden sm:block space-y-1 mt-1 overflow-hidden">
                      {dayHoliday && (
                        <div
                          title={`${dayHoliday.isPaid ? 'Paid Holiday' : 'Unpaid Holiday'}: ${dayHoliday.reason}`}
                          className={`calendar-event-pill text-[10px] font-bold flex items-center gap-1 px-1.5 py-0.5 rounded-md truncate ${
                            dayHoliday.isPaid
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                          }`}
                        >
                          <CalendarDays className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{dayHoliday.reason}</span>
                        </div>
                      )}
                      {dayEvents.slice(0, dayHoliday ? 1 : 2).map((ev) => {
                        const catKey = ((ev.category || 'GENERAL').toUpperCase()) as keyof typeof CATEGORY_CONFIG;
                        const cfg = CATEGORY_CONFIG[catKey] || CATEGORY_CONFIG.GENERAL;
                        const Icon = cfg.icon || Clock;
                        const pillClass = cfg.pillClass || 'calendar-pill-general';

                        return (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditModal(ev);
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditModal(ev);
                            }}
                            title={ev.isCompleted ? `Completed: ${ev.title} (cannot be edited)` : `Click to view/edit: ${ev.title}`}
                            className={`calendar-event-pill ${pillClass} cursor-pointer hover:opacity-80 transition ${
                              ev.isCompleted ? 'opacity-50 line-through' : ''
                            }`}
                          >
                            <Icon className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{ev.title}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Mobile Event & Holiday Dots (Clean, Compact, Native) */}
                    {(hasEvents || dayHoliday) && (
                      <div className="flex sm:hidden items-center justify-center gap-1 mt-0.5">
                        {dayHoliday && (
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              dayHoliday.isPaid ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                        )}
                        {dayEvents.slice(0, 3).map((ev, i) => (
                          <span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: ev.color || '#3B82F6' }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right Column: Selected Day Schedule & Timeline / Holiday Panel (5 cols) */}
        <div className="lg:col-span-5 flex flex-col">
          <Card className="p-2.5 sm:p-6 space-y-3 sm:space-y-5 h-full flex flex-col">
            {/* Admin Panel Mode Toggle: Reminders vs Holiday */}
            {isAdmin && (
              <div className="view-toggle-container flex items-center rounded-xl p-1 gap-1 border">
                <button
                  type="button"
                  onClick={() => setRightPanelMode('REMINDERS')}
                  className={`view-toggle-btn flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer ${
                    rightPanelMode === 'REMINDERS'
                      ? 'view-toggle-active'
                      : 'view-toggle-inactive'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>Reminders</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRightPanelMode('HOLIDAY')}
                  className={`view-toggle-btn flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer ${
                    rightPanelMode === 'HOLIDAY'
                      ? 'view-toggle-active'
                      : 'view-toggle-inactive'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                  <span>Holiday</span>
                </button>
              </div>
            )}

            {isAdmin && rightPanelMode === 'HOLIDAY' ? (
              <HolidayPanel
                monthLabel={monthNames[currentMonth]}
                year={currentYear}
                holidays={holidays}
                selectedDates={selectedHolidayDates}
                isMonthLocked={isHolidayMonthLocked}
                onRemoveSelectedDate={(d) =>
                  setSelectedHolidayDates((prev) => prev.filter((item) => item !== d))
                }
                onClearSelectedDates={() => setSelectedHolidayDates([])}
                onSaveHolidays={handleSaveHolidays}
                onDeleteHoliday={handleDeleteHoliday}
                saving={savingHoliday}
                loading={holidaysLoading}
              />
            ) : (
              <>
            {/* Selected Date Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base sm:text-lg font-black text-slate-50 dark:text-white">
                    {selectedDate.toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedDayEvents.length} reminder{selectedDayEvents.length === 1 ? '' : 's'} scheduled
                </p>
              </div>

              {!isSelectedDatePast && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleOpenCreateModal(selectedDate)}
                  icon={<Plus className="w-3.5 h-3.5" />}
                  className="text-xs font-bold"
                >
                  Add
                </Button>
              )}
            </div>

            {/* Read-only Holiday Banner for Selected Date (Visible to All Roles) */}
            {selectedDayHoliday && (
              <div
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                  selectedDayHoliday.isPaid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <CalendarDays className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{selectedDayHoliday.reason}</p>
                    <p className="text-[11px] opacity-85">
                      {selectedDayHoliday.isPaid ? 'Paid Holiday' : 'Unpaid Holiday'}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold shrink-0 ${
                    selectedDayHoliday.isPaid
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
                      : 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                  }`}
                >
                  {selectedDayHoliday.isPaid ? 'Paid' : 'Unpaid'}
                </span>
              </div>
            )}

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'CALL', 'MEETING', 'TASK', 'PERSONAL'].map((cat) => {
                const isActive = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'notif-tab-active shadow-xs'
                        : 'notif-tab-inactive'
                    }`}
                  >
                    {cat === 'ALL' ? 'All' : CATEGORY_CONFIG[cat as keyof typeof CATEGORY_CONFIG]?.label || cat}
                  </button>
                );
              })}
            </div>

            {/* Day Reminders List */}
            <div className="space-y-3 min-h-[300px]">
              {loading ? (
                <div className="space-y-3">
                  <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
                  <div className="h-16 rounded-xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
                </div>
              ) : selectedDayEvents.length === 0 ? (
                <div className="text-center py-12 px-4 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl">
                  <div className="w-12 h-12 rounded-2xl bg-slate-850 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-400">
                    <CalendarIcon className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-50 dark:text-slate-200">
                    {isSelectedDatePast ? 'No reminders on this date' : 'No reminders for this day'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                    {isSelectedDatePast
                      ? 'Previous date tasks are view-only.'
                      : 'Stay organized by scheduling self-reminders for your calls, meetings, or deadlines.'}
                  </p>
                  {!isSelectedDatePast && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenCreateModal(selectedDate)}
                      icon={<Plus className="w-3.5 h-3.5" />}
                      className="mt-4 text-xs font-bold"
                    >
                      Create Reminder
                    </Button>
                  )}
                </div>
              ) : (
                selectedDayEvents.map((ev) => {
                  const cfg = CATEGORY_CONFIG[ev.category] || CATEGORY_CONFIG.GENERAL;
                  const Icon = cfg.icon;
                  const timeFormatted =
                    ev.hasTime === false
                      ? 'All day'
                      : new Date(ev.date).toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour: '2-digit',
                          minute: '2-digit',
                        });
                  const isEventPast = getLocalDateKey(new Date(ev.date)) < todayKey || isSelectedDatePast;

                  return (
                    <div
                      key={ev.id}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        ev.isCompleted
                          ? 'bg-slate-850 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/60 opacity-60'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-xs hover:border-brand-500/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {/* Toggle Completed Checkbox */}
                          {isEventPast ? (
                            <div
                              className="mt-0.5 text-slate-400 cursor-default"
                              title={ev.isCompleted ? 'Completed (Past)' : 'Pending (Past)'}
                            >
                              {ev.isCompleted ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                              ) : (
                                <Circle className="w-5 h-5 opacity-50" />
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => handleToggleComplete(ev.id, e)}
                              className="mt-0.5 text-slate-400 hover:text-emerald-500 transition cursor-pointer"
                              title={ev.isCompleted ? 'Mark incomplete' : 'Mark completed'}
                            >
                              {ev.isCompleted ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                              ) : (
                                <Circle className="w-5 h-5" />
                              )}
                            </button>
                          )}

                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${cfg.badgeClass}`}
                              >
                                <Icon className="w-3 h-3" />
                                {cfg.label}
                              </span>

                              {isEventPast && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 bg-[#E2E8F0] dark:bg-slate-800 text-[#1E293B] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-700">
                                  <Eye className="w-2.5 h-2.5 text-[#475569] dark:text-slate-400" />
                                  Past
                                </span>
                              )}

                              <span className="text-xs font-extrabold text-brand-600 dark:text-brand-300 font-mono">
                                {timeFormatted}
                              </span>

                              {ev.reminderMinutes > 0 && (
                                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium inline-flex items-center gap-1">
                                  <Bell className="w-3 h-3 text-amber-500" />
                                  {ev.reminderMinutes}m before
                                </span>
                              )}
                            </div>

                            <h4
                              className={`text-sm font-bold mt-1 text-slate-50 dark:text-white ${
                                ev.isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : ''
                              }`}
                            >
                              {ev.title}
                            </h4>

                            {ev.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                {ev.description}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Action buttons */}
                        {!isEventPast && (
                          <div className="flex items-center gap-1 shrink-0">
                            {!ev.isCompleted && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(ev)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-brand-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                title="Edit reminder"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => handleDeleteEvent(ev.id, e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-800 transition cursor-pointer"
                              title="Delete reminder"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Upcoming Next Reminders Preview */}
            {upcomingReminders.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-brand-400" />
                  <span>Upcoming Across Month</span>
                </h4>
                <div className="space-y-2">
                  {upcomingReminders.slice(0, 3).map((up) => {
                    const upDateStr = new Date(up.date).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                      month: 'short',
                      day: 'numeric',
                    });
                    const upTimeStr =
                      up.hasTime === false
                        ? 'All day'
                        : new Date(up.date).toLocaleTimeString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            hour: '2-digit',
                            minute: '2-digit',
                          });

                    return (
                      <div
                        key={up.id}
                        onClick={() => setSelectedDate(new Date(up.date))}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-850 dark:bg-slate-850 hover:border-brand-500 border border-slate-200 dark:border-slate-800 text-xs transition cursor-pointer"
                      >
                        <span className="font-semibold text-slate-50 dark:text-slate-100 truncate pr-2">
                          {up.title}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-brand-600 dark:text-brand-400 shrink-0">
                          {upDateStr} • {upTimeStr}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Schedule / Edit Reminder Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !saving && setIsModalOpen(false)}
        title={editingEvent ? 'Edit Self-Reminder' : 'Create Self-Reminder'}
        description="Schedule a private reminder for yourself with automated on-screen and desktop alerts."
        maxWidth="lg"
        className="sm:pb-8"
        overflowVisible
      >
        <form onSubmit={handleSaveEvent} className="space-y-3.5">
          {/* Title */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Reminder Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 9:00 AM Call ABC, Client catch-up..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {/* Date & Time Grid (Placed near top so pickers open comfortably inside the modal card) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <DatePicker
              label="Date *"
              required
              min={todayKey}
              value={eventDate}
              onChange={setEventDate}
            />

            <TimePicker
              label="Time (Optional)"
              value={eventTime}
              onChange={setEventTime}
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
              Category
            </label>

            {/* Mobile View: Category Dropdown */}
            <div className="sm:hidden">
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'CALL' | 'MEETING' | 'TASK' | 'PERSONAL' | 'GENERAL')}
                options={(['CALL', 'MEETING', 'TASK', 'PERSONAL', 'GENERAL'] as const).map((cat) => {
                  const Icon = CATEGORY_CONFIG[cat].icon;
                  return {
                    label: CATEGORY_CONFIG[cat].label,
                    value: cat,
                    icon: <Icon className="w-3.5 h-3.5" />,
                  };
                })}
              />
            </div>

            {/* Desktop/Tablet View: Category Pills */}
            <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-5 gap-2">
              {(['CALL', 'MEETING', 'TASK', 'PERSONAL', 'GENERAL'] as const).map((cat) => {
                const Icon = CATEGORY_CONFIG[cat].icon;
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      active
                        ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300 ring-1 ring-brand-500'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{CATEGORY_CONFIG[cat].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reminder Advance Notice */}
          <div>
            {eventTime ? (
              <Select
                label="Alert Me Before"
                value={String(reminderMinutes)}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                options={REMINDER_OPTIONS.map((opt) => ({
                  label: opt.label,
                  value: String(opt.value),
                }))}
                helperText="An on-screen sound alert and desktop push notification will be triggered at this time."
              />
            ) : (
              <div className="p-3 rounded-xl bg-[#F0F8FF] dark:bg-slate-800/70 border border-[#C1E8FF] dark:border-slate-700 text-xs text-[#1E4D7B] dark:text-slate-300">
                No time selected: you will automatically receive a notification for this reminder on your first login of that day.
              </div>
            )}
          </div>

          {/* Optional Description / Notes */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#052659] dark:text-slate-300 mb-1.5">
              Notes or Details (Optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Discuss Q4 review, phone number +123456..."
              className="w-full bg-white/80 dark:bg-[#021024]/60 backdrop-blur-md border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/15 rounded-xl px-3.5 py-2 text-xs text-[#021024] dark:text-white placeholder-[#5483B3] dark:placeholder-[#7DA0CA]/60 focus:outline-none focus:border-[#2563EB] dark:focus:border-[#C1E8FF]/50 focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          {/* Submit Actions */}
          <div className="flex flex-wrap justify-end gap-2.5 pt-3 pb-1 border-t border-[#C1E8FF]/40 dark:border-white/10">
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={saving}>
              {editingEvent ? 'Save Changes' : 'Schedule Reminder'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

