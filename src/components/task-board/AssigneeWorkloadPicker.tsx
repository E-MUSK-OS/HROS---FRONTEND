'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';
import { Search, ChevronDown, ChevronRight, Clock, AlertTriangle, Check } from 'lucide-react';

export interface AssigneePendingTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string;
  isOverdue: boolean;
}

export interface AssigneeWorkload {
  totalPending: number;
  toDo: number;
  inProgress: number;
  review: number;
  pendingTasks: AssigneePendingTask[];
}

export type TaskPriorityKey = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface WorkloadMember {
  id: string;
  name?: string;
  fullName?: string;
  email?: string;
  role: string;
  isSupervisor?: boolean;
  workload?: AssigneeWorkload;
  unfinishedByPriority?: Record<TaskPriorityKey, number>;
  priorityLimits?: Record<TaskPriorityKey, number | null>;
}

function getRoleLabel(member: { role: string; isSupervisor?: boolean }): string {
  if (member.role === 'ADMIN') return 'Admin';
  if (member.isSupervisor) return 'Supervisor';
  return 'User';
}

const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  TO_DO: {
    label: 'To Do',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  IN_PROGRESS: {
    label: 'In Progress',
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
  REVIEW: {
    label: 'Review',
    cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  },
  REASSIGNED: {
    label: 'Reassigned',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

const PRIORITY_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  LOW: {
    label: 'Low',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  MEDIUM: {
    label: 'Medium',
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
  HIGH: {
    label: 'High',
    cls: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  },
  URGENT: {
    label: 'Urgent',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

interface AssigneeWorkloadPickerProps {
  value: string;
  members: WorkloadMember[];
  onChange: (id: string) => void;
  hasError?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  activePriority?: TaskPriorityKey;
  draftAssignedCounts?: Record<string, number>;
  onLimitReached?: (message: string) => void;
}

export function AssigneeWorkloadPicker({
  value,
  members,
  onChange,
  hasError,
  placeholder = 'Assign to...',
  className,
  disabled = false,
  activePriority,
  draftAssignedCounts,
  onLimitReached,
}: AssigneeWorkloadPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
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
    const boundsBottom = dialogRect
      ? Math.min(window.innerHeight - 8, dialogRect.bottom - 8)
      : window.innerHeight - 8;
    const boundsLeft = dialogRect ? Math.max(8, dialogRect.left + 8) : 8;
    const boundsRight = dialogRect
      ? Math.min(window.innerWidth - 8, dialogRect.right - 8)
      : window.innerWidth - 8;

    const desiredWidth = Math.max(360, rect.width);
    const menuWidth = Math.min(desiredWidth, boundsRight - boundsLeft);
    const spaceBelow = boundsBottom - rect.bottom - 6;
    const spaceAbove = rect.top - boundsTop - 6;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const rawSpace = openUp ? spaceAbove : spaceBelow;
    const availableHeight = Math.max(110, Math.min(420, rawSpace));
    const left = Math.max(boundsLeft, Math.min(rect.right - menuWidth, boundsRight - menuWidth));

    setCoords({
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      left,
      width: menuWidth,
      maxHeight: availableHeight,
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
    const onScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePos();
    };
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

  const toggleExpand = (e: React.MouseEvent, memberId: string) => {
    e.stopPropagation();
    setExpandedIds((prev) => ({ ...prev, [memberId]: !prev[memberId] }));
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((o) => !o);
        }}
        className={cn(
          'px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-1.5 w-full sm:w-[215px] shrink-0 bg-[var(--input-bg)] transition-colors',
          disabled
            ? 'opacity-60 cursor-not-allowed border-[var(--input-border)] text-[var(--text-secondary)]'
            : hasError
            ? 'border-rose-500 text-rose-600 dark:text-rose-400'
            : 'border-[var(--input-border)] hover:border-[var(--input-border-hover)] text-[var(--text-primary)]',
          className
        )}
      >
        <span className={cn('truncate', !selected && 'text-[var(--placeholder)]')}>
          {selected
            ? `${selected.name || selected.fullName} (${getRoleLabel(selected)})`
            : placeholder}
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
              maxHeight: coords.maxHeight,
              zIndex: 9999,
            }}
            className="tb-portal-menu rounded-2xl border border-slate-200 dark:border-[#1E4D7B]/70 bg-white dark:bg-[#071528] shadow-2xl p-2.5 flex flex-col gap-2 overflow-hidden"
          >
            <div className="shrink-0">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or role..."
                icon={<Search className="w-3.5 h-3.5" />}
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-1 pr-0.5">
              {filtered.map((member) => {
                const isSelected = member.id === value;
                const displayName = member.name || member.fullName || 'Teammate';
                const wl = member.workload || {
                  totalPending: 0,
                  toDo: 0,
                  inProgress: 0,
                  review: 0,
                  pendingTasks: [],
                };
                const isExpanded = Boolean(expandedIds[member.id]);
                const limitVal = activePriority ? (member.priorityLimits?.[activePriority] ?? null) : null;
                const existingPriorityCount = activePriority ? (member.unfinishedByPriority?.[activePriority] ?? 0) : 0;
                const draftCount = draftAssignedCounts?.[member.id] ?? 0;
                const totalForPriority = existingPriorityCount + draftCount;
                const isAtLimit = limitVal !== null && totalForPriority >= limitVal;

                const handleSelect = () => {
                  if (member.id !== value && isAtLimit && activePriority && limitVal !== null) {
                    onLimitReached?.(
                      `${displayName} already has ${totalForPriority} of ${limitVal} ${activePriority.toLowerCase()} tasks.`
                    );
                    return;
                  }
                  onChange(member.id);
                  setOpen(false);
                  setSearch('');
                };

                return (
                  <div
                    key={member.id}
                    className={cn(
                      'rounded-xl border transition-colors',
                      isSelected
                        ? 'border-brand-500/50 bg-brand-500/10 dark:bg-brand-500/15'
                        : isAtLimit
                        ? 'border-rose-200/70 dark:border-rose-500/30 bg-rose-50/40 dark:bg-rose-500/5'
                        : 'border-transparent hover:border-slate-200 dark:hover:border-[#1E4D7B]/60 hover:bg-slate-50 dark:hover:bg-[#0D213D]'
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={handleSelect}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelect();
                        }
                      }}
                      className="w-full text-left px-2.5 py-2 flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isSelected && <Check className="w-3.5 h-3.5 text-brand-500 shrink-0" />}
                          <span className="text-xs font-bold !text-[#052659] dark:!text-white truncate">
                            {displayName}
                          </span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full border border-slate-200 dark:border-[#1E4D7B]/70 bg-slate-100 dark:bg-[#0C2140] text-slate-700 dark:text-slate-300 shrink-0">
                            {getRoleLabel(member)}
                          </span>
                          {wl.totalPending === 0 ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                              Free
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                              {wl.totalPending} pending
                            </span>
                          )}
                          {isAtLimit && limitVal !== null && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 shrink-0">
                              {totalForPriority}/{limitVal} limit
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>To Do: <strong className="text-slate-700 dark:text-slate-200">{wl.toDo}</strong></span>
                          <span>In Progress: <strong className="text-blue-600 dark:text-blue-300">{wl.inProgress}</strong></span>
                        </div>
                      </div>

                      {wl.totalPending > 0 && (
                        <button
                          type="button"
                          onClick={(e) => toggleExpand(e, member.id)}
                          aria-label={isExpanded ? 'Collapse pending tasks' : 'Expand pending tasks'}
                          title={isExpanded ? 'Hide pending tasks' : 'View pending tasks'}
                          className="p-1 rounded-lg border border-slate-200 dark:border-[#1E4D7B]/60 bg-white dark:bg-[#071528] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#13335C] shrink-0 mt-0.5"
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && wl.pendingTasks.length > 0 && (
                      <div className="px-2.5 pb-2 pt-1 border-t border-slate-200/70 dark:border-[#1E4D7B]/50 space-y-1.5">
                        {wl.pendingTasks.map((pt) => {
                          const st = STATUS_BADGE_MAP[pt.status] || STATUS_BADGE_MAP.IN_PROGRESS;
                          const pri = PRIORITY_BADGE_MAP[pt.priority] || PRIORITY_BADGE_MAP.MEDIUM;
                          const dueObj = new Date(pt.dueAt);
                          const dueStr = isNaN(dueObj.getTime())
                            ? ''
                            : dueObj.toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                              });
                          return (
                            <div
                              key={pt.id}
                              onClick={() => {
                                onChange(member.id);
                                setOpen(false);
                                setSearch('');
                              }}
                              className={cn(
                                'rounded-lg border px-2 py-1.5 text-[11px] space-y-1 cursor-pointer transition-colors',
                                pt.isOverdue
                                  ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/30'
                                  : 'border-slate-200/80 dark:border-[#1E4D7B]/50 bg-white/80 dark:bg-[#081A33]'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={cn(
                                    'font-semibold truncate',
                                    pt.isOverdue
                                      ? '!text-rose-700 dark:!text-rose-300'
                                      : '!text-[#052659] dark:!text-slate-100'
                                  )}
                                >
                                  {pt.title}
                                </span>
                                {pt.isOverdue && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                                    <AlertTriangle className="w-2.5 h-2.5" />
                                    Overdue
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={cn('px-1.5 py-0.5 rounded-full text-[9px] font-semibold border', st.cls)}>
                                  {st.label}
                                </span>
                                <span className={cn('px-1.5 py-0.5 rounded-full text-[9px] font-semibold border', pri.cls)}>
                                  {pri.label}
                                </span>
                                {dueStr && (
                                  <span
                                    className={cn(
                                      'inline-flex items-center gap-1 text-[10px] ml-auto',
                                      pt.isOverdue
                                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                        : 'text-slate-500 dark:text-slate-400'
                                    )}
                                  >
                                    <Clock className="w-2.5 h-2.5" />
                                    {dueStr}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {filtered.length === 0 && (
                <div className="px-2 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                  No matching members
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
