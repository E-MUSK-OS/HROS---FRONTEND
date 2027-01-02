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
import { PrioritySelectPill, type TaskPriorityValue } from '@/components/tasks/PrioritySelectPill';
import { CreateTaskBoardModal } from '@/components/task-board/CreateTaskBoardModal';
import { useToast } from '@/components/ui/Toast';
import { cn, getInitials } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';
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
  User,
  CheckSquare,
  X,
  Share2,
} from 'lucide-react';

type TabKey = 'assigned_to_me' | 'assigned_by_me' | 'my_tasks';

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

const STATUS_PILL_CLASSES: Record<string, string> = {
  TO_DO: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  REVIEW: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  REASSIGNED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
};

function getEffectiveTaskStatus(task: any, userId?: string, isAdmin?: boolean): string {
  const allItems: any[] = task.items || [];
  if (task.assignerId === userId || isAdmin) {
    if (allItems.length === 0) return task.status;
    if (task.manualStatusSetById) return task.status;
    const statuses = allItems.map((it: any) => {
      const raw = it.status || (it.isCompleted ? 'COMPLETED' : 'TO_DO');
      if (raw === 'COMPLETED' && !it.approvedAt) {
        return 'REVIEW';
      }
      return raw;
    });
    if (statuses.some((s: string) => s === 'REASSIGNED')) return 'REASSIGNED';
    if (statuses.every((s: string) => s === 'COMPLETED')) return 'COMPLETED';
    if (statuses.every((s: string) => s === 'REVIEW' || s === 'COMPLETED')) return 'REVIEW';
    if (statuses.every((s: string) => s === 'TO_DO')) return 'TO_DO';
    return 'IN_PROGRESS';
  }
  const myItems = allItems.filter(
    (it: any) => it.assigneeId === userId || (!it.assigneeId && task.assigneeId === userId)
  );
  if (myItems.length === 0) return task.status;
  const statuses = myItems.map((it: any) => {
    const raw = it.status || (it.isCompleted ? 'COMPLETED' : 'TO_DO');
    if (raw === 'COMPLETED' && !it.approvedAt) {
      return 'REVIEW';
    }
    return raw;
  });
  if (statuses.some((s: string) => s === 'REASSIGNED')) return 'REASSIGNED';
  if (statuses.every((s: string) => s === 'COMPLETED')) return 'COMPLETED';
  if (statuses.every((s: string) => s === 'REVIEW' || s === 'COMPLETED')) return 'REVIEW';
  if (statuses.every((s: string) => s === 'TO_DO')) return 'TO_DO';
  return 'IN_PROGRESS';
}

const PRIORITY_LABELS: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

const PRIORITY_PILL_CLASSES: Record<string, string> = {
  LOW: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  HIGH: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  URGENT: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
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

function getDueSubLabel(dueDate: Date, status: string): { text: string; className: string } {
  if (status === 'COMPLETED') {
    return { text: 'Completed', className: 'text-emerald-600 dark:text-emerald-400 font-medium' };
  }
  const now = new Date();
  if (dueDate.getTime() < now.getTime()) {
    return { text: 'Overdue', className: 'text-rose-600 dark:text-rose-400 font-semibold' };
  }
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDueDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
  const diffDays = Math.round((startOfDueDay - startOfToday) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return { text: 'Due today', className: 'text-amber-600 dark:text-amber-400 font-semibold' };
  }
  if (diffDays === 1) {
    return { text: 'Due in 1 day', className: 'text-amber-600 dark:text-amber-400 font-medium' };
  }
  return { text: `Due in ${diffDays} days`, className: 'text-[var(--text-muted)] font-medium' };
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

  useLockBackgroundScroll(open, triggerRef, menuRef);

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
            className="tb-portal-menu rounded-2xl border border-[var(--tb-card-border)] bg-[var(--tb-card-bg)] shadow-2xl p-2 space-y-1.5"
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
                      <span className="truncate text-[var(--tb-text-primary)]">{displayName}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-[var(--tb-card-border)] bg-[var(--tb-elevated-bg)] text-[var(--tb-text-secondary)] shrink-0">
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

export function TaskBoardView({ hideHeader = false }: { hideHeader?: boolean }) {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { toast: addToast } = useToast();

  const [tab, setTab] = useState<TabKey>('assigned_to_me');
  const [showAllWorkspace, setShowAllWorkspace] = useState(isAdmin);

  useEffect(() => {
    if (isAdmin) setShowAllWorkspace(true);
  }, [isAdmin]);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [search, setSearch] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(-1);
  const [allWorkspaceUsers, setAllWorkspaceUsers] = useState<any[]>([]);
  const [tbItemSuggestions, setTbItemSuggestions] = useState<string[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [allTasks, setAllTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const selectAllRef = useRef<HTMLInputElement>(null);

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

  const loadTasks = useCallback(async () => {
    if (isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      let merged: any[] = [];
      if (isAdmin) {
        const res = await api.taskBoard.list({ tab: 'all' });
        merged = Array.isArray(res) ? res : [];
      } else {
        const [assignedRes, createdRes] = await Promise.all([
          api.taskBoard.list({ tab: 'assigned' }),
          api.taskBoard.list({ tab: 'created' }),
        ]);
        const byId = new Map<string, any>();
        for (const t of [
          ...(Array.isArray(assignedRes) ? assignedRes : []),
          ...(Array.isArray(createdRes) ? createdRes : []),
        ]) {
          byId.set(t.id, t);
        }
        merged = Array.from(byId.values());
      }
      merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setAllTasks(merged);
      setCurrentPage(1);
    } catch (err: any) {
      setError(err?.message || 'Failed to load Task Board');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isSuperAdmin]);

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

  const { assignedToMeTasks, assignedByMeTasks, myTasks } = useMemo(() => {
    const uid = user?.id;
    const assignedToMe: any[] = [];
    const assignedByMe: any[] = [];
    const mine: any[] = [];

    for (const task of allTasks) {
      const taskItems: any[] = task.items || [];
      const isCreator = task.assignerId === uid;
      const isAssignedToUser =
        taskItems.length > 0
          ? taskItems.some((it) => it.assigneeId === uid)
          : task.assigneeId === uid;
      const hasOtherAssignee =
        taskItems.length > 0
          ? taskItems.some((it) => it.assigneeId && it.assigneeId !== uid)
          : Boolean(task.assigneeId && task.assigneeId !== uid);

      if (!isCreator && isAssignedToUser) {
        assignedToMe.push(task);
      }
      if (isCreator && hasOtherAssignee) {
        assignedByMe.push(task);
      }
      if (isCreator && isAssignedToUser) {
        mine.push(task);
      }
    }

    return {
      assignedToMeTasks: assignedToMe,
      assignedByMeTasks: assignedByMe,
      myTasks: mine,
    };
  }, [allTasks, user?.id]);

  const activeBucketTasks = useMemo(() => {
    if (showAllWorkspace && isAdmin) return allTasks;
    if (tab === 'assigned_to_me') return assignedToMeTasks;
    if (tab === 'assigned_by_me') return assignedByMeTasks;
    return myTasks;
  }, [showAllWorkspace, isAdmin, allTasks, tab, assignedToMeTasks, assignedByMeTasks, myTasks]);

  useEffect(() => {
    if (isSuperAdmin) return;
    api.users
      .selectList()
      .then((res) => setAllWorkspaceUsers(Array.isArray(res?.users) ? res.users : []))
      .catch(() => {});
  }, [isSuperAdmin]);

  useEffect(() => {
    const trimmed = search.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.taskBoard.titles(trimmed || undefined);
        if (!cancelled && Array.isArray(res)) {
          setTbItemSuggestions(res.map((r: any) => String(r?.title || '').trim()).filter(Boolean));
        }
      } catch {
        if (!cancelled) setTbItemSuggestions([]);
      }
    }, trimmed ? 120 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
        setSearchActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();

    const userMatches = allWorkspaceUsers
      .filter((u) => (u.fullName || '').toLowerCase().includes(q))
      .sort((a, b) => {
        const aStarts = (a.fullName || '').toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = (b.fullName || '').toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || (a.fullName || '').localeCompare(b.fullName || '');
      })
      .slice(0, 6)
      .map((u) => ({
        type: 'user' as const,
        label: u.fullName as string,
        sublabel: (u.userCode || u.role || 'Member') as string,
        value: u.fullName as string,
      }));

    const itemDedup = new Map<string, string>();
    for (const s of tbItemSuggestions) {
      const clean = s.trim();
      if (clean && clean.toLowerCase().includes(q) && !itemDedup.has(clean.toLowerCase())) {
        itemDedup.set(clean.toLowerCase(), clean);
      }
    }
    for (const t of allTasks) {
      const tTitle = String(t.title || '').trim();
      if (tTitle && tTitle.toLowerCase().includes(q) && !itemDedup.has(tTitle.toLowerCase())) {
        itemDedup.set(tTitle.toLowerCase(), tTitle);
      }
      for (const it of t.items || []) {
        const itText = String(it?.text || '').trim();
        if (itText && itText.toLowerCase().includes(q) && !itemDedup.has(itText.toLowerCase())) {
          itemDedup.set(itText.toLowerCase(), itText);
        }
      }
    }

    const itemMatches = Array.from(itemDedup.values())
      .sort((a, b) => {
        const aStarts = a.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.localeCompare(b);
      })
      .slice(0, 8)
      .map((txt) => ({
        type: 'item' as const,
        label: txt,
        sublabel: 'Checklist item',
        value: txt,
      }));

    return [...userMatches, ...itemMatches];
  }, [search, allWorkspaceUsers, tbItemSuggestions, allTasks]);

  const applySearchQuery = (val: string) => {
    setSearch(val);
    setSearchDropdownOpen(false);
    setSearchActiveIndex(-1);
  };

  const filteredTasks = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return activeBucketTasks
      .filter((t) => {
        const effectiveStatus = getEffectiveTaskStatus(t, user?.id, isAdmin);
        if (statusFilter) {
          if (statusFilter === 'REASSIGNED') {
            const hasReassign =
              effectiveStatus === 'REASSIGNED' ||
              t.reassignCount > 0 ||
              (t.items || []).some((it: any) => it.status === 'REASSIGNED' || Boolean(it.reassignNote));
            if (!hasReassign) return false;
          } else if (effectiveStatus !== statusFilter) {
            return false;
          }
        }
        if (priorityFilter && t.priority !== priorityFilter) return false;
        if (qLower) {
          const titleMatches = String(t.title || '').toLowerCase().includes(qLower);
          const itemMatches = (t.items || []).some(
            (it: any) =>
              String(it?.text || '').toLowerCase().includes(qLower) ||
              String(it?.assignee?.fullName || '').toLowerCase().includes(qLower)
          );
          const assignerMatches = String(t.assigner?.fullName || '').toLowerCase().includes(qLower);
          const assigneeMatches = String(t.assignee?.fullName || '').toLowerCase().includes(qLower);
          if (!titleMatches && !itemMatches && !assignerMatches && !assigneeMatches) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [activeBucketTasks, statusFilter, priorityFilter, search, user?.id, isAdmin]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tab, showAllWorkspace, statusFilter, priorityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTasks = filteredTasks.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    const validIds = new Set(allTasks.map((t) => t.id));
    setSelectedTaskIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [allTasks]);

  const visibleTaskIds = useMemo(() => paginatedTasks.map((t) => t.id), [paginatedTasks]);
  const allVisibleSelected =
    visibleTaskIds.length > 0 && visibleTaskIds.every((id) => selectedTaskIds.includes(id));
  const someVisibleSelected = visibleTaskIds.some((id) => selectedTaskIds.includes(id));

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected && !allVisibleSelected;
    }
  }, [someVisibleSelected, allVisibleSelected]);

  const toggleSelectTask = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleTaskIds);
      setSelectedTaskIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...visibleTaskIds])));
    }
  };

  const selectedTasks = useMemo(() => {
    const byId = new Map(allTasks.map((t) => [t.id, t]));
    return selectedTaskIds.map((id) => byId.get(id)).filter(Boolean);
  }, [allTasks, selectedTaskIds]);

  const whatsappShareMessage = useMemo(() => {
    if (selectedTasks.length === 0) return '';
    const rawOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const shareBaseUrl = isLocalHost
      ? process.env.NEXT_PUBLIC_APP_URL || 'https://hros-frontend.vercel.app'
      : rawOrigin;
    const taskLink = shareBaseUrl ? `${shareBaseUrl.replace(/\/+$/, '')}/tasks` : '';

    const header = `*HROS — Task Summary (${selectedTasks.length} ${selectedTasks.length === 1 ? 'Task' : 'Tasks'})*\n────────────────────`;
    const body = selectedTasks
      .map((task: any, idx: number) => {
        const effStatus = getEffectiveTaskStatus(task, user?.id, isAdmin);
        const statusText = STATUS_LABELS[effStatus] || effStatus || '';
        const priorityText = PRIORITY_LABELS[task.priority] || task.priority || '';
        const assignerText = (task.assigner?.name || '').trim();
        const taskAssignees: any[] = task.assignees?.length
          ? task.assignees
          : task.assignee
          ? [task.assignee]
          : [];
        const assigneesText = taskAssignees
          .map((a) => (a?.name || '').trim())
          .filter(Boolean)
          .join(', ');
        const d = task.dueAt ? new Date(task.dueAt) : null;
        const dueText = d && !isNaN(d.getTime()) ? formatTaskDue(d) : '';
        const totalAllotted = (task.items || []).reduce(
          (sum: number, it: any) => sum + (Number(it?.allottedMinutes) || 0),
          0
        );
        const tlHrs = Math.floor(totalAllotted / 60);
        const tlMins = totalAllotted % 60;
        const timeLimitText =
          totalAllotted > 0
            ? tlHrs > 0 && tlMins > 0
              ? `${tlHrs}h ${tlMins}m`
              : tlHrs > 0
              ? `${tlHrs}h`
              : `${tlMins}m`
            : '';

        const lines = [`*${idx + 1}. ${(task.title || 'Untitled Task').trim()}*`];
        if (statusText) lines.push(`• *Status:* ${statusText}`);
        if (priorityText) lines.push(`• *Priority:* ${priorityText}`);
        if (assignerText) lines.push(`• *Assigned by:* ${assignerText}`);
        if (assigneesText) lines.push(`• *Assigned to:* ${assigneesText}`);
        if (dueText) lines.push(`• *Due:* ${dueText}`);
        if (timeLimitText) lines.push(`• *Time limit:* ${timeLimitText}`);
        return lines.join('\n');
      })
      .join('\n\n────────────────────\n\n');
    const footer = taskLink
      ? `────────────────────\n*Open Tasks:*\n${taskLink}\n\n_Shared from HROS Task Board_`
      : `────────────────────\n_Shared from HROS Task Board_`;
    return `${header}\n\n${body}\n\n${footer}`;
  }, [selectedTasks, user?.id, isAdmin]);

  const tabsMeta: Array<{ key: TabKey; label: string; count: number }> = [
    { key: 'assigned_to_me', label: 'Assigned to Me', count: assignedToMeTasks.length },
    { key: 'assigned_by_me', label: 'Assigned by Me', count: assignedByMeTasks.length },
    { key: 'my_tasks', label: 'My Tasks', count: myTasks.length },
  ];

  const showAssignedByCol = (showAllWorkspace && isAdmin) || tab === 'assigned_to_me';
  const showAssignedToCol = (showAllWorkspace && isAdmin) || tab === 'assigned_by_me';
  const showDeleteCol = paginatedTasks.some((task) => {
    const effStatus = getEffectiveTaskStatus(task, user?.id, isAdmin);
    const isFinalized = effStatus === 'COMPLETED' && new Date(task.dueAt).getTime() < Date.now();
    return (isAdmin || task.assignerId === user?.id) && !isFinalized;
  });

  return (
    <div className="tb-scope space-y-5 w-full">
      {/* Header */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[var(--tb-text-primary)] tracking-tight flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-[var(--tb-navy-bg)] dark:text-brand-400" />
              Task Board
            </h2>
            <p className="text-xs sm:text-sm text-[var(--tb-text-secondary)] mt-1">
              Create checklist tasks, assign items to teammates, and track progress
            </p>
          </div>

          <Button variant="primary" onClick={() => router.push('/task-board/create')} icon={<Plus className="w-4 h-4" />}>
            Create Task
          </Button>
        </div>
      )}

      {/* Three Primary Tabs using Tasks Kanban/Table toggle pill design */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Mobile Dropdown */}
        <div className="w-full sm:hidden">
          <Select
            value={showAllWorkspace && isAdmin ? 'ALL_WORKSPACE' : tab}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'ALL_WORKSPACE') {
                setShowAllWorkspace(true);
              } else {
                setShowAllWorkspace(false);
                setTab(val as any);
              }
            }}
            options={[
              ...(isAdmin
                ? [{ label: `All Workspace (${allTasks.length})`, value: 'ALL_WORKSPACE' }]
                : []),
              ...tabsMeta.map((t) => ({
                label: `${t.label} (${t.count})`,
                value: t.key,
              })),
            ]}
          />
        </div>

        {/* Desktop / Tablet Tab Pills */}
        <div className="view-toggle-container hidden sm:inline-flex items-center rounded-xl p-1 gap-1 border max-w-full">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAllWorkspace(true)}
              className={cn(
                'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 transition-all duration-150 cursor-pointer',
                showAllWorkspace ? 'view-toggle-active' : 'view-toggle-inactive'
              )}
            >
              <span>All Workspace</span>
              <span className="tb-tab-badge px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none">
                {allTasks.length}
              </span>
            </button>
          )}
          {tabsMeta.map((t) => {
            const isActive = !showAllWorkspace && tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setShowAllWorkspace(false);
                  setTab(t.key);
                }}
                className={cn(
                  'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 transition-all duration-150 cursor-pointer',
                  isActive ? 'view-toggle-active' : 'view-toggle-inactive'
                )}
              >
                <span>{t.label}</span>
                <span className="tb-tab-badge px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="primary"
          disabled={selectedTaskIds.length === 0}
          onClick={() => setShareModalOpen(true)}
          icon={<Share2 className="w-4 h-4" />}
          className="ml-auto shrink-0"
        >
          {selectedTaskIds.length === 0
            ? 'Share'
            : selectedTaskIds.length === 1
            ? 'Share 1 task'
            : `Share ${selectedTaskIds.length} tasks`}
        </Button>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div ref={searchContainerRef} className="flex-1 min-w-0 relative">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchDropdownOpen && searchActiveIndex >= 0 && searchSuggestions[searchActiveIndex]) {
                applySearchQuery(searchSuggestions[searchActiveIndex].value);
              } else {
                setSearchDropdownOpen(false);
                setSearchActiveIndex(-1);
              }
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1 min-w-0">
              <Input
                placeholder="Search by user name or checklist item..."
                value={search}
                onFocus={() => {
                  setSearchDropdownOpen(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  setSearchActiveIndex(-1);
                  setSearchDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (!searchDropdownOpen || searchSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSearchActiveIndex((prev) => {
                      const next = (prev + 1) % searchSuggestions.length;
                      searchContainerRef.current
                        ?.querySelectorAll('[role="option"]')
                        [next]?.scrollIntoView({ block: 'nearest' });
                      return next;
                    });
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSearchActiveIndex((prev) => {
                      const next = prev <= 0 ? searchSuggestions.length - 1 : prev - 1;
                      searchContainerRef.current
                        ?.querySelectorAll('[role="option"]')
                        [next]?.scrollIntoView({ block: 'nearest' });
                      return next;
                    });
                  } else if (e.key === 'Escape') {
                    setSearchDropdownOpen(false);
                    setSearchActiveIndex(-1);
                  }
                }}
                icon={<Search className="w-4 h-4" />}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => applySearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#4F759B] hover:text-[#021024] dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <Button type="submit" variant="primary" size="md" className="shrink-0">
              Search
            </Button>
          </form>

          {searchDropdownOpen && searchSuggestions.length > 0 && (
            <div
              role="listbox"
              className={cn(
                'absolute left-0 right-0 top-full mt-1.5 z-40 p-1.5 rounded-2xl overscroll-contain',
                'bg-white/98 dark:bg-[#061229]/95 backdrop-blur-2xl',
                'border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/20',
                'shadow-[0_20px_50px_-12px_rgba(2,16,36,0.18)] dark:shadow-[0_25px_55px_-12px_rgba(0,0,0,0.75)]',
                'animate-in fade-in-0 zoom-in-95 duration-150 ease-out'
              )}
            >
              <div className="max-h-72 overflow-y-auto overscroll-contain space-y-1 px-0.5 py-0.5 custom-scrollbar">
                {searchSuggestions.some((s) => s.type === 'user') && (
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5483B3] dark:text-[#7DA0CA]">
                    Workspace Users
                  </div>
                )}
                {searchSuggestions.map((item, idx) => {
                  const isFirstItemGroup =
                    item.type === 'item' && (idx === 0 || searchSuggestions[idx - 1].type !== 'item');
                  return (
                    <React.Fragment key={`${item.type}-${item.value}`}>
                      {isFirstItemGroup && (
                        <div className="px-2.5 py-1 mt-1 border-t border-[#7DA0CA]/25 dark:border-[#C1E8FF]/10 text-[10px] font-bold uppercase tracking-wider text-[#5483B3] dark:text-[#7DA0CA]">
                          Checklist Items &amp; Tasks
                        </div>
                      )}
                      <button
                        type="button"
                        role="option"
                        aria-selected={idx === searchActiveIndex}
                        onMouseEnter={() => setSearchActiveIndex(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySearchQuery(item.value);
                        }}
                        className={cn(
                          'w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer',
                          idx === searchActiveIndex
                            ? 'bg-[#D8EAFF] text-[#021024] font-bold dark:bg-[#2563EB]/30 dark:text-white'
                            : 'text-[#052659] dark:text-slate-200 hover:bg-[#EAF4FC] hover:text-[#021024] dark:hover:bg-[#1E3A5F]/50 dark:hover:text-white'
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {item.type === 'user' ? (
                            <User className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                          ) : (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                          <span className="font-semibold truncate">{item.label}</span>
                        </span>
                        {item.sublabel && (
                          <span className="text-[10px] text-[#5483B3] dark:text-[#7DA0CA] shrink-0">
                            {item.sublabel}
                          </span>
                        )}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 lg:w-[360px]">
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

      {/* Content */}
      {loading ? (
        <div className="tb-table-card rounded-2xl border p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800/60 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <Card className="p-6 border-rose-500/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-rose-500 dark:text-rose-400">{error}</p>
            <Button variant="secondary" size="sm" onClick={loadTasks}>
              Retry
            </Button>
          </div>
        </Card>
      ) : filteredTasks.length === 0 ? (
        <div className="tb-table-card rounded-2xl border p-10 text-center space-y-3">
          <ClipboardList className="w-10 h-10 text-[var(--tb-text-muted)] mx-auto" />
          <h3 className="text-base font-bold text-[var(--tb-text-primary)]">No tasks found</h3>
          <p className="text-xs sm:text-sm text-[var(--tb-text-secondary)] max-w-md mx-auto">
            {showAllWorkspace
              ? 'No workspace tasks match your current filters.'
              : tab === 'assigned_to_me'
              ? 'No tasks have been assigned to you by teammates yet.'
              : tab === 'assigned_by_me'
              ? 'You have not assigned any tasks to teammates yet.'
              : 'You have no personal tasks assigned only to yourself.'}
          </p>
          <div className="pt-1 flex justify-center">
            <Button variant="primary" size="sm" onClick={() => router.push('/task-board/create')} icon={<Plus className="w-4 h-4" />}>
              Create Task
            </Button>
          </div>
        </div>
      ) : (
        <div className="tb-table-card rounded-2xl border shadow-sm overflow-hidden">
          {/* Desktop / Tablet Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b text-[11px] font-bold uppercase tracking-wider text-[var(--tb-text-muted)]">
                  <th className="py-3.5 pl-4 pr-2 w-10">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all visible tasks"
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500 cursor-pointer align-middle"
                    />
                  </th>
                  <th className="py-3.5 px-4">Task</th>
                  <th className="py-3.5 px-4">Checklist</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Status</th>
                  {showAssignedByCol && <th className="py-3.5 px-4">Assigned By</th>}
                  {showAssignedToCol && <th className="py-3.5 px-4">Assigned To</th>}
                  <th className="py-3.5 px-5">Due Date</th>
                  {showDeleteCol && <th className="py-3.5 px-4 text-center">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--tb-divider)] text-sm">
                {paginatedTasks.map((task) => {
                  const effectiveStatus = getEffectiveTaskStatus(task, user?.id, isAdmin);
                  const dueDate = new Date(task.dueAt);
                  const dueSub = getDueSubLabel(dueDate, effectiveStatus);
                  const taskItems: any[] = task.items || [];
                  const visibleRowItems =
                    task.assignerId === user?.id || isAdmin
                      ? taskItems
                      : taskItems.filter((i) => i.assigneeId === user?.id || !i.assigneeId);
                  const completedCount = visibleRowItems.filter((i) => i.isCompleted).length;
                  const totalCount = visibleRowItems.length;
                  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
                  const taskAssignees: any[] = task.assignees?.length
                    ? task.assignees
                    : task.assignee
                    ? [task.assignee]
                    : [];
                  const assignerName = task.assigner?.name || 'Unknown';

                  const isCreator = task.assignerId === user?.id;
                  const isAssignedToUser =
                    task.assigneeId === user?.id ||
                    taskItems.some((i) => i.assigneeId === user?.id);
                  const hasOtherAssignee =
                    taskItems.some((i) => i.assigneeId && i.assigneeId !== user?.id) ||
                    Boolean(task.assigneeId && task.assigneeId !== user?.id);
                  const wsRelation =
                    !isCreator && isAssignedToUser
                      ? { label: 'Assigned to Me', cls: 'tb-rel-assigned-to-me' }
                      : isCreator && hasOtherAssignee
                      ? { label: 'Assigned by Me', cls: 'tb-rel-assigned-by-me' }
                      : isCreator
                      ? { label: 'My Task', cls: 'tb-rel-my-task' }
                      : { label: 'Teammates', cls: 'tb-rel-teammates' };

                  const isRowSelected = selectedTaskIds.includes(task.id);

                  return (
                    <tr
                      key={task.id}
                      onClick={() => router.push(`/task-board/${task.id}`)}
                      className={cn(
                        'cursor-pointer transition-colors',
                        isRowSelected && 'bg-[#EAF4FC]/70 dark:bg-blue-950/35'
                      )}
                    >
                      <td
                        className="py-3.5 pl-4 pr-2 w-10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isRowSelected}
                          onChange={() => toggleSelectTask(task.id)}
                          aria-label={`Select ${task.title}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500 cursor-pointer align-middle"
                        />
                      </td>
                      <td className="py-3.5 px-4 min-w-[200px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--tb-text-primary)] break-words">
                            {task.title}
                          </span>
                          {Number(task.unreadNotificationCount || 0) > 0 && (
                            <span
                              title={`${task.unreadNotificationCount} unread notification${task.unreadNotificationCount === 1 ? '' : 's'}`}
                              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold bg-rose-600 text-white shrink-0"
                            >
                              {task.unreadNotificationCount > 99 ? '99+' : task.unreadNotificationCount}
                            </span>
                          )}
                          {showAllWorkspace && (
                            <span
                              className={cn(
                                'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                                wsRelation.cls
                              )}
                            >
                              {wsRelation.label}
                            </span>
                          )}
                        </div>
                        {effectiveStatus === 'REASSIGNED' && task.lastReassignNote && (
                          <div className="text-xs text-rose-600 dark:text-rose-400 mt-0.5 line-clamp-1">
                            Note: {task.lastReassignNote}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="tb-progress-track w-16 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'tb-progress-fill h-full rounded-full transition-all',
                                pct === 100 && 'tb-progress-done'
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-[var(--tb-text-secondary)]">
                            {completedCount}/{totalCount}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <PrioritySelectPill
                          priority={task.priority}
                          canEdit={Boolean(isAdmin || (user?.id && task.assignerId === user.id))}
                          disabled={effectiveStatus !== 'TO_DO' || Boolean(task.isTimerRunning)}
                          onChange={async (next: TaskPriorityValue) => {
                            try {
                              await api.taskBoard.update(task.id, { priority: next });
                              await loadTasks();
                              addToast('Priority updated', 'success');
                            } catch (err: any) {
                              addToast(err?.message || 'Failed to update priority', 'error');
                            }
                          }}
                        />
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border',
                              STATUS_PILL_CLASSES[effectiveStatus] || STATUS_PILL_CLASSES.TO_DO
                            )}
                          >
                            {STATUS_LABELS[effectiveStatus] || effectiveStatus}
                          </span>
                          {task.reassignCount > 0 && (
                            <span
                              title={`Reassigned ${task.reassignCount} time${task.reassignCount === 1 ? '' : 's'}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                            >
                              <RotateCcw className="w-2.5 h-2.5" />
                              {task.reassignCount}x
                            </span>
                          )}
                        </div>
                      </td>

                      {showAssignedByCol && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="tb-avatar w-7 h-7 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                              {getInitials(assignerName)}
                            </span>
                            <span className="text-xs font-medium text-[var(--tb-text-primary)]">
                              {assignerName}
                            </span>
                          </div>
                        </td>
                      )}

                      {showAssignedToCol && (
                        <td
                          className="py-3.5 px-4 whitespace-nowrap"
                          title={taskAssignees.map((a) => a.name).join(', ')}
                        >
                          {taskAssignees.length === 0 ? (
                            <span className="text-xs text-[var(--tb-text-muted)]">Unassigned</span>
                          ) : (
                            <div className="flex items-center">
                              <div className="flex -space-x-2">
                                {taskAssignees.slice(0, 2).map((a) => (
                                  <span
                                    key={a.id}
                                    className="tb-avatar w-7 h-7 rounded-full text-[10px] font-bold inline-flex items-center justify-center ring-2 ring-white dark:ring-[#07172F]"
                                  >
                                    {getInitials(a.name)}
                                  </span>
                                ))}
                              </div>
                              {taskAssignees.length > 2 && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[var(--tb-tab-badge-idle-bg)] text-[var(--tb-tab-badge-idle-text)]">
                                  +{taskAssignees.length - 2}
                                </span>
                              )}
                              {taskAssignees.length === 1 && (
                                <span className="ml-2 text-xs font-medium text-[var(--tb-text-primary)]">
                                  {taskAssignees[0].name}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      )}

                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="text-xs font-medium text-[var(--tb-text-primary)] inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0 text-[var(--tb-text-muted)]" />
                          <span>{formatTaskDue(dueDate)}</span>
                        </div>
                        <div className={cn('text-[11px] mt-0.5', dueSub.className)}>{dueSub.text}</div>
                      </td>

                      {showDeleteCol && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-center">
                          {(isAdmin || task.assignerId === user?.id) &&
                          !(effectiveStatus === 'COMPLETED' && dueDate.getTime() < Date.now()) ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(task);
                              }}
                              className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60 dark:border-rose-800/60 text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                              title="Delete Task"
                            >
                              <Trash2 className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                              <span>Delete</span>
                            </button>
                          ) : (
                            <span className="text-xs text-[var(--tb-text-muted)]">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden divide-y-2 divide-[#7DA0CA]/70 dark:divide-slate-600/80">
            <div className="px-4 py-2.5 flex items-center justify-between bg-[var(--tb-elevated-bg)]">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--tb-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAllVisible}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500 cursor-pointer"
                />
                <span>Select all visible</span>
              </label>
            </div>
            {paginatedTasks.map((task) => {
              const effectiveStatus = getEffectiveTaskStatus(task, user?.id, isAdmin);
              const dueDate = new Date(task.dueAt);
              const dueSub = getDueSubLabel(dueDate, effectiveStatus);
              const taskItems: any[] = task.items || [];
              const visibleRowItems =
                task.assignerId === user?.id || isAdmin
                  ? taskItems
                  : taskItems.filter((i) => i.assigneeId === user?.id || !i.assigneeId);
              const completedCount = visibleRowItems.filter((i) => i.isCompleted).length;
              const totalCount = visibleRowItems.length;
              const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
              const taskAssignees: any[] = task.assignees?.length
                ? task.assignees
                : task.assignee
                ? [task.assignee]
                : [];
              const assignerName = task.assigner?.name || 'Unknown';

              const isCreator = task.assignerId === user?.id;
              const isAssignedToUser =
                task.assigneeId === user?.id ||
                taskItems.some((i) => i.assigneeId === user?.id);
              const hasOtherAssignee =
                taskItems.some((i) => i.assigneeId && i.assigneeId !== user?.id) ||
                Boolean(task.assigneeId && task.assigneeId !== user?.id);
              const wsRelation =
                !isCreator && isAssignedToUser
                  ? { label: 'Assigned to Me', cls: 'tb-rel-assigned-to-me' }
                  : isCreator && hasOtherAssignee
                  ? { label: 'Assigned by Me', cls: 'tb-rel-assigned-by-me' }
                  : isCreator
                  ? { label: 'My Task', cls: 'tb-rel-my-task' }
                  : { label: 'Teammates', cls: 'tb-rel-teammates' };

              const isRowSelected = selectedTaskIds.includes(task.id);

              return (
                <div
                  key={task.id}
                  onClick={() => router.push(`/task-board/${task.id}`)}
                  className={cn(
                    'p-4 space-y-3 cursor-pointer transition-colors',
                    isRowSelected && 'bg-[#EAF4FC]/70 dark:bg-blue-950/35'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isRowSelected}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelectTask(task.id)}
                        aria-label={`Select ${task.title}`}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-brand-600 focus:ring-brand-500 cursor-pointer shrink-0"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-sm text-[var(--tb-text-primary)] break-words">
                        {task.title}
                      </span>
                      {Number(task.unreadNotificationCount || 0) > 0 && (
                        <span
                          title={`${task.unreadNotificationCount} unread notification${task.unreadNotificationCount === 1 ? '' : 's'}`}
                          className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold bg-rose-600 text-white shrink-0"
                        >
                          {task.unreadNotificationCount > 99 ? '99+' : task.unreadNotificationCount}
                        </span>
                      )}
                      {showAllWorkspace && (
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                            wsRelation.cls
                          )}
                        >
                          {wsRelation.label}
                        </span>
                      )}
                    </div>
                    </div>
                    <PrioritySelectPill
                      priority={task.priority}
                      compact
                      canEdit={Boolean(isAdmin || (user?.id && task.assignerId === user.id))}
                      disabled={effectiveStatus !== 'TO_DO' || Boolean(task.isTimerRunning)}
                      onChange={async (next: TaskPriorityValue) => {
                        try {
                          await api.taskBoard.update(task.id, { priority: next });
                          await loadTasks();
                          addToast('Priority updated', 'success');
                        } catch (err: any) {
                          addToast(err?.message || 'Failed to update priority', 'error');
                        }
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                        STATUS_PILL_CLASSES[effectiveStatus] || STATUS_PILL_CLASSES.TO_DO
                      )}
                    >
                      {STATUS_LABELS[effectiveStatus] || effectiveStatus}
                    </span>
                    {task.reassignCount > 0 && (
                      <span
                        title={`Reassigned ${task.reassignCount} time${task.reassignCount === 1 ? '' : 's'}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        {task.reassignCount}x
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="tb-progress-track flex-1 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'tb-progress-fill h-full rounded-full transition-all',
                          pct === 100 && 'tb-progress-done'
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-[var(--tb-text-secondary)]">
                      {completedCount}/{totalCount}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                    {wsRelation.label === 'Assigned by Me' || (!showAssignedByCol && showAssignedToCol) ? (
                      <div
                        className="flex items-center gap-1.5 min-w-0"
                        title={taskAssignees.map((a) => a.name).join(', ')}
                      >
                        <div className="flex -space-x-1.5 shrink-0">
                          {taskAssignees.slice(0, 2).map((a) => (
                            <span
                              key={a.id}
                              className="tb-avatar w-6 h-6 rounded-full text-[10px] font-bold inline-flex items-center justify-center ring-2 ring-white dark:ring-[#07172F]"
                            >
                              {getInitials(a.name)}
                            </span>
                          ))}
                        </div>
                        <span className="text-[var(--tb-text-secondary)] truncate">
                          {taskAssignees.length > 0
                            ? taskAssignees.length === 1
                              ? taskAssignees[0].name
                              : `${taskAssignees[0].name} +${taskAssignees.length - 1}`
                            : 'Unassigned'}
                        </span>
                      </div>
                    ) : showAssignedByCol ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="tb-avatar w-6 h-6 rounded-full text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                          {getInitials(assignerName)}
                        </span>
                        <span className="text-[var(--tb-text-secondary)] truncate">{assignerName}</span>
                      </div>
                    ) : (
                      <span />
                    )}

                    <div className="text-right">
                      <div className="text-[11px] font-medium text-[var(--tb-text-primary)]">
                        {formatTaskDue(dueDate)}
                      </div>
                      <div className={cn('text-[10px]', dueSub.className)}>{dueSub.text}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-5 py-3 border-t border-[var(--tb-divider)] flex flex-wrap items-center justify-between gap-3 bg-[var(--tb-elevated-bg)]">
            <span className="text-xs font-medium text-[var(--tb-text-secondary)]">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredTasks.length)} of{' '}
              {filteredTasks.length} tasks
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
              <span className="text-xs font-bold text-[var(--tb-text-primary)] px-2 whitespace-nowrap">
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
        </div>
      )}

      <CreateTaskBoardModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={loadTasks}
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletingTask) setDeleteTarget(null);
        }}
        title="Delete Task"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Are you sure you want to delete{' '}
            <span className="font-bold text-[var(--text-primary)]">
              {deleteTarget?.title || 'this task'}
            </span>
            ? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={deletingTask}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deletingTask}
              icon={<Trash2 className="w-4 h-4" />}
              onClick={async () => {
                if (!deleteTarget) return;
                setDeletingTask(true);
                try {
                  await api.taskBoard.delete(deleteTarget.id);
                  addToast('Task deleted successfully', 'success');
                  setSelectedTaskIds((prev) => prev.filter((id) => id !== deleteTarget.id));
                  setDeleteTarget(null);
                  await loadTasks();
                } catch (err: any) {
                  addToast(err?.message || 'Failed to delete task', 'error');
                } finally {
                  setDeletingTask(false);
                }
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        title={`Share ${selectedTasks.length} ${selectedTasks.length === 1 ? 'task' : 'tasks'}`}
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words font-sans leading-relaxed">
            {whatsappShareMessage}
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              icon={<Share2 className="w-4 h-4" />}
              className="w-full sm:w-auto"
              onClick={() => {
                const url = `https://wa.me/?text=${encodeURIComponent(whatsappShareMessage)}`;
                window.open(url, '_blank', 'noopener,noreferrer');
                setShareModalOpen(false);
              }}
            >
              Send on WhatsApp
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
