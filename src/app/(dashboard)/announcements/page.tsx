'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';
import { Megaphone, Plus, AlertCircle, Clock, CheckCircle2, Trash2 } from 'lucide-react';

export default function AnnouncementsPage() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Delete Announcement state
  const [announcementToDelete, setAnnouncementToDelete] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create Announcement Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<'NORMAL' | 'URGENT'>('NORMAL');
  const [scheduledFor, setScheduledFor] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

    try {
      setSubmitting(true);
      await api.announcements.create({
        title,
        content,
        priority,
        scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
      });

      success('Announcement published successfully!');
      setIsModalOpen(false);
      setTitle('');
      setContent('');
      setPriority('NORMAL');
      setScheduledFor('');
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
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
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
        <div className="space-y-4">
          {announcements.map((ann) => (
            <Card
              key={ann.id}
              className={`p-6 space-y-3 transition border ${
                ann.priority === 'URGENT'
                  ? 'border-rose-800/80 bg-rose-950/20'
                  : 'border-slate-800'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {ann.priority === 'URGENT' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-rose-950 border border-rose-800 text-rose-300">
                        <AlertCircle className="w-3 h-3" /> Urgent Notice
                      </span>
                    )}
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{ann.title}</h3>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                    Published by {ann.author?.fullName} on {formatDate(ann.publishedAt || ann.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!ann.isReadByMe && (
                    <button
                      onClick={() => handleMarkRead(ann.id)}
                      className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark as Read
                    </button>
                  )}

                  {(isAdmin || isSuperAdmin || user?.id === ann.authorId) && (
                    <button
                      onClick={() => setAnnouncementToDelete(ann)}
                      className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 border border-transparent hover:border-rose-300 dark:hover:border-rose-500/30 transition cursor-pointer"
                      title="Delete announcement"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">{ann.content}</p>

              {isAdmin && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                  <span>Read by {ann.readCount || 0} team members</span>
                  <span>Status: {ann.status}</span>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Broadcast Announcement"
        description="Share official news, updates, or schedule upcoming announcements"
      >
        <form onSubmit={handleCreateAnnouncement} className="space-y-4">
          <Input
            label="Announcement Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Workspace Operations Policy & Security Update"
          />

          <Textarea
            label="Message Content"
            required
            rows={5}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your announcement..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              options={[
                { label: 'Normal Announcement', value: 'NORMAL' },
                { label: 'Urgent / Critical', value: 'URGENT' },
              ]}
            />

            <Input
              label="Schedule Publication (Optional)"
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              helperText="Leave empty to publish immediately"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Publish Announcement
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

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
            <Button
              variant="ghost"
              onClick={() => setAnnouncementToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteAnnouncement}
              isLoading={deleting}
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
