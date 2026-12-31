'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { api } from '@/lib/api';
import { openProxiedDocument } from '@/lib/fileProxy';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BackButton } from '@/components/ui/BackButton';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { Modal } from '@/components/ui/Modal';
import { AssigneeWorkloadPicker } from '@/components/task-board/AssigneeWorkloadPicker';
import { Badge, PriorityBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Play,
  CheckCheck,
  RotateCcw,
  Trash2,
  Plus,
  Clock,
  AlertTriangle,
  Pencil,
  X,
  User as UserIcon,
  MessageSquareText,
  FileText,
  ImagePlus,
  Forward,
} from 'lucide-react';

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

const ALL_STATUSES = ['TO_DO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED'] as const;
const ASSIGNEE_STATUSES = ['TO_DO', 'IN_PROGRESS', 'REVIEW'] as const;

function formatTimerHHMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatHoursMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

function getLiveElapsedSeconds(timer: any, nowMs: number, syncedAtMs: number): number {
  const serverElapsed = Number(timer?.elapsedSeconds ?? timer?.accumulatedSeconds) || 0;
  if (timer?.isRunning) {
    return serverElapsed + Math.max(0, Math.floor((nowMs - syncedAtMs) / 1000));
  }
  return serverElapsed;
}

function getTimerColorClass(remainingSeconds: number): string {
  if (remainingSeconds < 0) {
    return 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
  }
  if (remainingSeconds <= 15 * 60) {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  }
  return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
}

export default function TaskBoardDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const router = useRouter();
  const { user, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { toast: addToast } = useToast();

  const [task, setTask] = useState<any>(null);
  const [assignees, setAssignees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [newItemText, setNewItemText] = useState('');
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [draftAddItems, setDraftAddItems] = useState<
    Array<{ localId: string; text: string; remark: string; assigneeId: string; dueTime?: string; hours?: string }>
  >([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [timerSyncedAtMs, setTimerSyncedAtMs] = useState<number>(() => Date.now());
  const [draftRemarkOpenId, setDraftRemarkOpenId] = useState<string | null>(null);
  const [draftEditId, setDraftEditId] = useState<string | null>(null);
  const [draftEditText, setDraftEditText] = useState('');
  const [draftEditRemark, setDraftEditRemark] = useState('');
  const [draftDeleteId, setDraftDeleteId] = useState<string | null>(null);
  const [showDraftErrors, setShowDraftErrors] = useState(false);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingItemText, setEditingItemText] = useState('');
  const [editingItemRemark, setEditingItemRemark] = useState('');
  const [editingItemAssigneeId, setEditingItemAssigneeId] = useState('');

  const [editPriority, setEditPriority] = useState('MEDIUM');
  const [editDueDate, setEditDueDate] = useState('');
  const [editDueTime, setEditDueTime] = useState('');
  const [editTaskHours, setEditTaskHours] = useState('');

  // Per-item or whole-task reassign modal
  const [reassignOpen, setReassignOpen] = useState(false);
  const [reassignTargetItem, setReassignTargetItem] = useState<any | null>(null);
  const [reassignNote, setReassignNote] = useState('');
  const [untickItemIds, setUntickItemIds] = useState<string[]>([]);
  const [reassignNewItems, setReassignNewItems] = useState<string[]>([]);
  const [reassignNewItemDraft, setReassignNewItemDraft] = useState('');
  const [reassignAssigneeId, setReassignAssigneeId] = useState('');
  const [reassignDueDate, setReassignDueDate] = useState('');
  const [reassignDueTime, setReassignDueTime] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<any | null>(null);

  // Mark Complete Confirmation Modal
  const [completeConfirmOpen, setCompleteConfirmOpen] = useState(false);
  const [completeTargetItem, setCompleteTargetItem] = useState<any | null>(null);

  // Submit Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSummary, setReportSummary] = useState('');
  const [reportImages, setReportImages] = useState<
    Array<{ fileUrl: string; fileName: string; fileSize: number; mimeType: string }>
  >([]);
  const [uploadingReportImg, setUploadingReportImg] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [editingReportId, setEditingReportId] = useState<string | null>(null);
  const [confirmDeleteReportId, setConfirmDeleteReportId] = useState<string | null>(null);
  const [deletingReport, setDeletingReport] = useState(false);

  // Forward Item Modal
  const [forwardOpen, setForwardOpen] = useState(false);
  const [forwardTargetItem, setForwardTargetItem] = useState<any | null>(null);
  const [forwardToUserId, setForwardToUserId] = useState('');
  const [forwardReason, setForwardReason] = useState('');

  const loadData = useCallback(async () => {
    if (!id || isSuperAdmin) return;
    try {
      const [t, assigneesRes] = await Promise.all([
        api.taskBoard.get(id),
        api.taskBoard.assignees(),
      ]);
      const syncNow = Date.now();
      setTimerSyncedAtMs(syncNow);
      setNowTick(syncNow);
      setTask(t);
      const members = Array.isArray(assigneesRes) ? assigneesRes : [];
      setAssignees(members);

      setEditPriority(t.priority);
      const localDue = new Date(t.dueAt);
      const yyyy = localDue.getFullYear();
      const mm = String(localDue.getMonth() + 1).padStart(2, '0');
      const dd = String(localDue.getDate()).padStart(2, '0');
      const hh = String(localDue.getHours()).padStart(2, '0');
      const min = String(localDue.getMinutes()).padStart(2, '0');
      setEditDueDate(`${yyyy}-${mm}-${dd}`);
      setEditDueTime(`${hh}:${min}`);
      const firstAllotted = (t.items || []).find((it: any) => Number(it.allottedMinutes) > 0)?.allottedMinutes;
      setEditTaskHours(firstAllotted ? String(Number((Number(firstAllotted) / 60).toFixed(2))) : '');
    } catch (err: any) {
      addToast(err?.message || 'Failed to load task', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, isSuperAdmin, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const userTimers: any[] = Array.isArray(task?.userTimers) ? task.userTimers : [];
  const hasRunningTimer = userTimers.some((tm) => tm.isRunning);
  useEffect(() => {
    if (!hasRunningTimer) return;
    setNowTick(Date.now());
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [hasRunningTimer]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: any) => {
      if (payload?.deleted && payload?.taskId === id) {
        router.replace('/task-board');
        return;
      }
      if (!payload?.taskId || payload.taskId === id) {
        loadData();
      }
    };
    socket.on('task_board_updated', handler);
    return () => {
      socket.off('task_board_updated', handler);
    };
  }, [socket, id, loadData]);

  const runUpdate = async (payload: any, successMsg?: string) => {
    setBusy(true);
    try {
      const updated = await api.taskBoard.update(id, payload);
      const syncNow = Date.now();
      setTimerSyncedAtMs(syncNow);
      setNowTick(syncNow);
      setTask((prev: any) => ({ ...prev, ...updated }));
      await loadData();
      if (successMsg) addToast(successMsg, 'success');
      return true;
    } catch (err: any) {
      addToast(err?.message || 'Update failed', 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openReassignModal = (item?: any) => {
    setReassignTargetItem(item || null);
    setReassignNote('');
    setUntickItemIds([]);
    setReassignNewItems([]);
    setReassignNewItemDraft('');
    setReassignAssigneeId(item ? item.assigneeId || task.assigneeId : task.assigneeId);
    setReassignDueDate('');
    setReassignDueTime('');
    setReassignOpen(true);
  };

  const handleConfirmReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    let dueAtIso: string | undefined;

    if (reassignDueDate || reassignDueTime) {
      if (!reassignDueDate || !reassignDueTime) {
        addToast('Please provide both new due date and time', 'error');
        return;
      }
      const d = new Date(`${reassignDueDate}T${reassignDueTime}`);
      if (isNaN(d.getTime()) || d.getTime() <= Date.now()) {
        addToast('New due date and time must be in the future', 'error');
        return;
      }
      dueAtIso = d.toISOString();
    } else {
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 0, 0);
      if (todayEnd.getTime() <= Date.now()) {
        todayEnd.setTime(Date.now() + 30 * 60 * 1000);
      }
      dueAtIso = todayEnd.toISOString();
    }

    if (reassignTargetItem) {
      const ok = await runUpdate(
        {
          itemAction: {
            itemId: reassignTargetItem.id,
            action: 'REASSIGN',
            note: reassignNote,
            assigneeId: reassignAssigneeId,
            ...(dueAtIso ? { dueAt: dueAtIso } : {}),
          },
        },
        'Item reassigned'
      );
      if (ok) setReassignOpen(false);
      return;
    }

    const ok = await runUpdate(
      {
        action: 'REASSIGN',
        note: reassignNote,
        untickItemIds,
        newItems: reassignNewItems,
        assigneeId: reassignAssigneeId,
        ...(dueAtIso ? { dueAt: dueAtIso } : {}),
      },
      'Task reassigned'
    );
    if (ok) setReassignOpen(false);
  };

  const handleDeleteTask = async () => {
    setBusy(true);
    try {
      await api.taskBoard.delete(id);
      addToast('Task deleted', 'success');
      router.push('/task-board');
    } catch (err: any) {
      addToast(err?.message || 'Failed to delete task', 'error');
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 w-full">
        <div className="h-64 bg-slate-900/60 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto">
        <Card className="p-8 text-center space-y-3">
          <p className="text-[var(--text-secondary)]">Task not found or access denied.</p>
          <Button variant="secondary" size="sm" onClick={() => router.push('/task-board')}>
            Back to Task Board
          </Button>
        </Card>
      </div>
    );
  }

  const items = task.items || [];
  const isAssigner = task.assignerId === user?.id;
  const isAssignee =
    task.assigneeId === user?.id || items.some((it: any) => it.assigneeId === user?.id);
  const myItems = items.filter(
    (it: any) => it.assigneeId === user?.id || (!it.assigneeId && task.assigneeId === user?.id)
  );
  // Assignees only see their own assigned items; Creator sees all items
  const visibleItems = isAssigner ? items : myItems;
  const allMyItemsDone = myItems.length > 0 && myItems.every((it: any) => it.isCompleted);
  const allMyItemsSubmitted = myItems.length > 0 && myItems.every((it: any) => it.status === 'COMPLETED');
  const pendingApproveCount = items.filter(
    (it: any) => (it.status === 'REVIEW' || it.status === 'COMPLETED') && !it.approvedAt
  ).length;
  const effectiveStatus = (() => {
    if (isAssigner) {
      if (items.length === 0 || task.manualStatusSetById) return task.status;
      const statuses = items.map((it: any) => {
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
  })();
  const isPastDue = new Date(task.dueAt).getTime() <= Date.now();
  const isTaskLocked = effectiveStatus === 'COMPLETED';
  const allItemsApproved = items.length > 0 && items.every((it: any) => Boolean(it.approvedAt));
  const isFinalizedLocked = isPastDue && effectiveStatus === 'COMPLETED' && allItemsApproved;
  const statusOptions = isAssigner ? ALL_STATUSES : ASSIGNEE_STATUSES;
  const taskAssignees: any[] = task.assignees?.length ? task.assignees : task.assignee ? [task.assignee] : [];
  const visibleAssignees = isAssigner
    ? taskAssignees
    : taskAssignees.filter((a) => a.id === user?.id);

  return (
    <div className="tb-scope space-y-6 w-full">
      {isAssigner && !isFinalizedLocked && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            onClick={() => setDeleteOpen(true)}
            icon={<Trash2 className="w-4 h-4" />}
          >
            Delete Task
          </Button>
        </div>
      )}

      <Card className="p-5 sm:p-6 space-y-5 min-h-[calc(100dvh-11rem)]">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BackButton
                onClick={() => router.push('/task-board')}
                title="Back to Task Board"
                ariaLabel="Back to Task Board"
                iconOnly
              />
              <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] break-words min-w-0">
                {task.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <PriorityBadge priority={task.priority} />
              <Badge variant={STATUS_VARIANTS[effectiveStatus] || 'slate'} size="sm">
                {STATUS_LABELS[effectiveStatus] || effectiveStatus}
              </Badge>
              {task.reassignCount > 0 && (
                <Badge variant="danger" size="sm">
                  Reassigned {task.reassignCount}x
                </Badge>
              )}
              {isPastDue && effectiveStatus !== 'COMPLETED' && (
                <Badge variant="danger" size="sm" className="gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Overdue
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[var(--text-secondary)] pt-1">
              <span>
                Assigner: <strong className="text-[var(--text-primary)]">{task.assigner?.name}</strong>
              </span>
              <span>
                {isAssigner ? 'Assignees' : 'Assignee'}:{' '}
                <strong className="text-[var(--text-primary)]">
                  {visibleAssignees.map((a) => a.name).join(', ') || 'Unassigned'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-4 h-4 text-[var(--text-muted)]" />
                Due:{' '}
                <strong className="text-[var(--text-primary)]">
                  {new Date(task.dueAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {!(
                    (task.items || []).some((it: any) => Number(it.allottedMinutes) > 0) ||
                    userTimers.some((tm) => Number(tm.allottedMinutes) > 0)
                  ) && (
                    <>
                      {' '}
                      •{' '}
                      {new Date(task.dueAt).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })}
                    </>
                  )}
                </strong>
              </span>
            </div>
            {isAssigner && userTimers.some((tm) => Number(tm.allottedMinutes) > 0 || tm.isRunning || Number(tm.elapsedSeconds) > 0 || tm.startedAt) && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {userTimers
                  .filter((tm) => Number(tm.allottedMinutes) > 0 || tm.isRunning || Number(tm.elapsedSeconds) > 0 || tm.startedAt)
                  .map((tm) => {
                    const elapsed = getLiveElapsedSeconds(tm, nowTick, timerSyncedAtMs);
                    const hasAllotted = Number(tm.allottedMinutes) > 0;
                    if (!hasAllotted) {
                      const takenStr = tm.isRunning
                        ? formatTimerHHMMSS(elapsed)
                        : formatHoursMinutes(Math.floor(elapsed / 60)) || formatTimerHHMMSS(elapsed);
                      return (
                        <span
                          key={tm.userId}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium tabular-nums border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {tm.userName}: {takenStr}{tm.isRunning ? ' - Running' : tm.allDone ? ' - Recorded' : ''}
                          </span>
                        </span>
                      );
                    }
                    const allottedSecs = Number(tm.allottedMinutes) * 60;
                    const remaining = allottedSecs - elapsed;
                    const takenStr = tm.isRunning
                      ? formatTimerHHMMSS(elapsed)
                      : formatHoursMinutes(Math.floor(elapsed / 60));
                    const allottedStr = formatHoursMinutes(tm.allottedMinutes);
                    const statusLabel = tm.allDone
                      ? tm.result === 'BEFORE_DUE'
                        ? 'Before due'
                        : tm.result === 'DUE'
                        ? 'Due'
                        : 'Overdue'
                      : tm.isRunning
                      ? 'Running'
                      : 'Not started';
                    return (
                      <span
                        key={tm.userId}
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium tabular-nums',
                          tm.allDone || tm.isRunning
                            ? getTimerColorClass(remaining)
                            : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                        )}
                      >
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {tm.userName}: {takenStr} / {allottedStr} - {statusLabel}
                        </span>
                      </span>
                    );
                  })}
              </div>
            )}
          </div>

          {(isAssigner || isAssignee) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(() => {
                const myTimer = userTimers.find((tm) => tm.userId === user?.id);
                if (!isAssignee || !myTimer) return null;
                const elapsed = getLiveElapsedSeconds(myTimer, nowTick, timerSyncedAtMs);
                const allottedMins = Number(myTimer.allottedMinutes);
                if (allottedMins <= 0) {
                  if (!myTimer.isRunning && elapsed <= 0 && !myTimer.startedAt) return null;
                  return (
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold tabular-nums border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
                      title="Recorded task duration"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Duration: {formatTimerHHMMSS(elapsed)}</span>
                    </span>
                  );
                }
                const allottedSecs = allottedMins * 60;
                const remaining = allottedSecs - elapsed;
                return (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold tabular-nums',
                      getTimerColorClass(remaining)
                    )}
                    title={`Allotted time: ${formatHoursMinutes(myTimer.allottedMinutes)}`}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {formatTimerHHMMSS(elapsed)} / {formatTimerHHMMSS(allottedSecs)}
                    </span>
                  </span>
                );
              })()}
              {isAssignee && effectiveStatus !== 'COMPLETED' && !allMyItemsSubmitted && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy || myItems.some((it: any) => it.status === 'TO_DO')}
                  title={
                    myItems.some((it: any) => it.status === 'TO_DO')
                      ? 'Click Start My Items first before submitting a report'
                      : undefined
                  }
                  onClick={() => {
                    if (myItems.some((it: any) => it.status === 'TO_DO')) return;
                    setEditingReportId(null);
                    setReportSummary('');
                    setReportImages([]);
                    setReportOpen(true);
                  }}
                  icon={<FileText className="w-4 h-4" />}
                >
                  Submit Report
                </Button>
              )}

              {isAssignee && myItems.some((it: any) => it.status === 'TO_DO') && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => runUpdate({ action: 'START' }, 'Started your items')}
                  icon={<Play className="w-4 h-4" />}
                >
                  Start My Items
                </Button>
              )}

              {isAssignee &&
                myItems.some((it: any) => it.status !== 'COMPLETED') && (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busy || !allMyItemsDone}
                    onClick={() => {
                      setCompleteTargetItem(null);
                      setCompleteConfirmOpen(true);
                    }}
                    icon={<CheckCheck className="w-4 h-4" />}
                  >
                    Mark My Items Complete
                  </Button>
                )}

              <div
                className="w-40"
                title="Status updates automatically based on task progress"
              >
                <Select
                  value={effectiveStatus}
                  disabled
                  onChange={() => {}}
                  options={[
                    ...(effectiveStatus === 'REASSIGNED' && !(statusOptions as readonly string[]).includes('REASSIGNED')
                      ? [{ label: STATUS_LABELS.REASSIGNED, value: 'REASSIGNED' }]
                      : []),
                    ...(effectiveStatus === 'COMPLETED' && !(statusOptions as readonly string[]).includes('COMPLETED')
                      ? [{ label: STATUS_LABELS.COMPLETED, value: 'COMPLETED' }]
                      : []),
                    ...statusOptions.map((st) => ({
                      label: STATUS_LABELS[st],
                      value: st,
                    })),
                  ]}
                />
              </div>
            </div>
          )}
        </div>

        {/* Checklist Items */}
        <div className="space-y-3 pt-3 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              {isAssigner ? 'Task List Items' : 'My Assigned Items'}
            </h2>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--text-secondary)]">
                {visibleItems.filter((i: any) => i.isCompleted).length}/{visibleItems.length} completed
              </span>
              {isAssigner && !isFinalizedLocked && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setNewItemText('');
                    setDraftAddItems([]);
                    setDraftRemarkOpenId(null);
                    setDraftEditId(null);
                    setDraftDeleteId(null);
                    setShowDraftErrors(false);
                    setAddItemOpen(true);
                  }}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add Item
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {visibleItems.map((item: any) => {
              const isItemOwner =
                item.assigneeId === user?.id || (!item.assigneeId && task.assigneeId === user?.id);
              const itemStatus = item.status || (item.isCompleted ? 'COMPLETED' : 'TO_DO');
              const itemRemark = item.remark || item.description || '';

              return (
                <div
                  key={item.id}
                  className={cn(
                    'flex flex-col gap-2 px-3.5 py-3 rounded-xl border',
                    item.isHighlighted && !item.isCompleted
                      ? 'border-[#F59E0B] bg-[#FFFBEB] dark:border-[#D97706]/60 dark:bg-[#451A03]/40'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)]'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <button
                        type="button"
                        disabled={
                          !isItemOwner ||
                          itemStatus === 'TO_DO' ||
                          itemStatus === 'COMPLETED' ||
                          busy
                        }
                        title={
                          !isItemOwner
                            ? `Only ${item.assignee?.name || 'this item’s assignee'} can tick this item`
                            : itemStatus === 'TO_DO'
                            ? 'Click Start My Items before checking off this item'
                            : itemStatus === 'COMPLETED'
                            ? 'Completed items are locked'
                            : 'Toggle completion'
                        }
                        onClick={() => runUpdate({ toggleItemId: item.id })}
                        className={cn(
                          'shrink-0 mt-0.5',
                          (!isItemOwner ||
                            itemStatus === 'TO_DO' ||
                            itemStatus === 'COMPLETED') &&
                            'opacity-60 cursor-not-allowed'
                        )}
                      >
                        {item.isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                        ) : (
                          <Circle
                            className={cn(
                              'w-5 h-5',
                              item.isHighlighted ? 'text-amber-500' : 'text-[var(--text-muted)]'
                            )}
                          />
                        )}
                      </button>

                      {editingItemId === item.id ? (
                        <div className="flex-1 space-y-2">
                          <Input
                            value={editingItemText}
                            onChange={(e) => setEditingItemText(e.target.value)}
                            placeholder="Item title..."
                          />
                          <Textarea
                            rows={2}
                            value={editingItemRemark}
                            onChange={(e) => setEditingItemRemark(e.target.value)}
                            placeholder="Optional remark..."
                          />
                          <AssigneeWorkloadPicker
                            value={editingItemAssigneeId}
                            members={assignees}
                            onChange={setEditingItemAssigneeId}
                            className="w-full max-w-full sm:max-w-full"
                          />
                          <div className="flex items-center gap-2 justify-end">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => setEditingItemId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={async () => {
                                const ok = await runUpdate({
                                  editItem: {
                                    id: item.id,
                                    text: editingItemText,
                                    remark: editingItemRemark,
                                    assigneeId: editingItemAssigneeId,
                                  },
                                });
                                if (ok) setEditingItemId(null);
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                'text-sm font-semibold break-words',
                                item.isCompleted
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'text-[var(--text-primary)]'
                              )}
                            >
                              {item.text}
                            </span>
                            {Array.isArray(item.forwardHistory) && item.forwardHistory.length > 0 && (
                              <span className="inline-flex flex-wrap items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]">
                                {(() => {
                                  const assignerName = task.assigner?.name || '';
                                  const firstFrom = item.forwardHistory[0]?.fromName || '';
                                  const chain: string[] = [];
                                  if (assignerName) chain.push(assignerName);
                                  if (firstFrom && firstFrom !== assignerName) chain.push(firstFrom);
                                  for (const fh of item.forwardHistory) {
                                    if (fh?.toName && chain[chain.length - 1] !== fh.toName) {
                                      chain.push(fh.toName);
                                    }
                                  }
                                  return chain.join(' → ');
                                })()}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {editingItemId !== item.id && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--text-primary)]">
                          <UserIcon className="w-3 h-3 text-[var(--text-muted)]" />
                          {item.assignee?.name || 'Unassigned'}
                        </span>
                        {Number(item.allottedMinutes) > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[11px] font-medium text-[var(--text-secondary)]">
                            <Clock className="w-3 h-3 text-[var(--text-muted)]" />
                            {formatHoursMinutes(item.allottedMinutes)}
                          </span>
                        )}

                        <Badge variant={STATUS_VARIANTS[itemStatus] || 'slate'} size="sm">
                          {STATUS_LABELS[itemStatus] || itemStatus}
                        </Badge>
                        {item.reassignNote && itemStatus !== 'REASSIGNED' && (
                          <Badge variant="danger" size="sm" className="gap-1">
                            <RotateCcw className="w-2.5 h-2.5" />
                            Reassigned
                          </Badge>
                        )}

                        {isItemOwner && itemStatus === 'TO_DO' && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              setForwardTargetItem(item);
                              const eligible = assignees.filter(
                                (m) => m.id !== user?.id && m.id !== task.assignerId
                              );
                              setForwardToUserId(eligible[0]?.id || '');
                              setForwardReason('');
                              setForwardOpen(true);
                            }}
                            icon={<Forward className="w-3.5 h-3.5" />}
                          >
                            Forward
                          </Button>
                        )}
                        {isAssigner && (itemStatus === 'REVIEW' || itemStatus === 'COMPLETED') && !item.approvedAt && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => runUpdate({ itemAction: { itemId: item.id, action: 'APPROVE' } }, 'Item approved')}
                            icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          >
                            Approve
                          </Button>
                        )}
                        {item.approvedAt && (
                          <Badge variant="success" size="sm" className="gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            Approved
                          </Badge>
                        )}

                        {isAssigner && !isFinalizedLocked && (
                          <>
                            {(item.isCompleted || itemStatus === 'REVIEW' || itemStatus === 'COMPLETED') && (!isTaskLocked || !item.approvedAt) && (
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                disabled={busy}
                                onClick={() => openReassignModal(item)}
                                icon={<RotateCcw className="w-3.5 h-3.5" />}
                              >
                                Reassign
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItemId(item.id);
                                setEditingItemText(item.text);
                                setEditingItemRemark(itemRemark);
                                setEditingItemAssigneeId(item.assigneeId || task.assigneeId || '');
                              }}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-brand-500 hover:bg-[var(--surface-hover)]"
                              aria-label="Edit item"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteItem(item)}
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-[var(--surface-hover)]"
                              aria-label="Delete item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Separate prominent Reassign Note block under the reassigned checklist item */}
                  {editingItemId !== item.id && item.reassignNote && itemStatus !== 'COMPLETED' && (
                    <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#3B1418] px-3 py-2 text-xs text-[#991B1B] dark:text-[#FECACA] flex items-start gap-2">
                      <RotateCcw className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold">Reassign Note: </span>
                        <span className="break-words whitespace-pre-wrap">{item.reassignNote}</span>
                      </div>
                    </div>
                  )}

                  {/* Separate prominent Remark block under the checklist item */}
                  {editingItemId !== item.id && itemRemark && (
                    <div className="rounded-lg border border-sky-200 dark:border-sky-800/60 bg-sky-50/90 dark:bg-sky-950/40 px-3 py-2 text-xs text-[var(--text-primary)] flex items-start gap-2">
                      <MessageSquareText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-sky-800 dark:text-sky-300">Remark: </span>
                        <span className="break-words whitespace-pre-wrap">{itemRemark}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Assigner Settings */}
        {isAssigner && !isFinalizedLocked && (
          <div className="space-y-3 pt-4 border-t border-[var(--border)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Task Settings (Assigner)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
              <div className="min-w-0">
                <Select
                  menuPlacement="top"
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value)}
                  options={[
                    { label: 'Low', value: 'LOW' },
                    { label: 'Medium', value: 'MEDIUM' },
                    { label: 'High', value: 'HIGH' },
                    { label: 'Urgent', value: 'URGENT' },
                  ]}
                />
              </div>

              <div className="min-w-0">
                <DatePicker
                  value={editDueDate}
                  onChange={setEditDueDate}
                  min={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`}
                />
              </div>

              {(() => {
                const nowLocalStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
                const isEditDueFuture = Boolean(editDueDate && editDueDate > nowLocalStr);
                if (isEditDueFuture) {
                  return (
                    <div className="min-w-0">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="Hours (optional)"
                        aria-label="Task hours (optional)"
                        value={editTaskHours}
                        onChange={(e) => {
                          let val = e.target.value.replace(/[^0-9.]/g, '');
                          const parts = val.split('.');
                          if (parts.length > 2) {
                            val = `${parts[0]}.${parts.slice(1).join('')}`;
                          }
                          const num = parseFloat(val);
                          if (Number.isFinite(num) && num > 12) {
                            val = '12';
                          }
                          setEditTaskHours(val);
                        }}
                        onBlur={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) return;
                          const validFormat = /^\d+(\.\d{1,2})?$/.test(raw);
                          const num = parseFloat(raw);
                          const dec = raw.includes('.') ? raw.split('.')[1].padEnd(2, '0') : '00';
                          const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
                          if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
                            addToast('Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.', 'error');
                          }
                        }}
                        className="w-full h-[42px] px-3.5 text-sm rounded-xl bg-white/85 dark:bg-[#021024]/70 border border-slate-300 dark:border-slate-700/80 text-[#021024] dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 shadow-sm"
                      />
                    </div>
                  );
                }
                return (
                  <div className="min-w-0">
                    <TimePicker
                      hoursOnly
                      disablePastTimes={!editDueDate || editDueDate <= nowLocalStr}
                      value={editDueTime}
                      onChange={setEditDueTime}
                    />
                  </div>
                );
              })()}

              <div className="min-w-0">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  className="w-full h-[42px]"
                  onClick={() => {
                    const nowLocalStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
                    if (editDueDate && editDueDate < nowLocalStr) {
                      addToast('Due date cannot be in the past', 'error');
                      return;
                    }
                    const isEditDueFuture = Boolean(editDueDate && editDueDate > nowLocalStr);
                    let allottedMinutesToSave: number | null = null;
                    if (isEditDueFuture && editTaskHours.trim()) {
                      const raw = editTaskHours.trim();
                      const validFormat = /^\d+(\.\d{1,2})?$/.test(raw);
                      const parsed = parseFloat(raw);
                      const dec = raw.includes('.') ? raw.split('.')[1].padEnd(2, '0') : '00';
                      const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
                      if (!validFormat || !Number.isFinite(parsed) || parsed <= 0 || parsed > 12 || !validQuarter) {
                        addToast('Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.', 'error');
                        return;
                      }
                      allottedMinutesToSave = Math.min(720, Math.round(parsed * 60));
                    }
                    const timeToSave = !isEditDueFuture ? editDueTime || '23:59' : '23:59';
                    const localDue = new Date(`${editDueDate}T${timeToSave}`);
                    if (!isEditDueFuture && editDueDate === nowLocalStr && editDueTime && !isNaN(localDue.getTime()) && localDue.getTime() <= Date.now()) {
                      addToast('Due time must be in the future', 'error');
                      return;
                    }
                    runUpdate(
                      {
                        priority: editPriority,
                        ...(editDueDate && !isNaN(localDue.getTime())
                          ? { dueAt: localDue.toISOString() }
                          : {}),
                        allottedMinutes: isEditDueFuture ? allottedMinutesToSave : null,
                      },
                      'Task settings updated'
                    );
                  }}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        )}
        {/* Submitted Reports */}
        {(task.reports || []).length > 0 && (
          <div className="space-y-3 pt-4 border-t border-[var(--border)]">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-500" />
              <h2 className="text-base font-bold text-[var(--text-primary)]">Submitted Reports</h2>
            </div>
            <div className="space-y-2.5">
              {(task.reports || []).map((rep: any) => {
                const imgs = Array.isArray(rep.attachments) ? rep.attachments : [];
                const canModifyReport = !isFinalizedLocked && rep.submitterId === user?.id && task.status !== 'COMPLETED';
                const isConfirmingDelete = confirmDeleteReportId === rep.id;
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[var(--text-primary)]">
                        {rep.submitter?.name || 'Teammate'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--text-secondary)]">
                          {new Date(rep.createdAt).toLocaleString()}
                        </span>
                        {canModifyReport && !isConfirmingDelete && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingReportId(rep.id);
                                setReportSummary(rep.summary || '');
                                setReportImages(
                                  imgs.map((a: any) => ({
                                    fileUrl: a.fileUrl,
                                    fileName: a.fileName || 'Attachment',
                                    fileSize: Number(a.fileSize || 0),
                                    mimeType: a.mimeType || '',
                                  }))
                                );
                                setReportOpen(true);
                              }}
                              className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                              title="Edit report"
                              aria-label="Edit report"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteReportId(rep.id)}
                              className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
                              title="Delete report"
                              aria-label="Delete report"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {isConfirmingDelete && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#3B1418] px-3 py-2 text-xs">
                        <span className="font-medium text-[#991B1B] dark:text-[#FECACA]">
                          Delete this report? This cannot be undone.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deletingReport}
                            onClick={() => setConfirmDeleteReportId(null)}
                            className="px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] font-medium disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={deletingReport}
                            onClick={async () => {
                              setDeletingReport(true);
                              try {
                                await api.taskBoard.deleteReport(id, rep.id);
                                addToast('Report deleted', 'success');
                                setConfirmDeleteReportId(null);
                                await loadData();
                              } catch (err: any) {
                                addToast(err?.message || 'Failed to delete report', 'error');
                              } finally {
                                setDeletingReport(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white font-semibold disabled:opacity-60"
                          >
                            <Trash2 className="w-3 h-3" />
                            {deletingReport ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                    <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words">
                      {rep.summary}
                    </p>
                    {imgs.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {imgs.map((img: any, idx: number) => {
                          const isImg =
                            img.mimeType?.startsWith('image/') ||
                            /\.(png|jpe?g|gif|webp|svg)$/i.test(img.fileName || '');
                          if (isImg) {
                            return (
                              <a
                                key={idx}
                                href={img.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block w-20 h-20 rounded-lg overflow-hidden border border-[var(--border)] hover:opacity-90 transition"
                                title={img.fileName || 'View image'}
                              >
                                <img
                                  src={img.fileUrl}
                                  alt={img.fileName || 'Report attachment'}
                                  className="w-full h-full object-cover"
                                />
                              </a>
                            );
                          }
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() =>
                                openProxiedDocument(
                                  img.fileUrl,
                                  img.fileName || 'Document.pdf',
                                  img.mimeType
                                ).catch((err: any) =>
                                  addToast(err?.message || 'Failed to open document', 'error')
                                )
                              }
                              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-xs font-semibold text-[var(--text-primary)] transition cursor-pointer"
                              title={img.fileName || 'Open document'}
                            >
                              <FileText className="w-4 h-4 text-rose-500 shrink-0" />
                              <span className="max-w-[180px] truncate">{img.fileName || 'Document'}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Add Checklist Item Modal (same builder as Create Task) */}
      <Modal
        isOpen={addItemOpen}
        onClose={() => setAddItemOpen(false)}
        title="Add Checklist Items"
        maxWidth="xl"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setShowDraftErrors(true);
            if (draftAddItems.length === 0) {
              addToast('Please add at least one checklist item', 'error');
              return;
            }
            if (draftAddItems.some((it) => !it.text.trim() || !it.assigneeId)) {
              addToast('Every item needs text and an assignee', 'error');
              return;
            }
            const taskDueLocal = task?.dueAt ? new Date(task.dueAt) : null;
            const nowLocal = new Date();
            const isTaskDueToday = Boolean(
              taskDueLocal &&
                taskDueLocal.getFullYear() === nowLocal.getFullYear() &&
                taskDueLocal.getMonth() === nowLocal.getMonth() &&
                taskDueLocal.getDate() === nowLocal.getDate()
            );
            const isTaskDueFuture = Boolean(
              taskDueLocal &&
                new Date(taskDueLocal.getFullYear(), taskDueLocal.getMonth(), taskDueLocal.getDate()).getTime() >
                  new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate()).getTime()
            );
            if (isTaskDueFuture) {
              for (const it of draftAddItems) {
                const rawH = (it.hours || '').trim();
                if (rawH) {
                  const validFormat = /^\d+(\.\d{1,2})?$/.test(rawH);
                  const num = parseFloat(rawH);
                  const dec = rawH.includes('.') ? rawH.split('.')[1].padEnd(2, '0') : '00';
                  const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
                  if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
                    addToast('Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.', 'error');
                    return;
                  }
                }
              }
            }
            if (isTaskDueFuture) {
              for (const it of draftAddItems) {
                const rawH = (it.hours || '').trim();
                if (rawH) {
                  const validFormat = /^\d+(\.\d{1,2})?$/.test(rawH);
                  const num = parseFloat(rawH);
                  const dec = rawH.includes('.') ? rawH.split('.')[1].padEnd(2, '0') : '00';
                  const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
                  if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
                    addToast('Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.', 'error');
                    return;
                  }
                }
              }
            }
            setBusy(true);
            try {
              const dueDatePrefix = taskDueLocal
                ? `${taskDueLocal.getFullYear()}-${String(taskDueLocal.getMonth() + 1).padStart(2, '0')}-${String(taskDueLocal.getDate()).padStart(2, '0')}`
                : '';
              for (const it of draftAddItems) {
                const parsedHours = parseFloat((it.hours || '').trim());
                const allottedMinutes =
                  isTaskDueFuture && Number.isFinite(parsedHours) && parsedHours > 0
                    ? Math.min(720, Math.round(parsedHours * 60))
                    : undefined;
                await api.taskBoard.update(id, {
                  addItem: {
                    text: it.text.trim(),
                    remark: it.remark.trim() || undefined,
                    assigneeId: it.assigneeId,
                    ...(isTaskDueToday && it.dueTime && dueDatePrefix
                      ? { dueAt: new Date(`${dueDatePrefix}T${it.dueTime}`).toISOString() }
                      : {}),
                    ...(allottedMinutes && allottedMinutes > 0 ? { allottedMinutes } : {}),
                  },
                });
              }
              await loadData();
              addToast(`${draftAddItems.length} item(s) added`, 'success');
              setAddItemOpen(false);
            } catch (err: any) {
              addToast(err?.message || 'Failed to add items', 'error');
            } finally {
              setBusy(false);
            }
          }}
          className="flex flex-col max-h-[78dvh]"
        >
          <div className="space-y-3 overflow-y-auto p-1 flex-1 min-h-0">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Task Checklist Items *
              </label>
              <div className="flex gap-2">
                <div className="flex-1 min-w-0">
                  <Input
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const trimmed = newItemText.trim();
                        if (!trimmed) return;
                        setDraftAddItems((prev) => [
                          ...prev,
                          {
                            localId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            text: trimmed,
                            remark: '',
                            assigneeId: '',
                          },
                        ]);
                        setNewItemText('');
                      }
                    }}
                    placeholder={
                      task.status === 'REVIEW' || task.status === 'COMPLETED'
                        ? 'New items added here start as Reassigned...'
                        : 'e.g. Login page design'
                    }
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    const trimmed = newItemText.trim();
                    if (!trimmed) return;
                    setDraftAddItems((prev) => [
                      ...prev,
                      {
                        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        text: trimmed,
                        remark: '',
                        assigneeId: '',
                      },
                    ]);
                    setNewItemText('');
                  }}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add
                </Button>
              </div>
            </div>

            {draftAddItems.length > 0 && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {draftAddItems.map((it) => {
                  const isEditing = draftEditId === it.localId;
                  const isRemarkOpen = draftRemarkOpenId === it.localId;
                  const hasRemark = Boolean(it.remark.trim());
                  const missingText = showDraftErrors && !it.text.trim();
                  const missingAssignee = showDraftErrors && !it.assigneeId;

                  return (
                    <div
                      key={it.localId}
                      className={cn(
                        'rounded-xl border p-3 space-y-2 bg-[var(--surface-elevated)]',
                        missingText || missingAssignee ? 'border-rose-500/60' : 'border-[var(--border)]'
                      )}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <Input
                            value={draftEditText}
                            onChange={(e) => setDraftEditText(e.target.value)}
                            placeholder="Checklist item text..."
                          />
                          <Textarea
                            rows={2}
                            value={draftEditRemark}
                            onChange={(e) => setDraftEditRemark(e.target.value)}
                            placeholder="Optional remark..."
                          />
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" size="sm" onClick={() => setDraftEditId(null)}>
                              Cancel
                            </Button>
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                if (!draftEditText.trim()) return;
                                setDraftAddItems((prev) =>
                                  prev.map((x) =>
                                    x.localId === it.localId
                                      ? { ...x, text: draftEditText.trim(), remark: draftEditRemark.trim() }
                                      : x
                                  )
                                );
                                setDraftEditId(null);
                              }}
                            >
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex items-start gap-2.5 flex-1 min-w-0">
                              <input
                                type="checkbox"
                                disabled
                                checked={false}
                                className="mt-1 h-4 w-4 rounded border-[var(--border)] opacity-50 cursor-not-allowed shrink-0"
                              />
                              <span className="text-sm font-medium text-[var(--text-primary)] break-words">
                                {it.text}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {(() => {
                                const td = task?.dueAt ? new Date(task.dueAt) : null;
                                const nl = new Date();
                                const dueToday = Boolean(
                                  td &&
                                    td.getFullYear() === nl.getFullYear() &&
                                    td.getMonth() === nl.getMonth() &&
                                    td.getDate() === nl.getDate()
                                );
                                const dueFuture = Boolean(
                                  td &&
                                    new Date(td.getFullYear(), td.getMonth(), td.getDate()).getTime() >
                                      new Date(nl.getFullYear(), nl.getMonth(), nl.getDate()).getTime()
                                );
                                if (dueToday) {
                                  return (
                                    <div className="w-[172px]">
                                      <TimePicker
                                        size="sm"
                                        hoursOnly
                                        disablePastTimes={dueToday}
                                        placeholder="Due time..."
                                        value={it.dueTime || ''}
                                        onChange={(tVal) =>
                                          setDraftAddItems((prev) =>
                                            prev.map((x) =>
                                              x.localId === it.localId ? { ...x, dueTime: tVal } : x
                                            )
                                          )
                                        }
                                      />
                                    </div>
                                  );
                                }
                                if (dueFuture) {
                                  return (
                                    <input
                                      type="text"
                                      inputMode="decimal"
                                      placeholder="Hours (optional)"
                                      aria-label="Task hours (optional)"
                                      value={it.hours || ''}
                                      onChange={(e) => {
                                        let v = e.target.value.replace(/[^0-9.]/g, '');
                                        const parts = v.split('.');
                                        if (parts.length > 2) {
                                          v = `${parts[0]}.${parts.slice(1).join('')}`;
                                        }
                                        const num = parseFloat(v);
                                        if (Number.isFinite(num) && num > 12) {
                                          v = '12';
                                        }
                                        setDraftAddItems((prev) =>
                                          prev.map((x) =>
                                            x.localId === it.localId ? { ...x, hours: v } : x
                                          )
                                        );
                                      }}
                                      onBlur={(e) => {
                                        const raw = e.target.value.trim();
                                        if (!raw) return;
                                        const validFormat = /^\d+(\.\d{1,2})?$/.test(raw);
                                        const num = parseFloat(raw);
                                        const dec = raw.includes('.') ? raw.split('.')[1].padEnd(2, '0') : '00';
                                        const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
                                        if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
                                          addToast('Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.', 'error');
                                        }
                                      }}
                                      className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                                    />
                                  );
                                }
                                return null;
                              })()}
                              <button
                                type="button"
                                onClick={() => setDraftRemarkOpenId(isRemarkOpen ? null : it.localId)}
                                className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                              >
                                <MessageSquareText className="w-3.5 h-3.5" />
                                <span>Remark</span>
                                {hasRemark && <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => setDraftDeleteId(it.localId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setDraftEditId(it.localId);
                                  setDraftEditText(it.text);
                                  setDraftEditRemark(it.remark);
                                  setDraftRemarkOpenId(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>

                              <AssigneeWorkloadPicker
                                value={it.assigneeId}
                                members={assignees}
                                hasError={missingAssignee}
                                onChange={(aId) =>
                                  setDraftAddItems((prev) =>
                                    prev.map((x) =>
                                      x.localId === it.localId ? { ...x, assigneeId: aId } : x
                                    )
                                  )
                                }
                              />
                            </div>
                          </div>

                          {isRemarkOpen && (
                            <Textarea
                              rows={2}
                              value={it.remark}
                              onChange={(e) => {
                                const v = e.target.value;
                                setDraftAddItems((prev) =>
                                  prev.map((x) => (x.localId === it.localId ? { ...x, remark: v } : x))
                                );
                              }}
                              placeholder="Add a remark for this item..."
                            />
                          )}

                          {draftDeleteId === it.localId && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#3B1418] px-3 py-2 text-xs">
                              <span className="font-medium text-[#991B1B] dark:text-[#FECACA]">
                                Delete this item? This cannot be undone.
                              </span>
                              <div className="flex items-center justify-end gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setDraftDeleteId(null)}
                                  className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraftAddItems((prev) => prev.filter((x) => x.localId !== it.localId));
                                    setDraftDeleteId(null);
                                  }}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-white shrink-0" />
                                  <span className="text-white">Delete</span>
                                </button>
                              </div>
                            </div>
                          )}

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

          <div className="pt-4 mt-3 border-t border-[var(--border)] flex justify-end gap-2 shrink-0">
            <Button type="button" variant="secondary" onClick={() => setAddItemOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={busy} icon={<Plus className="w-4 h-4" />}>
              Add Items
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submit / Edit Report Modal */}
      <Modal
        isOpen={reportOpen}
        onClose={() => {
          setReportOpen(false);
          setEditingReportId(null);
        }}
        title={editingReportId ? `Edit Report: ${task.title}` : `Submit Report: ${task.title}`}
        maxWidth="md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!reportSummary.trim()) {
              addToast('Please enter a report summary', 'error');
              return;
            }
            setSubmittingReport(true);
            try {
              if (editingReportId) {
                await api.taskBoard.updateReport(id, editingReportId, {
                  summary: reportSummary.trim(),
                  attachments: reportImages,
                });
                addToast('Report updated', 'success');
              } else {
                await api.taskBoard.submitReport(id, {
                  summary: reportSummary.trim(),
                  attachments: reportImages,
                });
                addToast('Report submitted to assigner', 'success');
              }
              setReportOpen(false);
              setEditingReportId(null);
              await loadData();
            } catch (err: any) {
              addToast(err?.message || (editingReportId ? 'Failed to update report' : 'Failed to submit report'), 'error');
            } finally {
              setSubmittingReport(false);
            }
          }}
          className="space-y-4"
        >
          <Textarea
            label="Work Report Summary *"
            rows={4}
            value={reportSummary}
            onChange={(e) => setReportSummary(e.target.value)}
            placeholder="Describe what was completed, notes, or observations..."
          />

          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Attach Files (Optional)
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4 text-brand-500" />
              <span>{uploadingReportImg ? 'Uploading...' : 'Upload File'}</span>
              <input
                type="file"
                accept="*/*"
                multiple
                disabled={uploadingReportImg}
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  if (files.length === 0) return;
                  setUploadingReportImg(true);
                  try {
                    for (const file of files) {
                      const res = await api.uploads.upload(file, 'REPORT', id);
                      if (res?.attachment?.fileUrl) {
                        setReportImages((prev) => [
                          ...prev,
                          {
                            fileUrl: res.attachment.fileUrl,
                            fileName: res.attachment.fileName || file.name,
                            fileSize: res.attachment.fileSize || file.size,
                            mimeType: res.attachment.mimeType || file.type,
                          },
                        ]);
                      }
                    }
                  } catch (err: any) {
                    addToast(err?.message || 'Failed to upload image', 'error');
                  } finally {
                    setUploadingReportImg(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>

            {reportImages.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {reportImages.map((img, idx) => {
                  const isImage =
                    (img.mimeType || '').startsWith('image/') ||
                    /\.(png|jpe?g|gif|webp|svg)$/i.test(img.fileName || img.fileUrl || '');
                  if (isImage) {
                    return (
                      <div
                        key={idx}
                        className="relative w-20 h-20 rounded-lg overflow-hidden border border-[var(--border)]"
                      >
                        <img src={img.fileUrl} alt={img.fileName} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setReportImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-rose-600"
                          aria-label="Remove attachment"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-full"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0 text-[var(--primary)]" />
                      <span className="truncate max-w-[160px]">{img.fileName}</span>
                      <button
                        type="button"
                        onClick={() => setReportImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-0.5 rounded-full hover:bg-rose-500/15 text-[var(--text-secondary)] hover:text-rose-600"
                        aria-label="Remove attachment"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReportOpen(false);
                setEditingReportId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submittingReport}
              disabled={uploadingReportImg}
            >
              {editingReportId ? 'Save Changes' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mark Complete Confirmation Modal */}
      <Modal
        isOpen={completeConfirmOpen}
        onClose={() => {
          if (!busy) setCompleteConfirmOpen(false);
        }}
        title="Complete task"
        hideHeader
        disableClose={busy}
        className="!w-[calc(100vw-32px)] sm:!w-[560px] !max-w-[560px] !h-auto sm:!min-h-0 max-h-[90dvh] !p-0 overflow-hidden bg-white dark:bg-[#07172F] border border-[#DCE6F2] dark:border-[#17345C]"
      >
        <div className="flex flex-col max-h-[90dvh] min-h-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#17345C] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-extrabold text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                  Complete task
                </h3>
                <p className="text-xs sm:text-sm font-medium text-[#475569] dark:text-[#94A3B8] truncate mt-0.5">
                  {task.title}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => setCompleteConfirmOpen(false)}
              aria-label="Close modal"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 flex flex-col gap-3.5 px-5 py-4 overflow-hidden">
            <p className="text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] shrink-0">
              Have you finished your work on these checklist items?
            </p>

            {/* 3 equal meta boxes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#17345C] bg-[#F8FAFC] dark:bg-[#0C2140] px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Priority
                </div>
                <div className="mt-1">
                  <PriorityBadge priority={task.priority} />
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#17345C] bg-[#F8FAFC] dark:bg-[#0C2140] px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Due date
                </div>
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-1 truncate">
                  {new Date(task.dueAt).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#17345C] bg-[#F8FAFC] dark:bg-[#0C2140] px-3 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  Assigned by
                </div>
                <div className="text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] mt-1 truncate">
                  {task.assigner?.name || 'Unknown'}
                </div>
              </div>
            </div>

            {/* Checklist sized to content, scrolls if many items */}
            <div className="max-h-[260px] rounded-xl border border-[#E2E8F0] dark:border-[#17345C] bg-[#F8FAFC] dark:bg-[#0C2140] overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#17345C]">
              {(completeTargetItem
                ? [completeTargetItem]
                : myItems.filter((it: any) => it.status !== 'COMPLETED')
              ).map((it: any) => (
                <div
                  key={it.id}
                  className="px-3.5 py-2.5 flex items-center gap-2.5 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC]"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span className="break-words">{it.text}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-[#E2E8F0] dark:border-[#17345C] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setCompleteConfirmOpen(false)}
              className="w-full sm:w-auto h-10"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={busy}
              disabled={busy}
              onClick={async () => {
                const ok = completeTargetItem
                  ? await runUpdate(
                      { itemAction: { itemId: completeTargetItem.id, action: 'MARK_COMPLETE' } },
                      'Marked complete for review'
                    )
                  : await runUpdate({ action: 'MARK_COMPLETE' }, 'Marked your items for review');
                if (ok) setCompleteConfirmOpen(false);
              }}
              className="w-full sm:w-auto h-10 !bg-[#0B2545] hover:!bg-[#133666] dark:!bg-brand-600 dark:hover:!bg-brand-500"
            >
              Confirm &amp; Complete
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reassign Modal */}
      <Modal
        isOpen={reassignOpen}
        onClose={() => setReassignOpen(false)}
        title={reassignTargetItem ? `Reassign Item: ${reassignTargetItem.text}` : 'Reassign Task'}
        maxWidth="lg"
      >
        <form onSubmit={handleConfirmReassign} className="space-y-4">
          {!reassignTargetItem && items.length > 0 && (
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Untick wrong items (will be highlighted)
              </label>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {items.map((it: any) => {
                  const checked = untickItemIds.includes(it.id);
                  return (
                    <label
                      key={it.id}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          if (e.target.checked) setUntickItemIds((prev) => [...prev, it.id]);
                          else setUntickItemIds((prev) => prev.filter((x) => x !== it.id));
                        }}
                      />
                      <span className="text-[var(--text-primary)] break-words">{it.text}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <Textarea
            label="Reassign Note *"
            rows={3}
            value={reassignNote}
            onChange={(e) => setReassignNote(e.target.value)}
            placeholder="Explain the mistake or what needs rework..."
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Assign To
            </label>
            <Select
              value={reassignAssigneeId}
              onChange={(e) => setReassignAssigneeId(e.target.value)}
              options={assignees.map((m) => ({
                label: `${m.name || m.fullName} (${
                  m.role === 'ADMIN' ? 'Admin' : m.isSupervisor ? 'Supervisor' : 'User'
                })`,
                value: m.id,
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              New Due Date &amp; Time{' '}
              {new Date(task.dueAt).getTime() <= Date.now() ? (
                <span className="text-rose-500">(Required - previous due date passed)</span>
              ) : (
                <span className="text-[var(--text-muted)]">(Optional)</span>
              )}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <DatePicker
                value={reassignDueDate}
                onChange={setReassignDueDate}
                min={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`}
              />
              <TimePicker
                hoursOnly
                disablePastTimes={
                  !reassignDueDate ||
                  reassignDueDate <= `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`
                }
                value={reassignDueTime}
                onChange={setReassignDueTime}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReassignOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={busy}>
              Confirm Reassign
            </Button>
          </div>
        </form>
      </Modal>

      {/* Forward Item Modal */}
      <Modal
        isOpen={forwardOpen}
        onClose={() => setForwardOpen(false)}
        title={forwardTargetItem ? `Forward Item: ${forwardTargetItem.text}` : 'Forward Item'}
        maxWidth="md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!forwardTargetItem) return;
            if (!forwardToUserId) {
              addToast('Please select a teammate to forward to', 'error');
              return;
            }
            if (!forwardReason.trim()) {
              addToast('Please enter a reason for forwarding', 'error');
              return;
            }
            const ok = await runUpdate(
              {
                itemAction: {
                  itemId: forwardTargetItem.id,
                  action: 'FORWARD',
                  assigneeId: forwardToUserId,
                  reason: forwardReason.trim(),
                },
              },
              'Task item forwarded'
            );
            if (ok) setForwardOpen(false);
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Forward To <span className="text-rose-500">*</span>
            </label>
            <Select
              value={forwardToUserId}
              onChange={(e) => setForwardToUserId(e.target.value)}
              options={assignees
                .filter((m) => m.id !== user?.id && m.id !== task.assignerId)
                .map((m) => ({
                  label: `${m.name || m.fullName} (${
                    m.role === 'ADMIN' ? 'Admin' : m.isSupervisor ? 'Supervisor' : 'User'
                  })`,
                  value: m.id,
                }))}
            />
          </div>

          <Textarea
            label="Reason *"
            rows={3}
            value={forwardReason}
            onChange={(e) => setForwardReason(e.target.value)}
            placeholder="Explain why you are forwarding this item..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setForwardOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={busy}>
              Confirm Forward
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Checklist Item Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmDeleteItem)}
        onClose={() => {
          if (!busy) setConfirmDeleteItem(null);
        }}
        title="Delete Checklist Item?"
        maxWidth="sm"
        disableClose={busy}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Are you sure you want to delete &ldquo;{confirmDeleteItem?.text}&rdquo;? This cannot be undone.
          </p>
          {items.length <= 1 && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              This is the last item on this task. Deleting it will also remove the task from Task Board.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setConfirmDeleteItem(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={busy}
              disabled={busy}
              onClick={async () => {
                if (!confirmDeleteItem) return;
                const deletingLast = items.length <= 1;
                setBusy(true);
                try {
                  const res = await api.taskBoard.update(id, { deleteItemId: confirmDeleteItem.id });
                  setConfirmDeleteItem(null);
                  if (res?.deleted || deletingLast) {
                    addToast('Task removed', 'success');
                    router.push('/task-board');
                  } else {
                    addToast('Item deleted', 'success');
                    await loadData();
                  }
                } catch (err: any) {
                  addToast(err?.message || 'Failed to delete item', 'error');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Task?" maxWidth="sm">
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            This will permanently remove &ldquo;{task.title}&rdquo; and its checklist history.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="danger" isLoading={busy} onClick={handleDeleteTask}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
