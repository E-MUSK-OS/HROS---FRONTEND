'use client';

import React, { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BackButton } from '@/components/ui/BackButton';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { DurationPicker } from '@/components/ui/DurationPicker';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  AssigneeWorkloadPicker,
  type WorkloadMember,
} from '@/components/task-board/AssigneeWorkloadPicker';
import {
  ArrowLeft,
  Plus,
  ChevronDown,
  Check,
  Trash2,
  Pencil,
  MessageSquareText,
  AlertTriangle,
  Search,
  ChevronRight,
  Users,
} from 'lucide-react';

interface DraftChecklistItem {
  localId: string;
  text: string;
  remark: string;
  assigneeId: string;
  dueTime?: string;
  hours?: string;
}

function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatMinutesToHoursInput(mins?: number | null): string {
  if (!mins || mins <= 0) return '';
  const hours = mins / 60;
  return Number.isInteger(hours) ? String(hours) : String(Number(hours.toFixed(2)));
}

function CreateTaskBoardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultProjectId = searchParams.get('projectId') || '';
  const { isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { toast: addToast } = useToast();
  const [workloadSearch, setWorkloadSearch] = useState('');
  const [expandedWorkloadUserId, setExpandedWorkloadUserId] = useState<string | null>(null);

  const [existingTitles, setExistingTitles] = useState<
    Array<{ id: string; title: string; normalizedTitle: string; defaultAllottedMinutes?: number | null }>
  >([]);
  const [assignees, setAssignees] = useState<WorkloadMember[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [projectId, setProjectId] = useState(defaultProjectId);
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');

  const [items, setItems] = useState<DraftChecklistItem[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const [itemDropdownOpen, setItemDropdownOpen] = useState(false);
  const [itemActiveIndex, setItemActiveIndex] = useState(-1);
  const addItemContainerRef = useRef<HTMLDivElement>(null);
  const addItemInputRef = useRef<HTMLInputElement>(null);
  const [editDropdownOpen, setEditDropdownOpen] = useState(false);
  const [editActiveIndex, setEditActiveIndex] = useState(-1);
  const editItemContainerRef = useRef<HTMLDivElement>(null);
  const editItemInputRef = useRef<HTMLInputElement>(null);
  const [openRemarkId, setOpenRemarkId] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingRemark, setEditingRemark] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);
  const [showItemErrors, setShowItemErrors] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  useEffect(() => {
    setProjectId(defaultProjectId);
  }, [defaultProjectId]);

  useEffect(() => {
    if (isSuperAdmin) return;
    let active = true;
    setLoadingMeta(true);
    Promise.all([
      api.taskBoard.titles(),
      api.taskBoard.assignees(),
      api.projects.list().catch(() => ({ projects: [] })),
    ])
      .then(([titlesRes, assigneesRes, projectsRes]) => {
        if (!active) return;
        setExistingTitles(Array.isArray(titlesRes) ? titlesRes : []);
        setAssignees(Array.isArray(assigneesRes) ? assigneesRes : []);
        const rawProjects = (projectsRes as any)?.projects || projectsRes || [];
        setProjects(Array.isArray(rawProjects) ? rawProjects : []);
      })
      .catch((err: any) => {
        if (!active) return;
        addToast(err?.message || 'Failed to load form options', 'error');
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, addToast]);

  useEffect(() => {
    if (!socket || isSuperAdmin) return;
    const handler = () => {
      api.taskBoard
        .assignees()
        .then((res) => {
          if (Array.isArray(res)) setAssignees(res);
        })
        .catch(() => {});
    };
    socket.on('task_board_updated', handler);
    return () => {
      socket.off('task_board_updated', handler);
    };
  }, [socket, isSuperAdmin]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (addItemContainerRef.current && !addItemContainerRef.current.contains(e.target as Node)) {
        setItemDropdownOpen(false);
        setItemActiveIndex(-1);
      }
      if (editItemContainerRef.current && !editItemContainerRef.current.contains(e.target as Node)) {
        setEditDropdownOpen(false);
        setEditActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    return Boolean(
      newItemText.trim() ||
        items.length > 0 ||
        dueDate ||
        dueTime ||
        priority !== 'MEDIUM' ||
        projectId !== defaultProjectId
    );
  }, [newItemText, items.length, dueDate, dueTime, priority, projectId, defaultProjectId]);

  useEffect(() => {
    if (!hasUnsavedChanges || submitting) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges, submitting]);

  useEffect(() => {
    if (!formError) return;
    const timer = setTimeout(() => setFormError(null), 5000);
    return () => clearTimeout(timer);
  }, [formError]);

  const filteredItemSuggestions = useMemo(() => {
    const norm = normalizeTitle(newItemText);
    if (!norm) return existingTitles;
    return existingTitles.filter((t) => t.normalizedTitle.includes(norm));
  }, [existingTitles, newItemText]);

  const filteredEditSuggestions = useMemo(() => {
    const norm = normalizeTitle(editingText);
    if (!norm) return existingTitles;
    return existingTitles.filter((t) => t.normalizedTitle.includes(norm));
  }, [existingTitles, editingText]);

  const handleAddItem = () => {
    const trimmed = newItemText.trim().replace(/\s+/g, ' ');
    if (!trimmed) return;
    const norm = normalizeTitle(trimmed);
    if (items.some((it) => normalizeTitle(it.text) === norm)) {
      setFormError(`"${trimmed}" is already added to this task.`);
      return;
    }
    const exact = existingTitles.find((t) => t.normalizedTitle === norm);
    const finalText = exact ? exact.title : trimmed;
    const defaultHours = formatMinutesToHoursInput(exact?.defaultAllottedMinutes);
    const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setItems((prev) => [
      ...prev,
      { localId, text: finalText, remark: '', assigneeId: '', ...(defaultHours ? { hours: defaultHours } : {}) },
    ]);
    setNewItemText('');
    setItemDropdownOpen(
      document.activeElement === addItemInputRef.current && existingTitles.length > 0
    );
    setItemActiveIndex(-1);
    setFormError(null);
  };

  const handleSaveEditItem = (localId: string) => {
    const trimmed = editingText.trim().replace(/\s+/g, ' ');
    if (!trimmed) return;
    const norm = normalizeTitle(trimmed);
    if (items.some((it) => it.localId !== localId && normalizeTitle(it.text) === norm)) {
      setFormError(`"${trimmed}" is already added to this task.`);
      return;
    }
    const exact = existingTitles.find((t) => t.normalizedTitle === norm);
    const finalText = exact ? exact.title : trimmed;
    const defaultHours = formatMinutesToHoursInput(exact?.defaultAllottedMinutes);
    setItems((prev) =>
      prev.map((it) =>
        it.localId === localId
          ? {
              ...it,
              text: finalText,
              remark: editingRemark.trim(),
              hours: it.hours || defaultHours || '',
            }
          : it
      )
    );
    setEditingItemId(null);
    setEditingText('');
    setEditingRemark('');
    setEditDropdownOpen(false);
    setEditActiveIndex(-1);
    setFormError(null);
  };

  const navigateBack = () => {
    if (defaultProjectId) {
      router.push(`/projects/${defaultProjectId}`);
    } else {
      router.push('/task-board');
    }
  };

  const handleLeaveAttempt = () => {
    if (hasUnsavedChanges && !submitting) {
      setLeaveConfirmOpen(true);
    } else {
      navigateBack();
    }
  };

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);
  const isDueDateToday = Boolean(dueDate && dueDate === todayStr);
  const isDueDateFuture = Boolean(dueDate && dueDate > todayStr);
  const canSetItemHours = priority !== 'URGENT';

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setShowItemErrors(true);

    if (!dueDate) {
      setFormError('Please select a due date.');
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

    if (isDueDateToday) {
      for (const it of items) {
        if (it.dueTime) {
          const dt = new Date(`${dueDate}T${it.dueTime}`);
          if (isNaN(dt.getTime()) || dt.getTime() <= Date.now()) {
            setFormError(`Due time for "${it.text.trim()}" must be in the future.`);
            return;
          }
        }
      }
    }

    if (canSetItemHours) {
      for (const it of items) {
        const rawHours = (it.hours || '').trim();
        if (rawHours) {
          const validFormat = /^\d+(\.\d{1,2})?$/.test(rawHours);
          const num = parseFloat(rawHours);
          const dec = rawHours.includes('.') ? rawHours.split('.')[1].padEnd(2, '0') : '00';
          const validQuarter = dec === '00' || dec === '25' || dec === '50' || dec === '75';
          if (!validFormat || !Number.isFinite(num) || num <= 0 || num > 12 || !validQuarter) {
            const msg = 'Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.';
            setFormError(msg);
            addToast(msg, 'error');
            return;
          }
        }
      }
    }

    const defaultDue = new Date(`${dueDate}T23:59`);
    if (isNaN(defaultDue.getTime()) || defaultDue.getTime() <= Date.now()) {
      setFormError('Due date and time must be in the future.');
      return;
    }

    setSubmitting(true);
    try {
      await Promise.all(
        items.map((it) => {
          const itemTime = priority === 'URGENT' && it.dueTime ? it.dueTime : '23:59';
          const itemDue = new Date(`${dueDate}T${itemTime}`);
          const parsedHours = parseFloat((it.hours || '').trim());
          const allottedMinutes =
            canSetItemHours && Number.isFinite(parsedHours) && parsedHours > 0
              ? Math.min(720, Math.round(parsedHours * 60))
              : undefined;

          return api.taskBoard.create({
            projectId: projectId || null,
            priority,
            dueAt: itemDue.toISOString(),
            items: [
              {
                text: it.text.trim(),
                ...(it.remark.trim() ? { remark: it.remark.trim() } : {}),
                assigneeId: it.assigneeId,
                dueAt: itemDue.toISOString(),
                ...(allottedMinutes && allottedMinutes > 0 ? { allottedMinutes } : {}),
              },
            ],
          });
        })
      );
      addToast(
        items.length === 1 ? 'Task created successfully' : `${items.length} tasks created successfully`,
        'success'
      );
      router.push('/task-board');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuperAdmin) {
    return (
      <Card className="p-8 text-center">
        <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
        <h2 className="text-lg font-bold text-[var(--text-primary)]">Access Restricted</h2>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Master Admin does not have access to workspace Task Boards.
        </p>
      </Card>
    );
  }

  return (
    <div className="tb-scope w-full xl:min-h-[calc(100dvh-7.5rem)] xl:flex xl:flex-col gap-4 pb-2">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton onClick={handleLeaveAttempt} label="Back" />
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-[var(--tb-text-primary)] tracking-tight">
              Create Task
            </h1>
            <p className="text-xs sm:text-sm text-[var(--tb-text-secondary)]">
              Add checklist items, assign teammates with workload visibility, and set your schedule
            </p>
          </div>
        </div>
      </div>

      {loadingMeta ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 h-80 rounded-2xl bg-slate-900/10 dark:bg-slate-800/40 animate-pulse" />
          <div className="h-80 rounded-2xl bg-slate-900/10 dark:bg-slate-800/40 animate-pulse" />
        </div>
      ) : (
        <form onSubmit={handleCreateSubmit} className="xl:flex-1 xl:min-h-0 flex flex-col gap-4">
          {formError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-600 dark:text-rose-400 shrink-0">
              {formError}
            </div>
          )}

          {/* Desktop 2 Columns: Left wider (Task Checklist Items), Right (Project, Priority, Due Date, Team Workload) */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-stretch xl:flex-1 xl:min-h-0">
            {/* Left Column (2/3) */}
            <div className="xl:col-span-2 flex flex-col gap-4 min-w-0 xl:min-h-0">
              {/* Task Checklist Items */}
              <Card className="p-4 sm:p-5 flex flex-col gap-3 rounded-2xl border border-[var(--border)] lg:flex-1 lg:min-h-0">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Task Checklist Items <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {items.length} {items.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div ref={addItemContainerRef} className="relative shrink-0 space-y-1.5">
                  <div className="flex gap-2">
                    <div className="flex-1 min-w-0">
                      <Input
                        ref={addItemInputRef}
                        value={newItemText}
                        onFocus={() => {
                          if (existingTitles.length > 0) setItemDropdownOpen(true);
                        }}
                        onClick={() => {
                          if (existingTitles.length > 0) setItemDropdownOpen(true);
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewItemText(val);
                          setItemActiveIndex(-1);
                          setItemDropdownOpen(existingTitles.length > 0);
                          if (formError) setFormError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            if (filteredItemSuggestions.length > 0) {
                              e.preventDefault();
                              setItemDropdownOpen(true);
                              setItemActiveIndex((prev) =>
                                prev < filteredItemSuggestions.length - 1 ? prev + 1 : 0
                              );
                            }
                            return;
                          }
                          if (e.key === 'ArrowUp') {
                            if (filteredItemSuggestions.length > 0) {
                              e.preventDefault();
                              setItemDropdownOpen(true);
                              setItemActiveIndex((prev) =>
                                prev > 0 ? prev - 1 : filteredItemSuggestions.length - 1
                              );
                            }
                            return;
                          }
                          if (e.key === 'Escape') {
                            setItemDropdownOpen(false);
                            setItemActiveIndex(-1);
                            return;
                          }
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (
                              itemDropdownOpen &&
                              itemActiveIndex >= 0 &&
                              filteredItemSuggestions[itemActiveIndex]
                            ) {
                              setNewItemText(filteredItemSuggestions[itemActiveIndex].title);
                              setItemDropdownOpen(false);
                              setItemActiveIndex(-1);
                            } else {
                              handleAddItem();
                            }
                          }
                        }}
                        placeholder="e.g. Login page design"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleAddItem}
                      icon={<Plus className="w-4 h-4" />}
                    >
                      Add
                    </Button>
                  </div>

                  {itemDropdownOpen && filteredItemSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      className="w-full max-h-48 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] shadow-xl p-1.5 space-y-0.5"
                    >
                      {filteredItemSuggestions.map((s, sIdx) => {
                        const isHighlighted = sIdx === itemActiveIndex;
                        const isSelected = normalizeTitle(newItemText) === s.normalizedTitle;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected || isHighlighted}
                            onMouseEnter={() => setItemActiveIndex(sIdx)}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              setNewItemText(s.title);
                              setItemDropdownOpen(false);
                              setItemActiveIndex(-1);
                              addItemInputRef.current?.focus();
                            }}
                            className={cn(
                              'w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[#EAF4FC] dark:hover:bg-[#12315A] flex items-center justify-between gap-2 transition-colors cursor-pointer',
                              isHighlighted && 'bg-[#EAF4FC] dark:bg-[#12315A]'
                            )}
                          >
                            <span className="truncate text-[var(--text-primary)]">{s.title}</span>
                            {isSelected && <Check className="w-4 h-4 text-brand-500 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border)] py-8 px-4 text-center text-xs text-[var(--text-muted)]">
                    Add at least one checklist item above and assign it to a teammate.
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-1">
                    {items.map((item, idx) => {
                      const isEditing = editingItemId === item.localId;
                      const isRemarkOpen = openRemarkId === item.localId;
                      const hasRemark = Boolean(item.remark.trim());
                      const missingText = showItemErrors && !item.text.trim();
                      const missingAssignee = showItemErrors && !item.assigneeId;
                      const isFirstForAssignee =
                        !item.assigneeId ||
                        items.findIndex((other) => other.assigneeId === item.assigneeId) === idx;

                      return (
                        <div
                          key={item.localId}
                          className={cn(
                            'rounded-xl border p-3.5 space-y-2.5 bg-[var(--surface-elevated)]',
                            missingText || missingAssignee
                              ? 'border-rose-500/60'
                              : 'border-[var(--border)]'
                          )}
                        >
                          {isEditing ? (
                            <div ref={editItemContainerRef} className="space-y-2">
                              <div className="space-y-1.5">
                                <Input
                                  ref={editItemInputRef}
                                  value={editingText}
                                  onFocus={() => {
                                    if (existingTitles.length > 0) setEditDropdownOpen(true);
                                  }}
                                  onClick={() => {
                                    if (existingTitles.length > 0) setEditDropdownOpen(true);
                                  }}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditingText(val);
                                    setEditActiveIndex(-1);
                                    setEditDropdownOpen(existingTitles.length > 0);
                                    if (formError) setFormError(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'ArrowDown') {
                                      if (filteredEditSuggestions.length > 0) {
                                        e.preventDefault();
                                        setEditDropdownOpen(true);
                                        setEditActiveIndex((prev) =>
                                          prev < filteredEditSuggestions.length - 1 ? prev + 1 : 0
                                        );
                                      }
                                      return;
                                    }
                                    if (e.key === 'ArrowUp') {
                                      if (filteredEditSuggestions.length > 0) {
                                        e.preventDefault();
                                        setEditDropdownOpen(true);
                                        setEditActiveIndex((prev) =>
                                          prev > 0 ? prev - 1 : filteredEditSuggestions.length - 1
                                        );
                                      }
                                      return;
                                    }
                                    if (e.key === 'Escape') {
                                      setEditDropdownOpen(false);
                                      setEditActiveIndex(-1);
                                      return;
                                    }
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      if (
                                        editDropdownOpen &&
                                        editActiveIndex >= 0 &&
                                        filteredEditSuggestions[editActiveIndex]
                                      ) {
                                        setEditingText(filteredEditSuggestions[editActiveIndex].title);
                                        setEditDropdownOpen(false);
                                        setEditActiveIndex(-1);
                                      } else {
                                        handleSaveEditItem(item.localId);
                                      }
                                    }
                                  }}
                                  placeholder="Checklist item text..."
                                />
                                {editDropdownOpen && filteredEditSuggestions.length > 0 && (
                                  <div
                                    role="listbox"
                                    className="w-full max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] shadow-xl p-1.5 space-y-0.5"
                                  >
                                    {filteredEditSuggestions.map((s, sIdx) => {
                                      const isHighlighted = sIdx === editActiveIndex;
                                      const isSelected = normalizeTitle(editingText) === s.normalizedTitle;
                                      return (
                                        <button
                                          key={s.id}
                                          type="button"
                                          role="option"
                                          aria-selected={isSelected || isHighlighted}
                                          onMouseEnter={() => setEditActiveIndex(sIdx)}
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => {
                                            setEditingText(s.title);
                                            setEditDropdownOpen(false);
                                            setEditActiveIndex(-1);
                                            editItemInputRef.current?.focus();
                                          }}
                                          className={cn(
                                            'w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[#EAF4FC] dark:hover:bg-[#12315A] flex items-center justify-between gap-2 transition-colors cursor-pointer',
                                            isHighlighted && 'bg-[#EAF4FC] dark:bg-[#12315A]'
                                          )}
                                        >
                                          <span className="truncate text-[var(--text-primary)]">{s.title}</span>
                                          {isSelected && <Check className="w-4 h-4 text-brand-500 shrink-0" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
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
                                    setEditDropdownOpen(false);
                                    setEditActiveIndex(-1);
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
                                  {priority === 'URGENT' && (
                                    <div className="w-[172px]">
                                      <TimePicker
                                        size="sm"
                                        hoursOnly
                                        disablePastTimes={!dueDate || isDueDateToday}
                                        placeholder="Due time..."
                                        value={item.dueTime || ''}
                                        onChange={(tVal) =>
                                          setItems((prev) =>
                                            prev.map((it) =>
                                              it.localId === item.localId
                                                ? { ...it, dueTime: tVal }
                                                : it
                                            )
                                          )
                                        }
                                      />
                                    </div>
                                  )}
                                  {canSetItemHours && (
                                    <DurationPicker
                                      size="sm"
                                      className="w-[165px]"
                                      placeholder="Hours (optional)"
                                      value={item.hours || ''}
                                      onInvalidBlur={() =>
                                        addToast(
                                          'Invalid hours. Only whole numbers or .25 (15m), .50 (30m), .75 (45m) decimals are allowed.',
                                          'error'
                                        )
                                      }
                                      onChange={(val) =>
                                        setItems((prev) =>
                                          prev.map((it) =>
                                            it.localId === item.localId ? { ...it, hours: val } : it
                                          )
                                        )
                                      }
                                    />
                                  )}

                                  <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setOpenRemarkId(isRemarkOpen ? null : item.localId)
                                      }
                                      className="relative inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] sm:text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap"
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
                                      className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap"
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
                                      className="inline-flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] sm:text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors whitespace-nowrap"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>Edit</span>
                                    </button>
                                  </div>

                                  <AssigneeWorkloadPicker
                                    value={item.assigneeId}
                                    members={assignees}
                                    hasError={missingAssignee}
                                    onChange={(aId) =>
                                      setItems((prev) =>
                                        prev.map((it) =>
                                          it.localId === item.localId
                                            ? { ...it, assigneeId: aId }
                                            : it
                                        )
                                      )
                                    }
                                  />
                                </div>
                              </div>

                              {isRemarkOpen && (
                                <div className="pt-1">
                                  <Textarea
                                    rows={2}
                                    value={item.remark}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setItems((prev) =>
                                        prev.map((it) =>
                                          it.localId === item.localId
                                            ? { ...it, remark: val }
                                            : it
                                        )
                                      );
                                    }}
                                    placeholder="Add a remark for this item..."
                                  />
                                </div>
                              )}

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
                                        setItems((prev) =>
                                          prev.filter((it) => it.localId !== item.localId)
                                        );
                                        setDeleteConfirmId(null);
                                        setDeletingItemId(null);
                                        if (openRemarkId === item.localId) setOpenRemarkId(null);
                                      }}
                                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg !bg-[#DC2626] hover:!bg-[#B91C1C] active:!bg-[#991B1B] !border !border-[#DC2626] disabled:opacity-75 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]/50 !text-white text-xs font-semibold transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 !text-white shrink-0" />
                                      <span className="!text-white">
                                        {deletingItemId === item.localId
                                          ? 'Deleting...'
                                          : 'Delete'}
                                      </span>
                                    </button>
                                  </div>
                                </div>
                              )}

                              {(missingText || missingAssignee) && (
                                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                                  {missingText ? 'Item text is required. ' : ''}
                                  {missingAssignee
                                    ? 'Please select an assignee for this item.'
                                    : ''}
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>

            {/* Right Column (1/3): Project, Priority, Due Date, Team Workload */}
            <div className="min-w-0 flex flex-col xl:min-h-0">
              <Card className="p-5 sm:p-6 space-y-4 xl:min-h-[650px] xl:max-h-[760px] rounded-2xl border border-[var(--border)] flex flex-col justify-start">
                <div className="space-y-2 shrink-0">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Project
                  </label>
                  <Select
                    size="lg"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    options={[
                      { label: 'Without Project', value: '' },
                      ...projects.map((p) => ({ label: p.name, value: p.id })),
                    ]}
                  />
                </div>

                <div className="space-y-2 shrink-0">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Priority <span className="text-rose-500">*</span>
                  </label>
                  <Select
                    size="lg"
                    value={priority}
                    onChange={(e) => {
                      const next = e.target.value as 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
                      setPriority(next);
                      if (next === 'URGENT') {
                        const now = new Date();
                        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                        setDueDate(todayStr);
                      }
                    }}
                    options={[
                      { label: 'Low', value: 'LOW' },
                      { label: 'Medium', value: 'MEDIUM' },
                      { label: 'High', value: 'HIGH' },
                      { label: 'Urgent', value: 'URGENT' },
                    ]}
                  />
                </div>

                <div className="space-y-2 shrink-0">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <DatePicker
                    size="lg"
                    menuPlacement="auto"
                    placeholder="Select due date..."
                    min={todayStr}
                    max={priority === 'URGENT' ? todayStr : undefined}
                    value={dueDate}
                    onChange={(val) => {
                      setDueDate(val);
                      if (val !== todayStr) setDueTime('');
                    }}
                  />
                </div>

                {/* Team Workload Panel */}
                <div className="flex-1 min-h-0 flex flex-col gap-2.5 pt-3 border-t border-[var(--border)]">
                  <div className="flex items-center justify-between gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      <Users className="w-3.5 h-3.5 text-brand-500" />
                      Team Workload
                    </span>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      {assignees.length} {assignees.length === 1 ? 'member' : 'members'}
                    </span>
                  </div>

                  <div className="shrink-0">
                    <Input
                      value={workloadSearch}
                      onChange={(e) => setWorkloadSearch(e.target.value)}
                      placeholder="Search by name..."
                      icon={<Search className="w-3.5 h-3.5" />}
                    />
                  </div>

                  <div className="flex-1 min-h-0 max-h-[260px] xl:max-h-none overflow-y-auto space-y-1.5 pr-1">
                    {(() => {
                      const q = workloadSearch.trim().toLowerCase();
                      const sorted = [...assignees]
                        .filter((m) => {
                          if (!q) return true;
                          const nm = (m.name || m.fullName || '').toLowerCase();
                          return nm.includes(q);
                        })
                        .sort((a, b) => {
                          const ca = a.workload?.totalPending ?? 0;
                          const cb = b.workload?.totalPending ?? 0;
                          if (ca !== cb) return ca - cb;
                          return (a.name || a.fullName || '').localeCompare(b.name || b.fullName || '');
                        });

                      if (sorted.length === 0) {
                        return (
                          <p className="text-xs text-[var(--text-muted)] text-center py-4">
                            No matching teammates found.
                          </p>
                        );
                      }

                      return sorted.map((m) => {
                        const count = m.workload?.totalPending ?? 0;
                        const tasks = m.workload?.pendingTasks || [];
                        const isExpanded = expandedWorkloadUserId === m.id;
                        const roleLabel =
                          m.role === 'ADMIN' ? 'Admin' : m.isSupervisor ? 'Supervisor' : 'User';

                        const levelBadge =
                          count === 0
                            ? {
                                label: 'Free',
                                cls: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300',
                              }
                            : count <= 2
                            ? {
                                label: 'Light',
                                cls: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300',
                              }
                            : count <= 4
                            ? {
                                label: 'Busy',
                                cls: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
                              }
                            : {
                                label: 'Overloaded',
                                cls: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300',
                              };

                        return (
                          <div
                            key={m.id}
                            className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] overflow-hidden"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedWorkloadUserId(isExpanded ? null : m.id)
                              }
                              className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition-colors"
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <ChevronRight
                                  className={cn(
                                    'w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform',
                                    isExpanded && 'rotate-90'
                                  )}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                    {m.name || m.fullName}
                                  </div>
                                  <div className="text-[11px] text-[var(--text-muted)]">
                                    {roleLabel}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-xs font-bold text-[var(--text-primary)] tabular-nums">
                                  {count}
                                </span>
                                <span
                                  className={cn(
                                    'px-2 py-0.5 rounded-full border text-[10px] font-bold',
                                    levelBadge.cls
                                  )}
                                >
                                  {levelBadge.label}
                                </span>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="px-3 pb-2.5 pt-1.5 border-t border-[var(--border)] space-y-1.5 bg-[var(--surface)]">
                                {tasks.length === 0 ? (
                                  <p className="text-[11px] text-[var(--text-muted)]">
                                    No active tasks assigned.
                                  </p>
                                ) : (
                                  tasks.map((t) => {
                                    const statusText =
                                      t.status === 'TO_DO'
                                        ? 'To Do'
                                        : t.status === 'REASSIGNED'
                                        ? 'Reassigned'
                                        : 'In Progress';
                                    const priorityText =
                                      t.priority.charAt(0) + t.priority.slice(1).toLowerCase();
                                    return (
                                      <div
                                        key={t.id}
                                        className={cn(
                                          'rounded-lg border px-2.5 py-1.5 text-[11px] space-y-0.5',
                                          t.isOverdue
                                            ? 'border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                                            : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                                        )}
                                      >
                                        <div className="font-semibold truncate">{t.title}</div>
                                        <div
                                          className={cn(
                                            'flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]',
                                            t.isOverdue
                                              ? 'text-rose-600 dark:text-rose-300'
                                              : 'text-[var(--text-secondary)]'
                                          )}
                                        >
                                          <span>{statusText}</span>
                                          <span>•</span>
                                          <span>{priorityText}</span>
                                          <span>•</span>
                                          <span>
                                            Due{' '}
                                            {new Date(t.dueAt).toLocaleDateString('en-GB', {
                                              day: '2-digit',
                                              month: 'short',
                                            })}
                                            {t.isOverdue ? ' (Overdue)' : ''}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </Card>

              {/* Action buttons directly below the right-side card */}
              <div className="pt-3 shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <Button type="button" variant="secondary" onClick={handleLeaveAttempt}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" isLoading={submitting}>
                  Create Task
                </Button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Unsaved Changes Confirmation Modal */}
      <Modal
        isOpen={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="Discard unsaved changes?"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            You have unsaved task details. Are you sure you want to leave without creating this task?
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLeaveConfirmOpen(false)}
            >
              Stay
            </Button>
            <Button type="button" variant="danger" onClick={navigateBack}>
              Discard &amp; Leave
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function CreateTaskBoardPage() {
  return (
    <Suspense fallback={<div className="h-72 rounded-2xl bg-slate-900/10 dark:bg-slate-800/40 animate-pulse" />}>
      <CreateTaskBoardContent />
    </Suspense>
  );
}
