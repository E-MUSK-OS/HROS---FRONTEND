'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Input';
import { PriorityBadge } from '@/components/ui/Badge';
import { formatDate, formatDueDate } from '@/lib/utils';
import { Calendar, Play, RotateCcw, Forward, Trash2, User } from 'lucide-react';

interface TaskCardProps {
  task: any;
  currentUserId?: string;
  isAdmin?: boolean;
  className?: string;
  draggableEnabled?: boolean;
  isDragged?: boolean;
  onDragStart?: (e: React.DragEvent, taskId: string) => void;
  onDragEnd?: () => void;
  onClick?: () => void;
  onStart?: (taskId: string) => void;
  onUndoStart?: (taskId: string) => void;
  onForward?: (task: any) => void;
  onDelete?: (task: any) => void;
  onStatusChange?: (taskId: string, status: string) => void;
}

export function TaskCard({
  task: t,
  currentUserId,
  isAdmin = false,
  className = '',
  draggableEnabled = false,
  isDragged = false,
  onDragStart,
  onDragEnd,
  onClick,
  onStart,
  onUndoStart,
  onForward,
  onDelete,
  onStatusChange,
}: TaskCardProps) {
  const fwdHistory = Array.isArray(t.forwardHistory)
    ? t.forwardHistory
    : typeof t.forwardHistory === 'string'
    ? JSON.parse(t.forwardHistory || '[]')
    : [];
  const isFwded = fwdHistory.length > 0;
  const isCreator = Boolean(currentUserId && (t.creatorId === currentUserId || t.creator?.id === currentUserId));
  const canStart = !isAdmin && currentUserId === t.assigneeId && t.status === 'TODO' && !t.startedAt;
  const canUndoStart =
    !isAdmin &&
    currentUserId === t.assigneeId &&
    (t.status === 'IN_PROGRESS' || Boolean(t.startedAt)) &&
    t.status !== 'COMPLETED' &&
    t.status !== 'CANCELLED';
  const canFwd =
    (isAdmin || currentUserId === t.assigneeId) &&
    t.status !== 'COMPLETED' &&
    t.status !== 'CANCELLED';

  const canDrag =
    draggableEnabled &&
    isCreator &&
    t.status !== 'COMPLETED' &&
    (Boolean(t.startedAt) || t.status !== 'TODO');

  return (
    <Card
      hoverEffect
      draggable={canDrag}
      onDragStart={(e) => {
        if (!canDrag) return;
        onDragStart?.(e, t.id);
      }}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`flex flex-col justify-between p-3 bg-slate-850 border border-slate-700/80 shadow-md gap-2 ${
        canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } hover:border-brand-500/60 hover:shadow-lg transition group ${
        isDragged ? 'opacity-50 scale-[0.98]' : ''
      } ${className}`}
    >
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-bold text-[#021024] dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-300 transition line-clamp-2">
            {t.title}
          </span>
          <PriorityBadge priority={t.priority} />
        </div>

        {t.project && (
          <p className="text-[10px] font-semibold text-[#1E4D7B] dark:text-slate-400 truncate">
            📁 {t.project.name}
          </p>
        )}

        {t.creator?.fullName && (
          <div className="flex items-center gap-1 text-[10px] text-[#1E4D7B] dark:text-slate-400 truncate">
            <User className="w-3 h-3 shrink-0 text-[#4F759B] dark:text-slate-500" />
            <span className="truncate">
              Assigned by <strong className="font-semibold text-[#052659] dark:text-slate-200">{t.creator.fullName}</strong>
            </span>
          </div>
        )}

        {/* Started Indicator */}
        {t.startedAt ? (
          <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
            <span>Started {formatDate(t.startedAt)}</span>
          </div>
        ) : t.status === 'TODO' ? (
          <div className="text-[10px] text-slate-500 font-medium">
            Not started yet
          </div>
        ) : null}

        {/* Forwarded Indicator */}
        {isFwded && (
          <div className="flex items-center gap-1 text-[10px] text-brand-700 dark:text-brand-300 font-medium bg-brand-500/10 dark:bg-brand-950/60 border border-brand-500/25 dark:border-brand-800/40 rounded px-1.5 py-0.5 truncate">
            <Forward className="w-3 h-3 text-brand-600 dark:text-brand-400 shrink-0" />
            <span className="truncate">
              From: {t.initialAssignee?.fullName || fwdHistory[0]?.fromUserName || 'Colleague'}
            </span>
          </div>
        )}
      </div>

      <div className="mt-auto space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/60 text-[10px] text-[#1E4D7B] dark:text-slate-400">
          <span className="flex items-center gap-1 whitespace-nowrap shrink-0">
            <Calendar className="w-3 h-3 text-slate-500 shrink-0" />
            {formatDueDate(t.dueDate)}
          </span>
          <span className="text-[#052659] dark:text-slate-300 font-medium min-w-0 flex items-center gap-1.5">
            <span className="truncate">{t.assignee?.fullName || 'Unassigned'}</span>
            {t.assignee?.userCode && (
              <span className="text-[9px] font-mono font-bold text-brand-600 dark:text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded border border-brand-500/20 shrink-0 whitespace-nowrap">
                {t.assignee.userCode}
              </span>
            )}
          </span>
        </div>

      {/* Quick Actions (Start, Undo Start, Forward, Delete) */}
      {(canStart || canUndoStart || canFwd || (isCreator && t.status !== 'COMPLETED' && Boolean(onDelete))) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-800/50">
          {canStart && onStart && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStart(t.id);
              }}
              className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-900 text-[10px] font-bold transition flex items-center gap-1"
            >
              <Play className="w-2.5 h-2.5 fill-current" /> Start
            </button>
          )}
          {canUndoStart && onUndoStart && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onUndoStart(t.id);
              }}
              className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 dark:border-amber-800/60 text-[10px] font-semibold transition flex items-center gap-1"
              title="Undo Start - Reset to To Do"
            >
              <RotateCcw className="w-2.5 h-2.5" /> Undo Start
            </button>
          )}
          {canFwd && onForward && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onForward(t);
              }}
              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-white dark:border-slate-700 text-[10px] font-medium transition flex items-center gap-1"
            >
              <Forward className="w-2.5 h-2.5" /> Forward
            </button>
          )}
          {isCreator && t.status !== 'COMPLETED' && onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(t);
              }}
              className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:hover:bg-rose-900/60 dark:border-rose-800/60 text-[10px] font-semibold transition flex items-center gap-1 ml-auto"
              title="Delete Task (Creator only)"
            >
              <Trash2 className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400" /> Delete
            </button>
          )}
        </div>
      )}

      {/* Fast Kanban move action (Task Assignor - only after task is started) */}
      {isCreator && t.status !== 'COMPLETED' && (Boolean(t.startedAt) || t.status !== 'TODO') && onStatusChange && (
        <div
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          className="pt-2 flex items-center justify-between text-[10px] border-t border-slate-800/50 gap-2 relative z-10"
        >
          <span className="text-slate-500 shrink-0 font-medium">Move:</span>
          <div
            className="w-36"
            draggable={false}
            onDragStart={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <Select
              size="sm"
              menuPlacement="top"
              value={t.status}
              onChange={(e) => onStatusChange(t.id, e.target.value)}
              options={[
                { label: 'To Do', value: 'TODO' },
                { label: 'In Progress', value: 'IN_PROGRESS' },
                { label: 'In Review', value: 'IN_REVIEW' },
                { label: 'Completed', value: 'COMPLETED' },
              ]}
            />
          </div>
        </div>
      )}
      </div>
    </Card>
  );
}

