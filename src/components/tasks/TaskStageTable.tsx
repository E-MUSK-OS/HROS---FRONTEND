'use client';

import React from 'react';
import { PriorityBadge } from '@/components/ui/Badge';
import { formatDate, formatDueDate } from '@/lib/utils';
import { Calendar, Play, RotateCcw, Forward, Trash2, User } from 'lucide-react';

interface TaskStageTableProps {
  tasks: any[];
  currentUserId?: string;
  isAdmin?: boolean;
  onRowClick: (task: any) => void;
  onStart?: (taskId: string) => void;
  onUndoStart?: (taskId: string) => void;
  onForward?: (task: any) => void;
  onDelete?: (task: any) => void;
}

export function TaskStageTable({
  tasks,
  currentUserId,
  isAdmin = false,
  onRowClick,
  onStart,
  onUndoStart,
  onForward,
  onDelete,
}: TaskStageTableProps) {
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
    const canUndoStart =
      !isAdmin &&
      currentUserId === t.assigneeId &&
      (t.status === 'IN_PROGRESS' || Boolean(t.startedAt)) &&
      t.status !== 'COMPLETED' &&
      t.status !== 'CANCELLED';
    const canFwd =
      (isAdmin || currentUserId === t.assigneeId) &&
      t.status === 'TODO' &&
      !t.startedAt;
    const canDelete = isCreator && t.status !== 'COMPLETED' && Boolean(onDelete);
    const hasActions = Boolean(
      (canStart && onStart) ||
      (canUndoStart && onUndoStart) ||
      (canFwd && onForward) ||
      (canDelete && onDelete)
    );
    return { t, fwdHistory, isFwded, canStart, canUndoStart, canFwd, canDelete, hasActions };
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
            <th className={`${showActions ? 'w-[19%]' : 'w-[22%]'} py-3 px-4 font-bold uppercase tracking-wider text-xs`}>
              Checklist Item
            </th>
            <th className={`${showActions ? 'w-[9%]' : 'w-[11%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Priority
            </th>
            <th className={`${showActions ? 'w-[14%]' : 'w-[16%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Assigned By
            </th>
            <th className={`${showActions ? 'w-[15%]' : 'w-[17%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Assigned To
            </th>
            <th className={`${showActions ? 'w-[17%]' : 'w-[19%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Due
            </th>
            <th className={`${showActions ? 'w-[13%]' : 'w-[15%]'} py-3 px-3 font-bold uppercase tracking-wider text-xs`}>
              Started
            </th>
            {showActions && (
              <th className="w-[13%] py-3 px-4 font-bold uppercase tracking-wider text-xs text-right">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#7DA0CA]/25 dark:divide-slate-800/70">
          {rowMeta.map(({ t, fwdHistory, isFwded, canStart, canUndoStart, canFwd, canDelete }) => {

            return (
              <tr
                key={t.id}
                onClick={() => onRowClick(t)}
                className="hover:bg-[#EAF4FC]/60 dark:hover:bg-slate-800/40 cursor-pointer transition-colors group"
              >
                {/* Checklist Item */}
                <td className="py-3.5 px-4 align-middle">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-bold text-[#021024] dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-300 transition truncate">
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
                  <PriorityBadge priority={t.priority} />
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

                {/* Due */}
                <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-[#1E4D7B] dark:text-slate-300">
                    <Calendar className="w-3.5 h-3.5 text-[#4F759B] dark:text-slate-400 shrink-0" />
                    <span>{formatDueDate(t.dueDate)}</span>
                  </span>
                </td>

                {/* Started */}
                <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                  {t.startedAt ? (
                    <span className="text-[13px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      Started {formatDate(t.startedAt)}
                    </span>
                  ) : t.status === 'TODO' ? (
                    <span className="text-[13px] text-slate-600 dark:text-slate-400 font-medium">
                      Not started yet
                    </span>
                  ) : (
                    <span className="text-[13px] text-slate-500 dark:text-slate-400">—</span>
                  )}
                </td>

                {/* Actions */}
                {showActions && (
                <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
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
                    {canUndoStart && onUndoStart && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUndoStart(t.id);
                        }}
                        className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-300 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60 dark:border-amber-800/60 text-xs font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                        title="Undo Start - Reset to To Do"
                      >
                        <RotateCcw className="w-3 h-3" /> Undo Start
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
    </div>
  );
}
