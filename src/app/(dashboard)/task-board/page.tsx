'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { Modal } from '@/components/ui/Modal';
import { Badge, PriorityBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  Plus,
  Search,
  Clock,
  AlertTriangle,
  RotateCcw,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Trash2,
  Pencil,
  MessageSquareText,
} from 'lucide-react';

type TabKey = 'assigned' | 'created' | 'reassigned' | 'all';

interface DraftChecklistItem {
  localId: string;
  text: string;
  remark: string;
  assigneeId: string;
}

const PAGE_SIZE = 10;

const STATUS_LABELS: Record<string, string> = {
  TO_DO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  REASSIGNED: 'Reassigned',
  COMPLETED: 'Completed',
};

const STATUS_VARIANTS: Record<string, 'slate' | 'info' | 'warning' | 'danger' | 'success'> = {
  TO_DO: 'slate',
  IN_PROGRESS: 'info',
  REVIEW: 'warning',
  REASSIGNED: 'danger',
  COMPLETED: 'success',
};

function formatTaskDue(date: Date): string {
  const d = date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const t = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${d} • ${t}`;
}

function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getRoleLabel(member: { role: string; isSupervisor?: boolean }): string {
  if (member.role === 'ADMIN') return 'Admin';
  if (member.isSupervisor) return 'Supervisor';
  return 'User';
}

interface ItemAssigneePickerProps {
  value: string;
  members: any[];
  onChange: (id: string) => void;
  hasError?: boolean;
}

function ItemAssigneePicker({ value, members, onChange, hasError }: ItemAssigneePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => members.find((m) => m.id === value) || null, [members, value]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        (m.name || m.fullName || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        getRoleLabel(m).toLowerCase().includes(q)
    );
  }, [members, search]);

  const updatePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dialogEl = el.closest('[role="dialog"]') as HTMLElement | null;
    const dialogRect = dialogEl ? dialogEl.getBoundingClientRect() : null;
    const boundsTop = dialogRect ? Math.max(8, dialogRect.top + 8) : 8;
    const boundsBottom = dialogRect ? Math.min(window.innerHeight - 8, dialogRect.bottom - 8) : window.innerHeight - 8;
    const boundsLeft = dialogRect ? Math.max(8, dialogRect.left + 8) : 8;
    const boundsRight = dialogRect ? Math.min(window.innerWidth - 8, dialogRect.right - 8) : window.innerWidth - 8;

    const menuWidth = Math.min(Math.max(230, rect.width), boundsRight - boundsLeft);
    const spaceBelow = boundsBottom - rect.bottom - 6;
    const spaceAbove = rect.top - boundsTop - 6;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const left = Math.max(boundsLeft, Math.min(rect.right - menuWidth, boundsRight - menuWidth));
    setCoords({
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
      left,
      width: menuWidth,
    });
  }, []);

  useEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePos();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
        setSearch('');
      }
    };
    const onScrollOrResize = () => updatePos();
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, { capture: true, passive: true });
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
    };
  }, [open, updatePos]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-1.5 min-w-[155px] max-w-full sm:max-w-[190px] bg-[var(--input-bg)] transition-colors',
          hasError
            ? 'border-rose-500 text-rose-600 dark:text-rose-400'
            : 'border-[var(--input-border)] hover:border-[var(--input-border-hover)] text-[var(--text-primary)]'
        )}
      >
        <span className={cn('truncate', !selected && 'text-[var(--placeholder)]')}>
          {selected ? `${selected.name || selected.fullName} (${getRoleLabel(selected)})` : 'Assign to...'}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className="rounded-2xl border border-slate-200 dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] shadow-2xl p-2 space-y-1.5"
          >
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or role..."
              icon={<Search className="w-3.5 h-3.5" />}
            />
            <div className="max-h-44 overflow-y-auto space-y-0.5">
              {filtered.map((member) => {
                const isSelected = member.id === value;
                const displayName = member.name || member.fullName;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      onChange(member.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={cn(
                      'w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors',
                      isSelected
                        ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300 font-semibold'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                    )}
                  >
                      <span className="truncate text-[var(--text-primary)]">{displayName}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                        {getRoleLabel(member)}
                      </span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <div className="px-2 py-2 text-xs text-[var(--text-muted)] text-center">No matching members</div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default function TaskBoardPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { toast: addToast } = useToast();

  const [tab, setTab] = useState<TabKey>(isAdmin ? 'all' : 'assigned');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Create Task Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [existingTitles, setExistingTitles] = useState<Array<{ id: string; title: string; normalizedTitle: string }>>([]);
  const [assignees, setAssignees] = useState<Array<any>>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const [titleInput, setTitleInput] = useState('');
  const [titleDropdownOpen, setTitleDropdownOpen] = useState(false);
  const titleContainerRef = useRef<HTMLDivElement>(null);

  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');

  const [items, setItems] = useState<DraftChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const [openRemarkId, setOpenRemarkId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingRemark, setEditingRemark] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [showItemErrors, setShowItemErrors] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setTab(isAdmin ? 'all' : 'assigned');
  }, [isAdmin]);

  const loadTasks = useCallback(async () => {
    if (isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.taskBoard.list({
        tab,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        q: search.trim() || undefined,
      });
      setTasks(Array.isArray(res) ? res : []);
      setCurrentPage(1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Task Board');
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, priorityFilter, search, isSuperAdmin]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!socket) return;
    const onUpdated = () => {
      loadTasks();
    };
    socket.on('task_board_updated', onUpdated);
    return () => {
      socket.off('task_board_updated', onUpdated);
    };
  }, [socket, loadTasks]);

  const openCreateModal = async () => {
    setFormError(null);
    setTitleInput('');
    setPriority('MEDIUM');
    setDueDate('');
    setDueTime('');
    setItems([]);
    setNewItemText('');
    setOpenRemarkId(null);
    setEditingItemId(null);
    setDeleteConfirmId(null);
    setShowItemErrors(false);
    setTitleDropdownOpen(false);
    setIsCreateOpen(true);

    setLoadingMeta(true);
    try {
      const [titlesRes, assigneesRes] = await Promise.all([
        api.taskBoard.titles(),
        api.taskBoard.assignees(),
      ]);
      setExistingTitles(Array.isArray(titlesRes) ? titlesRes : []);
      setAssignees(Array.isArray(assigneesRes) ? assigneesRes : []);
    } catch (err: any) {
      addToast(err?.message || 'Failed to load form options', 'error');
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    if (!isCreateOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (titleContainerRef.current && !titleContainerRef.current.contains(e.target as Node)) {
        setTitleDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [isCreateOpen]);

  const filteredTitles = useMemo(() => {
    const norm = normalizeTitle(titleInput);
    if (!norm) return existingTitles;
    return existingTitles.filter((t) => t.normalizedTitle.includes(norm));
  }, [existingTitles, titleInput]);

  const exactTitleMatch = useMemo(() => {
    const norm = normalizeTitle(titleInput);
    if (!norm) return null;
    return existingTitles.find((t) => t.normalizedTitle === norm) || null;
  }, [existingTitles, titleInput]);

  const handleAddItem = () => {
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [...prev, { localId, text: trimmed, remark: '', assigneeId: '' }]);
    setNewItemText('');
    setFormError(null);
  };

  const handleSaveEditItem = (localId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    setItems((prev) =>
      prev.map((it) =>
        it.localId === localId ? { ...it, text: trimmed, remark: editingRemark.trim() } : it
      )
    );
    setEditingItemId(null);
    setEditingText('');
    setEditingRemark('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setShowItemErrors(true);

    const finalTitle = exactTitleMatch ? exactTitleMatch.title : titleInput.trim().replace(/\s+/g, ' ');
    if (!finalTitle) {
      setFormError('Please enter or select a task title.');
      return;
    }
    if (!dueDate || !dueTime) {
      setFormError('Please select both due date and due time.');
      return;
    }
    const localDue = new Date(`${dueDate}T${dueTime}`);
    if (isNaN(localDue.getTime()) || localDue.getTime() <= Date.now()) {
      setFormError('Due date and time must be in the future.');
      return;
    }
    if (items.length === 0) {
      setFormError('At least one checklist item is required.');
      return;
    }
    const hasInvalidItem = items.some((it) => !it.text.trim() || !it.assigneeId);
    if (hasInvalidItem) {
      setFormError('Please ensure every checklist item has text and an assignee.');
      return;
    }

    setSubmitting(true);
    try {
      await api.taskBoard.create({
        title: finalTitle,
        priority,
        dueAt: localDue.toISOString(),
        items: items.map((it) => ({
          text: it.text.trim(),
          ...(it.remark.trim() ? { remark: it.remark.trim() } : {}),
          assigneeId: it.assigneeId,
        })),
      });
      addToast('Task created successfully', 'success');
      setIsCreateOpen(false);
      await loadTasks();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuperAdmin) {
    return (
      <div className="space-y-6">
        <Card className="p-8 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">Access Restricted</h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Master Admin does not have access to workspace Task Boards.
          </p>
        </Card>
      </div>
    );
  }

  const viewOptions = [
    ...(isAdmin ? [{ label: 'All Workspace Tasks', value: 'all' }] : []),
    { label: 'Assigned to me', value: 'assigned' },
    { label: 'Created by me', value: 'created' },
    { label: 'Reassigned', value: 'reassigned' },
  ];

  const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTasks = tasks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-6 w-full">
      {/* Header matching Task Operations */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-brand-500 dark:text-brand-400" />
            Task Board
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Create checklist tasks, assign items to teammates, and track progress
          </p>
        </div>

        <Button variant="primary" onClick={openCreateModal} icon={<Plus className="w-4 h-4" />}>
          Create Task
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div className="flex-1 min-w-0">
          <Input
            placeholder="Search tasks by title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 lg:w-[540px]">
          <Select value={tab} onChange={(e) => setTab(e.target.value as TabKey)} options={viewOptions} />

          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'To Do', value: 'TO_DO' },
              { label: 'In Progress', value: 'IN_PROGRESS' },
              { label: 'Review', value: 'REVIEW' },
              { label: 'Reassigned', value: 'REASSIGNED' },
              { label: 'Completed', value: 'COMPLETED' },
            ]}
          />

          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            options={[
              { label: 'All Priorities', value: '' },
              { label: 'Urgent', value: 'URGENT' },
              { label: 'High', value: 'HIGH' },
              { label: 'Medium', value: 'MEDIUM' },
              { label: 'Low', value: 'LOW' },
            ]}
          />
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="h-80 bg-slate-900/10 dark:bg-slate-900/60 rounded-2xl animate-pulse" />
      ) : error ? (
        <Card className="p-6 border-rose-500/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-rose-500 dark:text-rose-400">{error}</p>
            <Button variant="secondary" size="sm" onClick={loadTasks}>
              Retry
            </Button>
          </div>
        </Card>
      ) : tasks.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="text-base font-bold text-[var(--text-primary)]">No tasks found</h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            {tab === 'assigned'
              ? 'No tasks are currently assigned to you.'
              : tab === 'reassigned'
              ? 'No reassigned tasks match your filters.'
              : 'Create your first Task Board task to get started.'}
          </p>
          <div className="pt-1 flex justify-center">
            <Button variant="primary" size="sm" onClick={openCreateModal} icon={<Plus className="w-4 h-4" />}>
              Create Task
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-4">Task Title</th>
                  <th className="py-3.5 px-4">Checklist</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Assigner</th>
                  <th className="py-3.5 px-4">Assignees</th>
                  <th className="py-3.5 px-4">Due Date &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-sm">
                {paginatedTasks.map((task) => {
                  const dueDate = new Date(task.dueAt);
                  const isOverdue = task.status !== 'COMPLETED' && dueDate.getTime() < Date.now();
                  const taskItems = task.items || [];
                  const visibleRowItems =
                    task.assignerId === user?.id || isAdmin
                      ? taskItems
                      : taskItems.filter((i: any) => i.assigneeId === user?.id || !i.assigneeId);
                  const completedCount = visibleRowItems.filter((i: any) => i.isCompleted).length;
                  const taskAssignees: any[] = task.assignees?.length
                    ? task.assignees
                    : task.assignee
                    ? [task.assignee]
                    : [];
                  const isCreatedByMe = task.assignerId === user?.id;
                  const isAssignedToMe =
                    !isCreatedByMe &&
                    (task.assigneeId === user?.id ||
                      taskItems.some((i: any) => i.assigneeId === user?.id));

                  const assigneeSummary = isAssignedToMe
                    ? taskAssignees.find((a) => a.id === user?.id)?.name || user?.fullName || 'Me'
                    : taskAssignees.length === 0
                    ? 'Unassigned'
                    : taskAssignees.length === 1
                    ? taskAssignees[0].name
                    : `${taskAssignees[0].name} (+${taskAssignees.length - 1})`;

                  return (
                    <tr
                      key={task.id}
                      onClick={() => router.push(`/task-board/${task.id}`)}
                      className={cn(
                        'cursor-pointer transition-colors',
                        isCreatedByMe
                          ? 'border-l-4 border-l-indigo-500 bg-indigo-50/45 dark:bg-indigo-950/20 hover:bg-indigo-100/60 dark:hover:bg-indigo-950/35'
                          : isAssignedToMe
                          ? 'border-l-4 border-l-sky-500 bg-sky-50/45 dark:bg-sky-950/20 hover:bg-sky-100/60 dark:hover:bg-sky-950/35'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      )}
                    >
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[var(--text-primary)] break-words">
                            {task.title}
                          </span>
                          {isCreatedByMe && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                              Created by me
                            </span>
                          )}
                          {isAssignedToMe && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
                              Assigned to me
                            </span>
                          )}
                        </div>
                        {(tab === 'reassigned' || task.status === 'REASSIGNED') && task.lastReassignNote && (
                          <div className="text-xs text-rose-600 dark:text-rose-400 mt-0.5 line-clamp-1">
                            Note: {task.lastReassignNote}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-[var(--text-secondary)]">
                        {visibleRowItems.length > 0 ? `${completedCount}/${visibleRowItems.length} done` : 'No items'}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PriorityBadge priority={task.priority} />
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={STATUS_VARIANTS[task.status] || 'slate'} size="sm">
                            {STATUS_LABELS[task.status] || task.status}
                          </Badge>
                          {task.reassignCount > 0 && (
                            <Badge variant="danger" size="sm" className="gap-1">
                              <RotateCcw className="w-2.5 h-2.5" />
                              {task.reassignCount}x
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-[var(--text-primary)]">
                        {task.assigner?.name || 'Unknown'}
                      </td>

                      <td
                        className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-[var(--text-primary)]"
                        title={taskAssignees.map((a) => a.name).join(', ')}
                      >
                        {assigneeSummary}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 font-medium',
                            isOverdue ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-[var(--text-primary)]'
                          )}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                          {formatTaskDue(dueDate)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/40">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, tasks.length)} of {tasks.length}{' '}
              tasks
            </span>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                icon={<ChevronLeft className="w-4 h-4" />}
              >
                Previous
              </Button>
              <span className="text-xs font-bold text-[var(--text-primary)] px-2 whitespace-nowrap">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                icon={<ChevronRight className="w-4 h-4" />}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Create Task Popup Modal (tall enough so Due Date/Time fit inside, grows & scrolls with many items) */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Task"
        maxWidth="2xl"
        className="min-h-[560px]"
      >
        {loadingMeta ? (
          <div className="h-72 bg-slate-900/20 dark:bg-slate-800/40 rounded-xl animate-pulse" />
        ) : (
          <form onSubmit={handleCreateSubmit} className="flex flex-col min-h-[470px] max-h-[82dvh]">
            <div className="space-y-4 overflow-y-auto pr-1 flex-1 min-h-0">
              {formError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-400">
                  {formError}
                </div>
              )}

              {/* 2. Task Title */}
              <div ref={titleContainerRef} className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Task Title <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Input
                    value={titleInput}
                    onFocus={() => setTitleDropdownOpen(true)}
                    onChange={(e) => {
                      setTitleInput(e.target.value);
                      setTitleDropdownOpen(true);
                    }}
                    placeholder="Type to search existing titles or enter a new title..."
                  />
                  <ChevronDown className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {exactTitleMatch && titleInput.trim() !== exactTitleMatch.title && (
                  <p className="text-xs text-brand-600 dark:text-brand-400">
                    Matches existing title: <strong>{exactTitleMatch.title}</strong> (original casing preserved)
                  </p>
                )}

                {titleDropdownOpen && (
                  <div className="w-full max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] shadow-xl p-1.5 space-y-0.5">
                    {filteredTitles.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTitleInput(t.title);
                          setTitleDropdownOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="truncate text-[var(--text-primary)]">{t.title}</span>
                        {normalizeTitle(titleInput) === t.normalizedTitle && (
                          <Check className="w-4 h-4 text-brand-500 shrink-0" />
                        )}
                      </button>
                    ))}
                    {titleInput.trim() && !exactTitleMatch && (
                      <button
                        type="button"
                        onClick={() => {
                          setTitleInput(titleInput.trim().replace(/\s+/g, ' '));
                          setTitleDropdownOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-brand-600 dark:text-brand-400 hover:bg-[var(--surface-hover)] flex items-center gap-2 transition-colors"
                      >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          Create new title &ldquo;{titleInput.trim().replace(/\s+/g, ' ')}&rdquo;
                        </span>
                      </button>
                    )}
                    {filteredTitles.length === 0 && !titleInput.trim() && (
                      <div className="px-3 py-2 text-xs text-[var(--text-muted)]">No titles yet. Type to create one.</div>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Priority, Due Date, Due Time in one row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Priority <span className="text-rose-500">*</span>
                  </label>
                  <Select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    options={[
                      { label: 'Low', value: 'LOW' },
                      { label: 'Medium', value: 'MEDIUM' },
                      { label: 'High', value: 'HIGH' },
                      { label: 'Urgent', value: 'URGENT' },
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <DatePicker placeholder="Select due date..." value={dueDate} onChange={setDueDate} />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Due Time <span className="text-rose-500">*</span>
                  </label>
                  <TimePicker placeholder="Select due time..." value={dueTime} onChange={setDueTime} />
                </div>
              </div>

              {/* 4. Task Checklist Items: input + "+ Add" button */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Task Checklist Items <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-2">
                  <div className="flex-1 min-w-0">
                    <Input
                      value={newItemText}
                      onChange={(e) => setNewItemText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddItem();
                        }
                      }}
                      placeholder="e.g. Login page design"
                    />
                  </div>
                  <Button type="button" variant="secondary" onClick={handleAddItem} icon={<Plus className="w-4 h-4" />}>
                    Add
                  </Button>
                </div>

                {/* 5. Added checklist items (scrollable list) */}
                {items.length > 0 && (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1 pt-1">
                    {items.map((item) => {
                      const isEditing = editingItemId === item.localId;
                      const isRemarkOpen = openRemarkId === item.localId;
                      const hasRemark = Boolean(item.remark.trim());
                      const missingText = showItemErrors && !item.text.trim();
                      const missingAssignee = showItemErrors && !item.assigneeId;

                      return (
                        <div
                          key={item.localId}
                          className={cn(
                            'rounded-xl border p-3 space-y-2 bg-[var(--surface-elevated)]',
                            missingText || missingAssignee
                              ? 'border-rose-500/60'
                              : 'border-[var(--border)]'
                          )}
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <Input
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                placeholder="Checklist item text..."
                              />
                              <Textarea
                                rows={2}
                                value={editingRemark}
                                onChange={(e) => setEditingRemark(e.target.value)}
                                placeholder="Optional remark..."
                              />
                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setEditingItemId(null);
                                    setEditingText('');
                                    setEditingRemark('');
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleSaveEditItem(item.localId)}
                                >
                                  Save
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              {/* Row: Checkbox + text | Remark | Delete | Edit | Assignee */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                  <input
                                    type="checkbox"
                                    disabled
                                    checked={false}
                                    aria-label="Checklist item checkbox (disabled during creation)"
                                    className="mt-1 h-4 w-4 rounded border-[var(--border)] opacity-50 cursor-not-allowed shrink-0"
                                  />
                                  <span className="text-sm font-medium text-[var(--text-primary)] break-words">
                                    {item.text}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setOpenRemarkId(isRemarkOpen ? null : item.localId)}
                                    className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                                  >
                                    <MessageSquareText className="w-3.5 h-3.5" />
                                    <span>Remark</span>
                                    {hasRemark && (
                                      <span
                                        className="w-2 h-2 rounded-full bg-brand-500 shrink-0"
                                        title="Remark saved"
                                      />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(item.localId)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
                                    aria-label="Delete item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingItemId(item.localId);
                                      setEditingText(item.text);
                                      setEditingRemark(item.remark);
                                      setOpenRemarkId(null);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>

                                  <ItemAssigneePicker
                                    value={item.assigneeId}
                                    members={assignees.filter((m) => m.id !== user?.id)}
                                    hasError={missingAssignee}
                                    onChange={(aId) =>
                                      setItems((prev) =>
                                        prev.map((it) =>
                                          it.localId === item.localId ? { ...it, assigneeId: aId } : it
                                        )
                                      )
                                    }
                                  />
                                </div>
                              </div>

                              {/* Inline Remark Box */}
                              {isRemarkOpen && (
                                <div className="pt-1">
                                  <Textarea
                                    rows={2}
                                    value={item.remark}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setItems((prev) =>
                                        prev.map((it) =>
                                          it.localId === item.localId ? { ...it, remark: val } : it
                                        )
                                      );
                                    }}
                                    placeholder="Add a remark for this item..."
                                  />
                                </div>
                              )}

                              {/* Inline Delete Confirmation */}
                              {deleteConfirmId === item.localId && (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#3B1418] px-3 py-2.5 text-xs">
                                  <span className="font-medium text-[#991B1B] dark:text-[#FECACA]">
                                    Delete this item? This cannot be undone.
                                  </span>
                                  <div className="flex items-center justify-end gap-2 shrink-0">
                                    <button
                                      type="button"
                                      disabled={deletingItemId === item.localId}
                                      onClick={() => setDeleteConfirmId(null)}
                                      className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] active:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingItemId === item.localId}
                                      onClick={() => {
                                        if (deletingItemId === item.localId) return;
                                        setDeletingItemId(item.localId);
                                        setItems((prev) => prev.filter((it) => it.localId !== item.localId));
                                        setDeleteConfirmId(null);
                                        setDeletingItemId(null);
                                        if (openRemarkId === item.localId) setOpenRemarkId(null);
                                      }}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] disabled:bg-[#DC2626] disabled:opacity-75 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/50 text-white text-xs font-semibold transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-white shrink-0" />
                                      <span className="text-white">
                                        {deletingItemId === item.localId ? 'Deleting...' : 'Delete'}
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Validation Errors under item */}
                              {(missingText || missingAssignee) && (
                                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                                  {missingText ? 'Item text is required. ' : ''}
                                  {missingAssignee ? 'Please select an assignee for this item.' : ''}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* 6. Cancel and Create Task, bottom right (always visible) */}
            <div className="pt-4 mt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
              <Button type="button" variant="secondary" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={submitting}>
                Create Task
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
