'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { formatDate, cn } from '@/lib/utils';
import { Megaphone, Plus, AlertCircle, Clock, CheckCircle2, Trash2, Calendar as CalendarIcon, ChevronDown } from 'lucide-react';

function formatDisplayTime(time24?: string): string {
  if (!time24) return '';
  const parts = time24.split(':');
  if (parts.length < 2) return time24;
  const h24 = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h24) || isNaN(m)) return time24;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12 < 10 ? '0' + h12 : h12}:${m < 10 ? '0' + m : m} ${period}`;
}

export default function AnnouncementsPage() {
  const { user, isAdmin: rawIsAdmin, isSuperAdmin, hasPermission } = useAuth();
  const isAdmin = rawIsAdmin || hasPermission('post_announcements');
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setOpenIds((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const ann of announcements) {
        if (!(ann.id in next)) {
          next[ann.id] = ann.priority === 'URGENT';
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [announcements]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Delete Announcement state
  const [announcementToDelete, setAnnouncementToDelete] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create Announcement Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [publishMode, setPublishMode] = useState<'NOW' | 'SCHEDULE'>('NOW');
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [scheduleTime, setScheduleTime] = useState('09:00');
  const [submitting, setSubmitting] = useState(false);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const fetchAnnouncements = async () => {
    try {
      setLoading(true);
      const res = await api.announcements.list();
      setAnnouncements(res.announcements);
    } catch (err: any) {
      toastError(err.message || 'Failed to load announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  // Real-time reactive updates via Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleNewAnnouncement = () => {
      fetchAnnouncements();
    };

    const handleDeletedAnnouncement = (data: { id: string }) => {
      setAnnouncements((prev) => prev.filter((a) => a.id !== data.id));
    };

    socket.on('new_announcement', handleNewAnnouncement);
    socket.on('announcement_deleted', handleDeletedAnnouncement);

    return () => {
      socket.off('new_announcement', handleNewAnnouncement);
      socket.off('announcement_deleted', handleDeletedAnnouncement);
    };
  }, [socket]);

  const handleDeleteAnnouncement = async () => {
    if (!announcementToDelete) return;
    try {
      setDeleting(true);
      await api.announcements.delete(announcementToDelete.id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== announcementToDelete.id));
      success('Announcement deleted successfully!');
      setAnnouncementToDelete(null);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete announcement');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    let finalScheduledFor: string | null = null;
    if (publishMode === 'SCHEDULE') {
      const timeStr = scheduleTime || '09:00';
      const [hours, minutes] = timeStr.split(':').map(Number);
      const [year, month, day] = scheduleDate.split('-').map(Number);
      const schedDate = new Date(year, month - 1, day, hours, minutes, 0);

      if (schedDate.getTime() <= Date.now()) {
        toastError('Scheduled publication date and time must be in the future.');
        return;
      }
      finalScheduledFor = schedDate.toISOString();
    }

    try {
      setSubmitting(true);
      await api.announcements.create({
        title,
        content,
        priority,
        scheduledFor: finalScheduledFor,
      });

      success(
        finalScheduledFor
          ? 'Announcement scheduled successfully!'
          : 'Announcement published successfully!'
      );
      setIsModalOpen(false);
      setTitle('');
      setContent('');
      setPriority('NORMAL');
      setPublishMode('NOW');
      const d = new Date();
      setScheduleDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      );
      setScheduleTime('09:00');
      fetchAnnouncements();
    } catch (err: any) {
      toastError(err.message || 'Failed to publish announcement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await api.announcements.markRead(id);
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === id ? { ...a, isReadByMe: true } : a))
      );
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Megaphone className="w-6 h-6 text-brand-400" />
            Company Announcements
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Workspace updates, company broadcasts, and leadership notices
          </p>
        </div>

        {isAdmin && (
          <Button
            variant="primary"
            onClick={() => setIsModalOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            Create Announcement
          </Button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-[180px] bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : announcements.length === 0 ? (
        <Card className="text-center py-16">
          <Megaphone className="w-12 h-12 text-slate-700 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No announcements yet</h3>
          <p className="text-xs text-slate-400 mt-1">
            Broadcast messages from management will appear here.
          </p>
        </Card>
      ) : (
        <div className="md:max-h-[650px] md:overflow-y-auto md:pr-1">
          <div className="flex flex-col gap-3">
            {announcements.map((ann) => {
              const isOpen = Boolean(openIds[ann.id]);
              return (
                <Card
                  key={ann.id}
                  className={`!p-0 overflow-hidden border border-slate-800/80 bg-slate-950/35 shadow-sm transition-colors hover:border-slate-700/90 flex flex-col ${
                    ann.priority === 'URGENT'
                      ? 'border-l-4 border-l-amber-400 bg-amber-950/10'
                      : 'border-l-4 border-l-slate-700'
                  }`}
                >
                  <div className="p-4 sm:p-5 flex flex-col">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleItem(ann.id)}
                        ref={(el) => {
                          if (!el) return;
                          el.style.setProperty('background-color', 'transparent', 'important');
                          el.style.setProperty('border-color', 'transparent', 'important');
                          el.style.setProperty('box-shadow', 'none', 'important');
                        }}
                        className="flex-1 min-w-0 w-full text-left p-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-lg"
                      >
                        <div className="min-w-0 space-y-1.5">
                          {(ann.priority === 'URGENT' || (ann.status === 'DRAFT' && ann.scheduledFor)) && (
                            <div className="flex flex-wrap items-center gap-2">
                              {ann.priority === 'URGENT' && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 dark:text-amber-300">
                                  <AlertCircle className="w-3.5 h-3.5" /> Urgent
                                </span>
                              )}
                              {ann.status === 'DRAFT' && ann.scheduledFor && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-md bg-sky-100 dark:bg-sky-500/10 border border-sky-300 dark:border-sky-500/20 text-sky-800 dark:text-sky-300">
                                  <Clock className="w-3.5 h-3.5" /> Scheduled
                                </span>
                              )}
                            </div>
                          )}
                          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white break-words" title={ann.title}>
                            {ann.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-400 break-words">
                            {ann.status === 'DRAFT' && ann.scheduledFor
                              ? `Scheduled by ${ann.author?.fullName} for ${formatDate(ann.scheduledFor)}`
                              : `Published by ${ann.author?.fullName} on ${formatDate(ann.publishedAt || ann.createdAt)}`}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center justify-end gap-2 w-full sm:w-auto shrink-0 pt-1 sm:pt-0 border-t border-slate-800/40 sm:border-t-0">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => toggleItem(ann.id)}
                          className="flex-1 sm:flex-initial justify-center shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#7DA0CA]/40 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 text-[#052659] dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition cursor-pointer"
                        >
                          <span>{isOpen ? 'Collapse' : 'Expand'}</span>
                          <ChevronDown
                            className={cn(
                              'w-3.5 h-3.5 transition-transform duration-200',
                              isOpen ? 'rotate-180' : 'rotate-0'
                            )}
                          />
                        </button>

                        {(isAdmin || isSuperAdmin || user?.id === ann.authorId) && (
                          <button
                            type="button"
                            onClick={() => setAnnouncementToDelete(ann)}
                            className="flex-1 sm:flex-initial justify-center shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/25 bg-white/80 dark:bg-slate-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition cursor-pointer"
                            title="Delete announcement"
                            aria-label="Delete announcement"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div
                      className={cn(
                        'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                        isOpen ? 'grid-rows-[1fr] opacity-100 mt-4' : 'grid-rows-[0fr] opacity-0 mt-0'
                      )}
                    >
                      <div className="overflow-hidden flex flex-col gap-4">
                        <div className="rounded-xl bg-slate-900/45 border border-slate-800/70 p-3.5 flex items-start">
                          <p className="text-sm sm:text-base text-slate-200 leading-relaxed whitespace-pre-wrap break-words w-full">
                            {ann.content}
                          </p>
                        </div>

                        <div className="border-t border-slate-800/70 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-400">
                          {isAdmin ? (
                            <>
                              <span>Read by {ann.readCount || 0} team members</span>
                              <span>Status: {ann.status}</span>
                            </>
                          ) : !ann.isReadByMe ? (
                            <button
                              onClick={() => handleMarkRead(ann.id)}
                              className="text-xs sm:text-sm font-medium text-sky-700 dark:text-sky-300 hover:text-sky-800 dark:hover:text-sky-200 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700/80 bg-slate-900/60 hover:bg-slate-800/80 transition cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Mark as Read
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                              <CheckCircle2 className="w-4 h-4" /> Read
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Broadcast Announcement"
        description="Share official news, updates, or schedule upcoming announcements"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateAnnouncement} className="space-y-4">
          <Input
            label="Announcement Title *"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Workspace Operations Policy & Security Update"
          />

          <Textarea
            label="Message Content *"
            required
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your announcement..."
          />

          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as any)}
            options={[
              { label: 'Normal Announcement', value: 'NORMAL' },
              { label: 'Urgent / Critical', value: 'URGENT' },
            ]}
          />

          {/* Publishing Schedule Selector */}
          <div className="space-y-2.5 pt-1">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Publishing Schedule
            </label>
            <div className="view-toggle-container inline-flex items-center rounded-xl p-1 gap-1 border">
              <button
                type="button"
                onClick={() => setPublishMode('NOW')}
                className={cn(
                  'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                  publishMode === 'NOW'
                    ? 'view-toggle-active'
                    : 'view-toggle-inactive'
                )}
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span>Publish Immediately</span>
              </button>

              <button
                type="button"
                onClick={() => setPublishMode('SCHEDULE')}
                className={cn(
                  'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                  publishMode === 'SCHEDULE'
                    ? 'view-toggle-active'
                    : 'view-toggle-inactive'
                )}
              >
                <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                <span>Schedule for Later</span>
              </button>
            </div>

            {/* Exactly the Date & Time Grid matching Calendar Reminder Task */}
            {publishMode === 'SCHEDULE' && (
              <div className="space-y-2 pt-1 pb-4 animate-in fade-in duration-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DatePicker
                    label="Date *"
                    required
                    min={todayKey}
                    value={scheduleDate}
                    onChange={setScheduleDate}
                  />

                  <TimePicker
                    label="Time *"
                    required
                    value={scheduleTime}
                    onChange={setScheduleTime}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Announcement will be automatically published on {scheduleDate} at {formatDisplayTime(scheduleTime)}.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-800">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)} className="w-full sm:w-auto shrink-0 whitespace-nowrap">
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting} className="w-full sm:w-auto">
              {publishMode === 'SCHEDULE' ? 'Schedule Announcement' : 'Publish Announcement'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!announcementToDelete}
        onClose={() => setAnnouncementToDelete(null)}
        title="Delete Announcement"
        description="Are you sure you want to permanently delete this announcement? This action will remove it for all team members."
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300 space-y-1">
            <p className="font-bold text-rose-200">
              &quot;{announcementToDelete?.title}&quot;
            </p>
            <p className="text-[11px] text-rose-300/80">
              Published by {announcementToDelete?.author?.fullName || 'Admin'} on{' '}
              {announcementToDelete && formatDate(announcementToDelete.publishedAt || announcementToDelete.createdAt)}
            </p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 border-t border-slate-800">
            <Button
              variant="secondary"
              onClick={() => setAnnouncementToDelete(null)}
              disabled={deleting}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteAnnouncement}
              isLoading={deleting}
              className="w-full sm:w-auto"
              icon={<Trash2 className="w-4 h-4" />}
            >
              Delete Announcement
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
