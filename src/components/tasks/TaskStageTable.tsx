'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { PriorityBadge } from '@/components/ui/Badge';
import { PrioritySelectPill, type TaskPriorityValue } from '@/components/tasks/PrioritySelectPill';
import { formatDate, formatDueDate, cn } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';
import { Play, Forward, Trash2, User, Eye, X } from 'lucide-react';

interface TaskStageTableProps {
  tasks: any[];
  currentUserId?: string;
  isAdmin?: boolean;
  onRowClick: (task: any) => void;
  onDetail?: (task: any) => void;
  onStart?: (taskId: string) => void;
  onUndoStart?: (taskId: string) => void;
  onForward?: (task: any) => void;
  onDelete?: (task: any) => void;
  onPriorityChange?: (task: any, priority: TaskPriorityValue) => void | Promise<void>;
}

export function TaskStageTable({
  tasks,
  currentUserId,
  isAdmin = false,
  onRowClick,
  onDetail,
  onStart,
  onUndoStart,
  onForward,
  onDelete,
  onPriorityChange,
}: TaskStageTableProps) {
  const [openDetailTask, setOpenDetailTask] = useState<any | null>(null);
  const [detailCoords, setDetailCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    maxHeight: number;
    openUpward: boolean;
  } | null>(null);
  const [detailNowTick, setDetailNowTick] = useState<number>(() => Date.now());
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const detailMenuRef = useRef<HTMLDivElement | null>(null);

  const updateDetailPlacement = useCallback(() => {
    const el = detailTriggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const edgePad = 24;
    const popoverWidth = Math.min(390, window.innerWidth - edgePad * 2);
    const estimatedHeight = 230;
    const spaceBelow = window.innerHeight - edgePad - rect.bottom - 6;
    const spaceAbove = rect.top - edgePad - 6;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const available = openUpward ? spaceAbove : spaceBelow;
    const left = Math.max(
      edgePad,
      Math.min(rect.right - popoverWidth, window.innerWidth - edgePad - popoverWidth)
    );
    setDetailCoords({
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? window.innerHeight - rect.top + 6 : undefined,
      left,
      maxHeight: Math.max(160, available),
      openUpward,
    });
  }, []);

  useEffect(() => {
    if (!openDetailTask) {
      setDetailCoords(null);
      return;
    }
    updateDetailPlacement();
    const onResizeOrScroll = () => updateDetailPlacement();
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        detailTriggerRef.current?.contains(target) ||
        detailMenuRef.current?.contains(target)
      ) {
        return;
      }
      setOpenDetailTask(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDetailTask(null);
    };
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, { capture: true, passive: true });
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, { capture: true });
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openDetailTask, updateDetailPlacement]);

  useEffect(() => {
    if (!openDetailTask?.isTimerRunning) return;
    setDetailNowTick(Date.now());
    const id = setInterval(() => setDetailNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [openDetailTask]);

  useLockBackgroundScroll(Boolean(openDetailTask), detailTriggerRef, detailMenuRef);
  const rowMeta = tasks.map((t) => {
    const fwdHistory = Array.isArray(t.forwardHistory)
      ? t.forwardHistory
      : typeof t.forwardHistory === 'string'
      ? JSON.parse(t.forwardHistory || '[]')
      : [];
    const isFwded = fwdHistory.length > 0;
    const isCreator = Boolean(
      currentUserId && (t.creatorId === currentUserId || t.creator?.id === currentUserId)
    );
    const canStart =
      !isAdmin && currentUserId === t.assigneeId && t.status === 'TODO' && !t.startedAt;
    const canFwd =
      (isAdmin || isCreator || currentUserId === t.assigneeId) &&
      t.status === 'TODO' &&
      !t.startedAt;
    const isFinalized =
      t.status === 'COMPLETED' && Boolean(t.dueDate) && new Date(t.dueDate).getTime() < Date.now();
    const canDelete = (isAdmin || isCreator) && !isFinalized && Boolean(onDelete);
    const hasActions = Boolean(
      onDetail ||
      (canStart && onStart) ||
      (canFwd && onForward) ||
      (canDelete && onDelete)
    );
    return { t, fwdHistory, isFwded, canStart, canFwd, canDelete, hasActions };
  });

  const showActions = rowMeta.some((r) => r.hasActions);

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#7DA0CA]/35 dark:border-slate-800 bg-white/70 dark:bg-slate-950/30 custom-scrollbar">
      <table
        className={`w-full table-fixed text-left text-sm ${
          showActions ? 'min-w-[1180px]' : 'min-w-[1040px]'
        }`}
      >
        <thead className="bg-[#EAF4FC] dark:bg-slate-950/70 border-b border-[#7DA0CA]/35 dark:border-slate-800 text-[#052659] dark:text-slate-300">
          <tr>
            <th className={`${showActions ? 'w-[28%]' : 'w-[32%]'} py-3 px-4 font-bold uppercase tracking-wider text-xs`}>
              Checklist Item
            </th>
            <th className={`${showActions ? 'w-[12%]' : 'w-[14%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Priority
            </th>
            <th className={`${showActions ? 'w-[18%]' : 'w-[25%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Assigned By
            </th>
            <th className={`${showActions ? 'w-[20%]' : 'w-[29%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Assigned To
            </th>
            {showActions && (
              <th className="w-[22%] py-3 px-4 font-bold uppercase tracking-wider text-xs text-center">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#7DA0CA]/25 dark:divide-slate-800/70">
          {rowMeta.map(({ t, fwdHistory, isFwded, canStart, canFwd, canDelete }) => {

            return (
              <tr
                key={t.id}
                onClick={() => onRowClick(t)}
                className="hover:bg-[#EAF4FC]/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors group"
              >
                {/* Checklist Item */}
                <td className="py-3.5 px-4 align-middle">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[#021024] dark:text-white truncate">
                      {t.title}
                    </div>
                    {t.project && (
                      <div className="text-xs font-semibold text-[#1E4D7B] dark:text-slate-400 truncate">
                        📁 {t.project.name}
                      </div>
                    )}
                  </div>
                </td>

                {/* Priority */}
                <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                  <PrioritySelectPill
                    priority={t.priority}
                    canEdit={Boolean(onPriorityChange && (isAdmin || (currentUserId && t.creatorId === currentUserId)))}
                    disabled={t.status !== 'TODO' || Boolean(t.isTimerRunning)}
                    onChange={(next) => onPriorityChange?.(t, next)}
                  />
                </td>

                {/* Assigned By */}
                <td className="py-3.5 px-3 align-middle">
                  {t.creator?.fullName ? (
                    <div className="flex items-center gap-1.5 text-[13px] text-[#052659] dark:text-slate-200 font-medium min-w-0">
                      <User className="w-3.5 h-3.5 shrink-0 text-[#4F759B] dark:text-slate-500" />
                      <span className="truncate">{t.creator.fullName}</span>
                    </div>
                  ) : (
                    <span className="text-[13px] text-slate-400">—</span>
                  )}
                </td>

                {/* Assigned To */}
                <td className="py-3.5 px-3 align-middle">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-[13px] text-[#052659] dark:text-slate-200 font-medium min-w-0">
                      <span className="truncate">{t.assignee?.fullName || 'Unassigned'}</span>
                      {t.assignee?.userCode && (
                        <span className="text-[10px] font-mono font-bold text-brand-600 dark:text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded border border-brand-500/20 shrink-0 whitespace-nowrap">
                          {t.assignee.userCode}
                        </span>
                      )}
                    </div>
                    {isFwded && (
                      <div className="inline-flex items-center gap-1 max-w-full text-[11px] text-brand-700 dark:text-brand-300 font-medium bg-brand-500/10 dark:bg-brand-950/60 border border-brand-500/25 dark:border-brand-800/40 rounded px-1.5 py-0.5 truncate">
                        <Forward className="w-3 h-3 text-brand-600 dark:text-brand-400 shrink-0" />
                        <span className="truncate">
                          From: {t.initialAssignee?.fullName || fwdHistory[0]?.fromUserName || 'Colleague'}
                        </span>
                      </div>
                    )}
                  </div>
                </td>

                {/* Actions */}
                {showActions && (
                <td className="py-3.5 px-4 align-middle text-center whitespace-nowrap">
                  <div className="inline-flex items-center justify-center gap-1.5">
                    {canStart && onStart && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStart(t.id);
                        }}
                        className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-900 text-xs font-bold transition inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" /> Start
                      </button>
                    )}
                    {canFwd && onForward && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onForward(t);
                        }}
                        className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white dark:border-slate-700 text-xs font-medium transition inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Forward className="w-3 h-3" /> Forward
                      </button>
                    )}
                    {onDetail && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (openDetailTask?.id === t.id) {
                            setOpenDetailTask(null);
                            return;
                          }
                          detailTriggerRef.current = e.currentTarget;
                          setOpenDetailTask(t);
                        }}
                        className={cn(
                          'px-2.5 py-1 rounded-md border text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer',
                          openDetailTask?.id === t.id
                            ? 'bg-[#052659] text-white border-[#052659] dark:bg-sky-600 dark:border-sky-500'
                            : 'bg-sky-50 text-[#052659] hover:bg-sky-100 border-[#7DA0CA]/60 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700 dark:border-slate-700'
                        )}
                        title="View Task Details"
                      >
                        <Eye className="w-3 h-3" /> Detail
                      </button>
                    )}
                    {canDelete && onDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(t);
                        }}
                        className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60 dark:border-rose-800/60 text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                        title="Delete Task (Creator only)"
                      >
                        <Trash2 className="w-3 h-3 text-rose-600 dark:text-rose-400" /> Delete
                      </button>
                    )}
                  </div>
                </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      {openDetailTask &&
        detailCoords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={detailMenuRef}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: detailCoords.top,
              bottom: detailCoords.bottom,
              left: detailCoords.left,
              maxHeight: `${detailCoords.maxHeight}px`,
              zIndex: 9999,
            }}
            className={cn(
              'w-[390px] max-w-[calc(100vw-32px)] overflow-y-auto overflow-x-hidden rounded-2xl border border-[#7DA0CA]/50 dark:border-slate-700 bg-white dark:bg-[#071528] shadow-2xl p-4 space-y-3 text-sm animate-in fade-in zoom-in-95 duration-150',
              detailCoords.openUpward ? 'origin-bottom-right' : 'origin-top-right'
            )}
          >
            {(() => {
              const baseSecs = Number(openDetailTask.durationSeconds || 0);
              const liveSecs = openDetailTask.isTimerRunning
                ? baseSecs +
                  Math.max(
                    0,
                    Math.floor(
                      (detailNowTick - Number(openDetailTask.timerFetchedAtMs || detailNowTick)) /
                        1000
                    )
                  )
                : baseSecs;
              const allottedMins = Number(openDetailTask.allottedMinutes || 0);
              const hasAllotted = allottedMins > 0;
              const allottedHrs = String(Math.floor(allottedMins / 60)).padStart(2, '0');
              const allottedRemMins = String(allottedMins % 60).padStart(2, '0');
              const curHrs = String(Math.floor(liveSecs / 3600)).padStart(2, '0');
              const curMins = String(Math.floor((liveSecs % 3600) / 60)).padStart(2, '0');
              const curSecs = String(liveSecs % 60).padStart(2, '0');

              return (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                        Task Checklist Item
                      </p>
                      <p className="text-sm font-bold text-[#021024] dark:text-white mt-0.5 break-words">
                        {openDetailTask.title || '—'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpenDetailTask(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                      aria-label="Close details"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#7DA0CA]/25 dark:border-slate-800">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                        Due Date
                      </p>
                      <p className="text-xs font-semibold text-[#052659] dark:text-slate-200 mt-0.5">
                        {openDetailTask.dueDate ? formatDueDate(openDetailTask.dueDate) : '—'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                        Assigned Date
                      </p>
                      <p className="text-xs font-semibold text-[#052659] dark:text-slate-200 mt-0.5">
                        {openDetailTask.createdAt ? formatDate(openDetailTask.createdAt) : '—'}
                      </p>
                    </div>
                  </div>

                  {hasAllotted ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-2 border-t border-[#7DA0CA]/25 dark:border-slate-800">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                          Task Duration (HH : MM)
                        </p>
                        <p className="text-sm font-bold tabular-nums text-[#052659] dark:text-sky-400 mt-0.5">
                          {allottedHrs} : {allottedRemMins}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                          Current Duration (HH : MM)
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <p className="text-sm font-bold tabular-nums text-[#052659] dark:text-sky-400 whitespace-nowrap">
                            {curHrs} : {curMins}
                            {(openDetailTask.isTimerRunning || liveSecs > 0) && (
                              <span className="text-xs font-semibold text-[#1E4D7B] dark:text-slate-400 ml-1">
                                : {curSecs}
                              </span>
                            )}
                          </p>
                          {openDetailTask.isTimerRunning && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                              Running
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-[#7DA0CA]/25 dark:border-slate-800">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-slate-400">
                        Task Duration (HH : MM)
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <p className="text-sm font-bold tabular-nums text-[#052659] dark:text-sky-400 whitespace-nowrap">
                          {curHrs} : {curMins}
                          {(openDetailTask.isTimerRunning || liveSecs > 0) && (
                            <span className="text-xs font-semibold text-[#1E4D7B] dark:text-slate-400 ml-1">
                              : {curSecs}
                            </span>
                          )}
                        </p>
                        {openDetailTask.isTimerRunning && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                            Running
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>,
          document.body
        )}
    </div>
  );
}
