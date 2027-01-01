'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';
import {
  Plus,
  Search,
  ChevronDown,
  Check,
  Trash2,
  Pencil,
  MessageSquareText,
} from 'lucide-react';

interface DraftChecklistItem {
  localId: string;
  text: string;
  remark: string;
  assigneeId: string;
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

interface CreateTaskBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProjectId?: string;
  onCreated?: () => void | Promise<void>;
}

export function CreateTaskBoardModal({
  isOpen,
  onClose,
  defaultProjectId = '',
  onCreated,
}: CreateTaskBoardModalProps) {
  const { toast: addToast } = useToast();

  const [existingTitles, setExistingTitles] = useState<Array<{ id: string; title: string; normalizedTitle: string }>>([]);
  const [assignees, setAssignees] = useState<Array<any>>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingMeta, setLoadingMeta] = useState(false);

  const [titleInput, setTitleInput] = useState('');
  const [titleDropdownOpen, setTitleDropdownOpen] = useState(false);
  const titleContainerRef = useRef<HTMLDivElement>(null);

  const [projectId, setProjectId] = useState(defaultProjectId);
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
    if (!isOpen) return;
    setFormError(null);
    setTitleInput('');
    setProjectId(defaultProjectId || '');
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
  }, [isOpen, defaultProjectId, addToast]);

  useEffect(() => {
    if (!isOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (titleContainerRef.current && !titleContainerRef.current.contains(e.target as Node)) {
        setTitleDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [isOpen]);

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
        projectId: projectId || null,
        priority,
        dueAt: localDue.toISOString(),
        items: items.map((it) => ({
          text: it.text.trim(),
          ...(it.remark.trim() ? { remark: it.remark.trim() } : {}),
          assigneeId: it.assigneeId,
        })),
      });
      addToast('Task created successfully', 'success');
      onClose();
      if (onCreated) {
        await onCreated();
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Task"
      maxWidth="2xl"
      className="min-h-[560px]"
    >
      {loadingMeta ? (
        <div className="h-72 bg-slate-900/20 dark:bg-slate-800/40 rounded-xl animate-pulse" />
      ) : (
        <form onSubmit={handleCreateSubmit} className="flex flex-col min-h-[470px] max-h-[82dvh]">
          <div className="flex flex-col gap-[14px] overflow-y-auto pr-1 flex-1 min-h-0">
            {formError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-600 dark:text-rose-400">
                {formError}
              </div>
            )}

            {/* Row 3: Task Checklist Items full-width tile */}
            <div className="rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-2.5">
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

              {/* Added checklist items (scrollable list) */}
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
                                  members={assignees}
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
            {/* Row 1: Task Title tile (2/3) + Project tile (1/3) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
              <div
                ref={titleContainerRef}
                className="md:col-span-2 rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-1.5"
              >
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
                        className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-[#12315A] flex items-center justify-between gap-2 transition-colors cursor-pointer"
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
                        className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-brand-600 dark:text-brand-300 hover:bg-slate-100 dark:hover:bg-[#12315A] flex items-center gap-2 transition-colors cursor-pointer"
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

              <div className="rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Project
                </label>
                <Select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  options={[
                    { label: 'Without Project', value: '' },
                    ...projects.map((p) => ({ label: p.name, value: p.id })),
                  ]}
                />
              </div>
            </div>

            {/* Row 2: Priority, Due Date, Due Time in three equal tiles */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
              <div className="rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-1.5">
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

              <div className="rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Due Date <span className="text-rose-500">*</span>
                </label>
                <DatePicker placeholder="Select due date..." value={dueDate} onChange={setDueDate} />
              </div>

              <div className="rounded-[18px] p-4 border border-[var(--border)] bg-[var(--surface-elevated)]/60 space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Due Time <span className="text-rose-500">*</span>
                </label>
                <TimePicker placeholder="Select due time..." value={dueTime} onChange={setDueTime} />
              </div>
            </div>

          </div>

          {/* Cancel and Create Task, bottom right */}
          <div className="flex justify-end gap-3 pt-4 mt-4 border-t border-[var(--border)] shrink-0">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Create Task
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
