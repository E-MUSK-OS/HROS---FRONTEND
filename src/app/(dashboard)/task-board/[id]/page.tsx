'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { Modal } from '@/components/ui/Modal';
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

const ALL_STATUSES = ['TO_DO', 'IN_PROGRESS', 'REVIEW', 'REASSIGNED', 'COMPLETED'] as const;
const ASSIGNEE_STATUSES = ['TO_DO', 'IN_PROGRESS', 'REVIEW'] as const;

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
    Array<{ localId: string; text: string; remark: string; assigneeId: string }>
  >([]);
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

  const loadData = useCallback(async () => {
    if (!id || isSuperAdmin) return;
    try {
      const [t, assigneesRes] = await Promise.all([
        api.taskBoard.get(id),
        api.taskBoard.assignees(),
      ]);
      setTask(t);
      const rawMembers = Array.isArray(assigneesRes) ? assigneesRes : [];
      const members = rawMembers.filter((m: any) => m.id !== user?.id);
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
    } catch (err: any) {
      addToast(err?.message || 'Failed to load task', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, isSuperAdmin, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: any) => {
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
    const isPastDue = new Date(task.dueAt).getTime() <= Date.now();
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
    } else if (isPastDue) {
      addToast('Due date has passed. Please set a new future due date and time.', 'error');
      return;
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
  const isPastDue = task.status !== 'COMPLETED' && new Date(task.dueAt).getTime() <= Date.now();
  const statusOptions = isAssigner ? ALL_STATUSES : ASSIGNEE_STATUSES;
  const taskAssignees: any[] = task.assignees?.length ? task.assignees : task.assignee ? [task.assignee] : [];
  const visibleAssignees = isAssigner
    ? taskAssignees
    : taskAssignees.filter((a) => a.id === user?.id);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => router.push('/task-board')}
          icon={<ArrowLeft className="w-4 h-4" />}
        >
          Back to Task Board
        </Button>

        {isAssigner && (
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            onClick={() => setDeleteOpen(true)}
            icon={<Trash2 className="w-4 h-4" />}
          >
            Delete Task
          </Button>
        )}
      </div>

      <Card className="p-5 sm:p-6 space-y-5 min-h-[calc(100dvh-11rem)]">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] break-words">
              {task.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <PriorityBadge priority={task.priority} />
              <Badge variant={STATUS_VARIANTS[task.status] || 'slate'} size="sm">
                {STATUS_LABELS[task.status] || task.status}
              </Badge>
              {task.reassignCount > 0 && (
                <Badge variant="danger" size="sm">
                  Reassigned {task.reassignCount}x
                </Badge>
              )}
              {isPastDue && (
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
                  })}{' '}
                  •{' '}
                  {new Date(task.dueAt).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })}
                </strong>
              </span>
            </div>
          </div>

          {(isAssigner || isAssignee) && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAssignee && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setReportSummary('');
                    setReportImages([]);
                    setReportOpen(true);
                  }}
                  icon={<FileText className="w-4 h-4" />}
                >
                  Submit Report
                </Button>
              )}

              {isAssignee && myItems.some((it: any) => it.status === 'TO_DO' || it.status === 'REASSIGNED') && (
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
                myItems.some((it: any) => it.status !== 'REVIEW' && it.status !== 'COMPLETED') && (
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

              {isAssigner && task.status === 'REVIEW' && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy}
                  onClick={() => runUpdate({ action: 'APPROVE' }, 'Task approved as Completed')}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                >
                  Approve All
                </Button>
              )}

              <div className="w-40">
                <Select
                  value={task.status}
                  disabled={busy}
                  onChange={(e) => runUpdate({ status: e.target.value }, 'Status updated')}
                  options={statusOptions.map((st) => ({
                    label: STATUS_LABELS[st],
                    value: st,
                  }))}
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
              {isAssigner && (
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
                        disabled={!isItemOwner || itemStatus === 'TO_DO' || busy}
                        title={
                          !isItemOwner
                            ? `Only ${item.assignee?.name || 'this item’s assignee'} can tick this item`
                            : itemStatus === 'TO_DO'
                            ? 'Click Start before checking off this item'
                            : 'Toggle completion'
                        }
                        onClick={() => runUpdate({ toggleItemId: item.id })}
                        className={cn(
                          'shrink-0 mt-0.5',
                          (!isItemOwner || itemStatus === 'TO_DO') && 'opacity-50 cursor-not-allowed'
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
                          <Select
                            value={editingItemAssigneeId}
                            onChange={(e) => setEditingItemAssigneeId(e.target.value)}
                            options={assignees.map((m) => ({
                              label: `${m.name || m.fullName} (${
                                m.role === 'ADMIN' ? 'Admin' : m.isSupervisor ? 'Supervisor' : 'User'
                              })`,
                              value: m.id,
                            }))}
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
                          <div
                            className={cn(
                              'text-sm font-semibold break-words',
                              item.isCompleted
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            )}
                          >
                            {item.text}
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

                        <Badge variant={STATUS_VARIANTS[itemStatus] || 'slate'} size="sm">
                          {STATUS_LABELS[itemStatus] || itemStatus}
                        </Badge>
                        {item.reassignNote && itemStatus !== 'REASSIGNED' && (
                          <Badge variant="danger" size="sm" className="gap-1">
                            <RotateCcw className="w-2.5 h-2.5" />
                            Reassigned
                          </Badge>
                        )}

                        {isItemOwner && (itemStatus === 'TO_DO' || itemStatus === 'REASSIGNED') && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => runUpdate({ itemAction: { itemId: item.id, action: 'START' } })}
                          >
                            Start
                          </Button>
                        )}

                        {isItemOwner && itemStatus === 'IN_PROGRESS' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              setCompleteTargetItem(item);
                              setCompleteConfirmOpen(true);
                            }}
                          >
                            Mark Complete
                          </Button>
                        )}

                        {isAssigner && itemStatus === 'REVIEW' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => runUpdate({ itemAction: { itemId: item.id, action: 'APPROVE' } })}
                          >
                            Approve
                          </Button>
                        )}

                        {isAssigner && (itemStatus === 'REVIEW' || itemStatus === 'COMPLETED') && (
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            disabled={busy}
                            onClick={() => openReassignModal(item)}
                          >
                            Reassign
                          </Button>
                        )}

                        {isAssigner && (
                          <>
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
                              onClick={() => runUpdate({ deleteItemId: item.id }, 'Item deleted')}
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
        {isAssigner && (
          <div className="space-y-3 pt-4 border-t border-[var(--border)]">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Task Settings (Assigner)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

              <DatePicker value={editDueDate} onChange={setEditDueDate} />

              <TimePicker value={editDueTime} onChange={setEditDueTime} />
            </div>
            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  const localDue = new Date(`${editDueDate}T${editDueTime}`);
                  runUpdate(
                    {
                      priority: editPriority,
                      ...(editDueDate && editDueTime && !isNaN(localDue.getTime())
                        ? { dueAt: localDue.toISOString() }
                        : {}),
                    },
                    'Task settings updated'
                  );
                }}
              >
                Save Changes
              </Button>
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
                return (
                  <div
                    key={rep.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[var(--text-primary)]">
                        {rep.submitter?.name || 'Teammate'}
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap break-words">
                      {rep.summary}
                    </p>
                    {imgs.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {imgs.map((img: any, idx: number) => (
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
                        ))}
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
        maxWidth="2xl"
        className="min-h-[420px]"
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
            setBusy(true);
            try {
              for (const it of draftAddItems) {
                await api.taskBoard.update(id, {
                  addItem: {
                    text: it.text.trim(),
                    remark: it.remark.trim() || undefined,
                    assigneeId: it.assigneeId,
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
          <div className="space-y-3 overflow-y-auto pr-1 flex-1 min-h-0">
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

                              <div className="w-44">
                                <Select
                                  value={it.assigneeId}
                                  placeholder="Assign to..."
                                  onChange={(e) =>
                                    setDraftAddItems((prev) =>
                                      prev.map((x) =>
                                        x.localId === it.localId ? { ...x, assigneeId: e.target.value } : x
                                      )
                                    )
                                  }
                                  options={assignees.map((m) => ({
                                    label: `${m.name || m.fullName} (${
                                      m.role === 'ADMIN' ? 'Admin' : m.isSupervisor ? 'Supervisor' : 'User'
                                    })`,
                                    value: m.id,
                                  }))}
                                />
                              </div>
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

      {/* Submit Report Modal */}
      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title={`Submit Report: ${task.title}`}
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
              await api.taskBoard.submitReport(id, {
                summary: reportSummary.trim(),
                attachments: reportImages,
              });
              addToast('Report submitted to assigner', 'success');
              setReportOpen(false);
              await loadData();
            } catch (err: any) {
              addToast(err?.message || 'Failed to submit report', 'error');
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
              Attach Images / PDFs (Optional)
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors">
              <ImagePlus className="w-4 h-4 text-brand-500" />
              <span>{uploadingReportImg ? 'Uploading...' : 'Upload Image / PDF'}</span>
              <input
                type="file"
                accept="image/*,.pdf,.doc,.docx"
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
                {reportImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative w-20 h-20 rounded-lg overflow-hidden border border-[var(--border)]"
                  >
                    <img src={img.fileUrl} alt={img.fileName} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setReportImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-rose-600"
                      aria-label="Remove image"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReportOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submittingReport}
              disabled={uploadingReportImg}
            >
              Submit Report
            </Button>
          </div>
        </form>
      </Modal>

      {/* Mark Complete Confirmation Modal */}
      <Modal
        isOpen={completeConfirmOpen}
        onClose={() => setCompleteConfirmOpen(false)}
        title={`Complete: ${task.title}`}
        maxWidth="sm"
        className="!max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)]">
            Are you sure that your work on {completeTargetItem ? 'this checklist item' : 'these checklist items'} for{' '}
            <strong>{task.title}</strong> is done?
          </p>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3 space-y-1.5 max-h-44 overflow-y-auto">
            {(completeTargetItem
              ? [completeTargetItem]
              : myItems.filter((it: any) => it.status !== 'REVIEW' && it.status !== 'COMPLETED')
            ).map((it: any) => (
              <div key={it.id} className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <span className="break-words">{it.text}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setCompleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              isLoading={busy}
              onClick={async () => {
                const ok = completeTargetItem
                  ? await runUpdate(
                      { itemAction: { itemId: completeTargetItem.id, action: 'MARK_COMPLETE' } },
                      'Marked complete for review'
                    )
                  : await runUpdate({ action: 'MARK_COMPLETE' }, 'Marked your items for review');
                if (ok) setCompleteConfirmOpen(false);
              }}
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
              <DatePicker value={reassignDueDate} onChange={setReassignDueDate} />
              <TimePicker value={reassignDueTime} onChange={setReassignDueTime} />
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
