'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatDateTime, formatDueDate, getInitials } from '@/lib/utils';
import Link from 'next/link';
import {
  CheckSquare,
  Calendar,
  Clock,
  User,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Upload,
  MessageSquare,
  Activity,
  Send,
  Paperclip,
  Play,
  Forward,
  RotateCcw,
  History,
  UserCheck,
  CornerDownRight,
  ArrowRight,
  Sparkles,
  AlertCircle,
  Trash2,
} from 'lucide-react';

export default function TaskDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { user, isAdmin, isSupervisor, hasPermission } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Comment input
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  // Inline Report Review state
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null);
  const [reportFeedbackMap, setReportFeedbackMap] = useState<Record<string, string>>({});

  // Submit Report Modal
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reportedProgress, setReportedProgress] = useState(100);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Start Task state
  const [startingTask, setStartingTask] = useState(false);
  const [undoingStart, setUndoingStart] = useState(false);
  const [reassigningTask, setReassigningTask] = useState(false);

  // Forward Task Modal state
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [forwardToUserId, setForwardToUserId] = useState('');
  const [forwardReason, setForwardReason] = useState('');
  const [forwarding, setForwarding] = useState(false);
  const [colleaguesList, setColleaguesList] = useState<any[]>([]);

  // Delete Task state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchTask = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.tasks.get(id);
      setTask(res.task);
    } catch (err: any) {
      toastError(err.message || 'Failed to load task details');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchTask();
    }
  }, [id]);

  // Real-time live update for this specific task
  useEffect(() => {
    if (!socket || !id) return;

    const handleTaskUpdated = (data: any) => {
      if (!data || data.id === id) {
        fetchTask(true);
      }
    };

    socket.on('task:updated', handleTaskUpdated);

    return () => {
      socket.off('task:updated', handleTaskUpdated);
    };
  }, [socket, id]);

  const checklists = task?.checklists || [];
  const totalChecklists = checklists.length;
  const completedChecklists = checklists.filter((c: any) => c.isCompleted).length;
  const allChecklistsCompleted = totalChecklists === 0 || completedChecklists === totalChecklists;
  const remainingCount = totalChecklists - completedChecklists;

  // Accurate live progress based on task lifecycle & checklist completion
  const displayProgress =
    task?.status === 'COMPLETED'
      ? 100
      : task?.status === 'TODO'
      ? 0
      : totalChecklists > 0
      ? Math.round((completedChecklists / totalChecklists) * 100)
      : task?.progress || 0;

  const isTaskCompleted = task?.status === 'COMPLETED';
  const isTaskInReview = task?.status === 'IN_REVIEW';
  const isTaskLocked = isTaskCompleted || isTaskInReview;
  const isTaskStarted = Boolean(task?.startedAt) || Boolean(task?.status && task.status !== 'TODO');

  const handleToggleChecklist = async (itemId: string, currentState: boolean) => {
    if (isTaskCompleted) {
      toastError('Completed tasks are locked and cannot be edited.');
      return;
    }
    if (!isTaskStarted) {
      toastError('Please start the task first before editing checklist items.');
      return;
    }
    const nextState = !currentState;
    setTask((prev: any) => ({
      ...prev,
      checklists: (prev.checklists || []).map((c: any) =>
        c.id === itemId ? { ...c, isCompleted: nextState } : c
      ),
    }));

    try {
      await api.tasks.toggleChecklist(itemId, nextState);
    } catch {
      toastError('Failed to update checklist item');
      fetchTask(true);
    }
  };

  const handleToggleAllChecklists = async () => {
    if (isTaskCompleted) {
      toastError('Completed tasks are locked and cannot be edited.');
      return;
    }
    if (!isTaskStarted) {
      toastError('Please start the task first before editing checklist items.');
      return;
    }
    if (!task?.checklists?.length) return;
    const targetState = !allChecklistsCompleted;

    setTask((prev: any) => ({
      ...prev,
      checklists: (prev.checklists || []).map((c: any) => ({
        ...c,
        isCompleted: targetState,
      })),
    }));

    try {
      await api.tasks.toggleAllChecklists(id, targetState);
      success(targetState ? 'All checklist items selected' : 'All checklist items deselected');
    } catch {
      toastError('Failed to update all checklist items');
      fetchTask(true);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTaskStarted) {
      toastError('Please start the task first before posting comments.');
      return;
    }
    if (!newComment.trim()) return;

    try {
      setPostingComment(true);
      const res = await api.tasks.addComment(id, newComment);
      setTask((prev: any) => ({
        ...prev,
        comments: [...(prev.comments || []), res.comment],
      }));
      setNewComment('');
      success('Comment posted');
    } catch (err: any) {
      toastError(err.message || 'Failed to post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isTaskStarted) {
      toastError('Please start the task first before submitting a progress report.');
      return;
    }
    if (!reportTitle.trim() || !reportDesc.trim()) return;

    try {
      setSubmittingReport(true);
      const evidenceList: any[] = [];

      // If user attached a file, upload it first to persistent storage
      if (selectedFile) {
        const uploadRes = await api.uploads.upload(selectedFile, 'REPORT', id);
        evidenceList.push(uploadRes.attachment);
      }

      await api.reports.submit({
        taskId: id,
        title: reportTitle,
        description: reportDesc,
        progressReported: Number(reportedProgress),
        evidence: evidenceList,
      });

      success('Progress report submitted for Admin review!');
      setIsReportModalOpen(false);
      setReportTitle('');
      setReportDesc('');
      setSelectedFile(null);
      fetchTask();
    } catch (err: any) {
      toastError(err.message || 'Failed to submit report');
    } finally {
      setSubmittingReport(false);
    }
  };

  // Admin complete approval
  const handleAdminApproveTask = async () => {
    if (!allChecklistsCompleted) {
      toastError(`Cannot complete task. All ${totalChecklists} checklist items must be selected first (${remainingCount} remaining).`);
      return;
    }
    try {
      await api.tasks.update(id, { status: 'COMPLETED', progress: 100 });
      success('Task marked as Completed!');
      fetchTask();
    } catch (err: any) {
      toastError(err.message || 'Failed to complete task');
    }
  };

  const handleReassignTask = async () => {
    try {
      setReassigningTask(true);
      await api.tasks.reassign(id);
      success('Task reassigned back to In Progress!');
      fetchTask();
    } catch (err: any) {
      toastError(err.message || 'Failed to reassign task');
    } finally {
      setReassigningTask(false);
    }
  };

  // Start Task
  const handleStartTask = async () => {
    try {
      setStartingTask(true);
      const res = await api.tasks.start(id);
      if (res?.task?.checklists) {
        setTask(res.task);
      } else {
        await fetchTask(true);
      }
      success('Task started! Work is now officially in progress.');
    } catch (err: any) {
      toastError(err.message || 'Failed to start task');
    } finally {
      setStartingTask(false);
    }
  };

  // Undo Start Task
  const handleUndoStart = async () => {
    try {
      setUndoingStart(true);
      const res = await api.tasks.undoStart(id);
      if (res?.task?.checklists) {
        setTask(res.task);
      } else {
        await fetchTask(true);
      }
      success('Task start undone! Status has been reset to To Do.');
    } catch (err: any) {
      toastError(err.message || 'Failed to undo start');
    } finally {
      setUndoingStart(false);
    }
  };

  // Open Forward Task Modal
  const handleOpenForwardModal = async () => {
    setIsForwardModalOpen(true);
    if (colleaguesList.length === 0) {
      try {
        const res = await api.users.selectList();
        setColleaguesList(res.users);
      } catch {
        // ignore
      }
    }
  };

  // Submit Forward Task
  const handleForwardTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardToUserId) {
      toastError('Please select a colleague to forward this task to.');
      return;
    }

    try {
      setForwarding(true);
      const res = await api.tasks.forward(id, {
        toUserId: forwardToUserId,
        reason: forwardReason.trim() || undefined,
      });
      if (res?.task?.checklists) {
        setTask(res.task);
      } else {
        await fetchTask(true);
      }
      success('Task successfully forwarded to colleague!');
      setIsForwardModalOpen(false);
      setForwardToUserId('');
      setForwardReason('');
    } catch (err: any) {
      toastError(err.message || 'Failed to forward task');
    } finally {
      setForwarding(false);
    }
  };

  // Delete Task (Only task creator)
  const handleDeleteTask = async () => {
    try {
      setDeleting(true);
      await api.tasks.delete(id);
      success('Task deleted successfully');
      setIsDeleteModalOpen(false);
      router.push('/tasks');
    } catch (err: any) {
      toastError(err.message || 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 bg-slate-900 rounded-xl animate-pulse" />
        <div className="h-64 bg-slate-900 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="text-center py-16">
        <h3 className="text-lg font-bold text-white">Task not found</h3>
        <Link href="/tasks" className="text-sm text-brand-400 hover:underline mt-2 inline-block">
          Return to Tasks
        </Link>
      </div>
    );
  }

  const isAssignee = user?.id === task.assigneeId;
  const isCreator = Boolean(user?.id && (task.creatorId === user.id || task.creator?.id === user.id));
  const canReviewTaskReports = isCreator || isAdmin || hasPermission('review_reports');

  const handleReviewReport = async (
    reportId: string,
    status: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED'
  ) => {
    try {
      setReviewingReportId(reportId);
      const feedback = (reportFeedbackMap[reportId] || '').trim() || undefined;
      await api.reports.review(reportId, { status, feedback });
      success(
        status === 'APPROVED'
          ? 'Report approved!'
          : status === 'CHANGES_REQUESTED'
          ? 'Changes requested on report.'
          : 'Report rejected.'
      );
      setReportFeedbackMap((prev) => {
        const next = { ...prev };
        delete next[reportId];
        return next;
      });
      await fetchTask();
    } catch (err: any) {
      toastError(err.message || 'Failed to review report');
    } finally {
      setReviewingReportId(null);
    }
  };
  const canStartTask =
    !isAdmin &&
    isAssignee &&
    !isTaskLocked &&
    task.status !== 'CANCELLED' &&
    (!task.startedAt || task.status === 'TODO');
  const canUndoStart =
    !isAdmin &&
    isAssignee &&
    !isTaskLocked &&
    task.status !== 'CANCELLED' &&
    (task.status === 'IN_PROGRESS' || Boolean(task.startedAt));
  const canForwardTask =
    (isAssignee || isAdmin) &&
    !isTaskLocked &&
    task.status !== 'CANCELLED';

  const forwardHistoryList = Array.isArray(task.forwardHistory)
    ? task.forwardHistory
    : typeof task.forwardHistory === 'string'
    ? JSON.parse(task.forwardHistory || '[]')
    : [];

  const initialAssigneeName =
    task.initialAssignee?.fullName ||
    (forwardHistoryList.length > 0 ? forwardHistoryList[0].fromUserName : task.assignee?.fullName);

  return (
    <div className="space-y-6">
      {/* Top Action controls */}
      {(canStartTask || canUndoStart || canForwardTask || !isAdmin || (isCreator && task.status !== 'COMPLETED') || isCreator) && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Start Task Button */}
          {canStartTask && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleStartTask}
              isLoading={startingTask}
              icon={<Play className="w-3.5 h-3.5 fill-white !text-white" />}
              className="!bg-emerald-600 hover:!bg-emerald-700 !text-white !border-emerald-600 shadow-sm"
            >
              Start Task
            </Button>
          )}

          {/* Undo Start Button */}
          {canUndoStart && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleUndoStart}
              isLoading={undoingStart}
              icon={<RotateCcw className="w-3.5 h-3.5 text-amber-400" />}
              className="border-amber-700/60 text-amber-300 hover:bg-amber-950/40 hover:text-amber-200"
            >
              Undo Start
            </Button>
          )}

          {/* Forward Task Button */}
          {canForwardTask && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenForwardModal}
              icon={<Forward className="w-4 h-4 text-brand-400" />}
            >
              Forward Task
            </Button>
          )}

          {/* Submit Progress Report (Assignee only, hidden when in review or completed) */}
          {!isAdmin && isAssignee && !isTaskLocked && (
            <Button
              variant="outline"
              size="sm"
              disabled={!isTaskStarted}
              title={!isTaskStarted ? 'Start the task first before submitting a report' : undefined}
              onClick={() => setIsReportModalOpen(true)}
              icon={<FileText className="w-4 h-4 text-brand-400" />}
            >
              Submit Report &amp; Evidence
            </Button>
          )}

          {/* Task Assignor Reassign (moves task from IN_REVIEW back to IN_PROGRESS) */}
          {isCreator && isTaskInReview && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleReassignTask}
              isLoading={reassigningTask}
              icon={<RotateCcw className="w-3.5 h-3.5 text-amber-400" />}
              className="border-amber-600/60 text-amber-300 hover:bg-amber-950/50"
            >
              Reassign
            </Button>
          )}

          {/* Task Assignor Approve & Complete */}
          {isCreator && !isTaskCompleted && (
            <Button
              variant="success"
              size="sm"
              disabled={!allChecklistsCompleted}
              onClick={handleAdminApproveTask}
              title={!allChecklistsCompleted ? `All ${remainingCount} checklist items must be completed first` : undefined}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Approve & Complete
            </Button>
          )}

          {/* Delete Task - Visible ONLY to the creator when task is not in review or completed */}
          {isCreator && !isTaskLocked && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteModalOpen(true)}
              icon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />}
              className="border-rose-800/60 text-rose-300 hover:bg-rose-950/60 hover:text-rose-200"
            >
              Delete Task
            </Button>
          )}
        </div>
      )}

      {/* Main Task Header Card */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/tasks"
                title="Back to Tasks"
                aria-label="Back to Tasks"
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 bg-[#EAF4FC]/70 dark:bg-slate-850 border border-[#7DA0CA]/40 dark:border-slate-700/70 text-[#052659] dark:text-[#C1E8FF] hover:border-[#2563EB]/60 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-all group"
              >
                <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              </Link>
              <PriorityBadge priority={task.priority} />
              <StatusBadge status={task.status} />

              {/* Started Status Indicator */}
              {task.startedAt ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  Started {formatDateTime(task.startedAt)}
                </span>
              ) : task.status === 'IN_PROGRESS' ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  In Progress
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                  Not Started
                </span>
              )}

              {/* Forwarded Badge */}
              {forwardHistoryList.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-950 text-brand-300 border border-brand-800/80">
                  <Forward className="w-3.5 h-3.5" />
                  Forwarded ({forwardHistoryList.length}x)
                </span>
              )}

              {task.project && (
                <span className="text-xs font-semibold text-[#1E4D7B] dark:text-slate-400 ml-1">
                  Project: <strong className="text-[#021024] dark:text-white">{task.project.name}</strong>
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight break-words">{task.title}</h2>
          </div>

          <div className="text-xs text-slate-400 sm:text-right space-y-1">
            <p>
              Due Date: <strong className="text-white">{formatDueDate(task.dueDate)}</strong>
            </p>
            <p>Created by: {task.creator?.fullName}</p>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 text-sm text-slate-300 leading-relaxed">
          {task.description || 'No detailed instructions provided.'}
        </div>
      </Card>

      {/* Task Assignment & Forwarding Chain (Visible to both Employee and Admin) */}
      {(forwardHistoryList.length > 0 || (task.initialAssigneeId && task.initialAssigneeId !== task.assigneeId)) && (
        <Card className="p-4 sm:p-5 border-brand-900/60 bg-gradient-to-r from-slate-900 via-slate-900 to-brand-950/40">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-brand-600/20 text-brand-400 border border-brand-500/30">
                <History className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                  Task Assignment & Forwarding History
                </h3>
                <p className="text-[11px] text-slate-400">
                  Track the full ownership journey from initial assignment through handoffs
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand-950 text-brand-300 border border-brand-800">
              {forwardHistoryList.length} Forward Handoff{forwardHistoryList.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {/* Step 1: Initial Assignment */}
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
              <div className="w-7 h-7 rounded-lg bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                1
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-xs font-semibold text-white">
                    First assigned to <span className="text-brand-300 font-bold">{initialAssigneeName || 'Assignee'}</span>
                  </p>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {formatDateTime(task.createdAt)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Assigned by {task.creator?.fullName || 'Administrator'}
                </p>
              </div>
            </div>

            {/* Step 2+: Forward Steps */}
            {forwardHistoryList.map((step: any, idx: number) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/70 border border-brand-800/40 relative pl-4 sm:pl-6"
              >
                <div className="w-7 h-7 rounded-lg bg-brand-950 text-brand-300 border border-brand-700/60 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                  {idx + 2}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className="text-xs font-semibold text-white flex items-center gap-1.5 flex-wrap">
                      <span className="text-slate-300 font-bold">{step.fromUserName}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                      <span className="text-emerald-300 font-bold">Forwarded to {step.toUserName}</span>
                    </p>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {formatDateTime(step.forwardedAt)}
                    </span>
                  </div>

                  {step.reason && (
                    <div className="mt-1.5 text-xs text-brand-200/90 bg-brand-950/80 border border-brand-800/50 rounded-lg p-2.5 leading-relaxed">
                      <span className="text-brand-400 font-semibold mr-1">Handoff Note:</span>
                      &ldquo;{step.reason}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Current Active Assignee */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40">
              <div className="w-7 h-7 rounded-lg bg-emerald-900/60 text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5 flex-wrap">
                  <span>Current In-Charge: {task.assignee?.fullName || 'Unassigned'}</span>
                  {task.assignee?.userCode && (
                    <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/20 px-1.5 py-0.2 rounded border border-emerald-500/30">
                      {task.assignee.userCode}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  Actively responsible for deliverables, progress reports, and milestone evidence
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:items-stretch">
        {/* Row 1 Left: Checklists */}
        <Card className="lg:col-span-2 flex flex-col gap-4 h-full">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-brand-400" />
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Checklist Items ({totalChecklists})
                </h3>
                {totalChecklists > 0 && (
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      allChecklistsCompleted
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                    }`}
                  >
                    {completedChecklists}/{totalChecklists} Completed
                  </span>
                )}
              </div>

              {totalChecklists > 0 && !isTaskLocked && (
                <button
                  type="button"
                  disabled={!isTaskStarted}
                  title={!isTaskStarted ? 'Start the task first to edit checklist items' : undefined}
                  onClick={handleToggleAllChecklists}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    isTaskStarted
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border-slate-700 hover:border-slate-600 cursor-pointer'
                      : 'bg-slate-900/60 text-slate-500 border-slate-800 cursor-not-allowed opacity-60'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5 text-brand-400" />
                  {allChecklistsCompleted ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {!isTaskStarted && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Task has not been started yet. Click <strong>Start Task</strong> first to unlock checklist items, comments, and report submission.
                </span>
              </div>
            )}

            {totalChecklists > 0 && !allChecklistsCompleted && (
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong>{remainingCount} checklist item{remainingCount > 1 ? 's' : ''} remaining.</strong> All checkboxes must be selected before this task can be submitted.
                </span>
              </div>
            )}

            {totalChecklists > 0 && allChecklistsCompleted && (
              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  All checklist items selected! Task deliverables are ready for report submission and admin approval.
                </span>
              </div>
            )}

            {totalChecklists === 0 ? (
              <p className="text-xs text-slate-500 py-3">No checklist items defined for this task.</p>
            ) : (
              <div className="space-y-2">
                {task.checklists.map((item: any) => (
                  <div
                    key={item.id}
                    onClick={() => isTaskStarted && !isTaskLocked && handleToggleChecklist(item.id, item.isCompleted)}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border select-none transition ${
                      !isTaskStarted || isTaskLocked
                        ? 'opacity-75 cursor-not-allowed bg-slate-950/40 border-slate-800/70'
                        : item.isCompleted
                        ? 'cursor-pointer bg-emerald-950/20 border-emerald-900/40 hover:border-emerald-800/60'
                        : 'cursor-pointer bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-900/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.isCompleted}
                      disabled={!isTaskStarted || isTaskLocked}
                      readOnly
                      className="w-4 h-4 rounded border-slate-700 text-brand-600 focus:ring-brand-500 cursor-pointer pointer-events-none accent-brand-500"
                    />
                    <span
                      className={`text-xs font-medium transition ${
                        item.isCompleted ? 'text-slate-500 line-through' : 'text-slate-200'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

        {/* Row 1 Right: Task Assignee */}
        <Card className="lg:col-span-1 lg:self-start flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Task Assignee</h3>
            {canForwardTask && (
              <button
                type="button"
                onClick={handleOpenForwardModal}
                className="text-xs text-brand-400 hover:text-brand-300 font-semibold inline-flex items-center gap-1"
              >
                <Forward className="w-3.5 h-3.5" /> Forward
              </button>
            )}
          </div>

          {task.assignee ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/50 border border-slate-800">
                <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center font-bold text-brand-text text-xs shadow-sm shrink-0">
                  {getInitials(task.assignee.fullName)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold text-white truncate">{task.assignee.fullName}</p>
                    {task.assignee.userCode && (
                      <span className="text-[10px] font-mono font-bold text-brand-400 bg-brand-500/15 px-1.5 py-0.2 rounded border border-brand-500/30">
                        {task.assignee.userCode}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {task.assignee.jobTitle && task.assignee.jobTitle !== 'Team Member'
                      ? task.assignee.jobTitle
                      : (task.assignee.department || (task.assignee.role === 'ADMIN' ? 'Admin' : 'User'))}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">{task.assignee.email}</p>
                </div>
              </div>

              {/* Initial assignee indicator if forwarded */}
              {task.initialAssignee && task.initialAssignee.id !== task.assignee.id && (
                <p className="text-[11px] text-slate-400 px-1 flex items-center gap-1">
                  <span className="text-slate-500">Originally assigned to:</span>
                  <strong className="text-slate-300">{task.initialAssignee.fullName}</strong>
                </p>
              )}

              {/* Compact task metadata */}
              <div className="space-y-1.5 pt-2.5 border-t border-slate-800/70 text-[11px]">
                {task.assigner?.fullName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Assigned By</span>
                    <span className="font-semibold text-slate-200 truncate">{task.assigner.fullName}</span>
                  </div>
                )}
                {task.project?.name && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Project</span>
                    <span className="font-semibold text-slate-200 truncate">{task.project.name}</span>
                  </div>
                )}
                {task.dueDate && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Due Date</span>
                    <span className="font-semibold text-slate-200">{formatDate(task.dueDate)}</span>
                  </div>
                )}
                {task.startedAt && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Started</span>
                    <span className="font-semibold text-slate-200">{formatDate(task.startedAt)}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-2">No team member currently assigned</p>
          )}
        </Card>

        {/* Row 2 Left: Reports & Comments */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Submitted Reports History */}
          <Card className="space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-400" />
              Submitted Progress Reports ({task.reports?.length || 0})
            </h3>

            {(!task.reports || task.reports.length === 0) ? (
              <p className="text-xs text-slate-500 py-3">No progress reports submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {task.reports.map((rep: any) => (
                  <div key={rep.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-white">{rep.title}</h4>
                        <span className="text-[10px] text-slate-400">
                          by {rep.submitter?.fullName} ({formatDate(rep.createdAt)})
                        </span>
                      </div>
                      <StatusBadge status={rep.status} />
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{rep.description}</p>

                    {rep.feedback && (
                      <div className="p-2.5 rounded-lg bg-brand-950/50 border border-brand-800/50 text-xs text-brand-200">
                        <strong>Admin Feedback:</strong> {rep.feedback}
                      </div>
                    )}

                    {canReviewTaskReports &&
                      rep.submitterId !== user?.id &&
                      (rep.status === 'IN_REVIEW' || rep.status === 'PENDING') && (
                        <div className="pt-2.5 mt-2 border-t border-slate-800/70 space-y-2">
                          <input
                            type="text"
                            value={reportFeedbackMap[rep.id] || ''}
                            onChange={(e) =>
                              setReportFeedbackMap((prev) => ({ ...prev, [rep.id]: e.target.value }))
                            }
                            placeholder="Optional review feedback..."
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              variant="primary"
                              isLoading={reviewingReportId === rep.id}
                              onClick={() => handleReviewReport(rep.id, 'APPROVED')}
                              className="!bg-emerald-600 hover:!bg-emerald-700 !text-white !border-emerald-600 text-xs"
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              isLoading={reviewingReportId === rep.id}
                              onClick={() => handleReviewReport(rep.id, 'CHANGES_REQUESTED')}
                              className="text-xs border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                            >
                              Request Changes
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={reviewingReportId === rep.id}
                              onClick={() => handleReviewReport(rep.id, 'REJECTED')}
                              className="text-xs"
                            >
                              Reject
                            </Button>
                          </div>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Comments Feed */}
          <Card className="space-y-4 overflow-hidden w-full">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand-400" />
              Task Comments ({task.comments?.length || 0})
            </h3>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {(!task.comments || task.comments.length === 0) ? (
                <p className="text-xs text-slate-500 py-3">No comments yet. Start the conversation!</p>
              ) : (
                task.comments.map((comm: any) => (
                  <div key={comm.id} className="p-3 rounded-xl bg-slate-950/40 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-bold text-white">{comm.author?.fullName}</span>
                      <span>{formatDateTime(comm.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">{comm.content}</p>
                  </div>
                ))
              )}
            </div>

            {/* Post comment input */}
            <form onSubmit={handlePostComment} className="flex items-center gap-2 pt-2 border-t border-slate-800 w-full min-w-0">
              <input
                type="text"
                value={newComment}
                disabled={!isTaskStarted}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={isTaskStarted ? 'Write a comment or status update...' : 'Start the task first to post a comment...'}
                className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 disabled:opacity-60 disabled:cursor-not-allowed"
              />
              <Button type="submit" variant="primary" size="sm" disabled={!isTaskStarted} isLoading={postingComment} icon={<Send className="w-3.5 h-3.5" />} className="shrink-0">
                Post
              </Button>
            </form>
          </Card>
        </div>

        {/* Row 2 Right: Activity Log */}
        <Card className="lg:col-span-1 flex flex-col gap-3 min-h-0 h-full">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2 shrink-0">
              <Activity className="w-4 h-4 text-brand-400" />
              Activity Log
            </h3>
            <div className="space-y-2.5 flex-1 min-h-[260px] overflow-y-auto pr-1">
              {(!task.activities || task.activities.length === 0) ? (
                <p className="text-xs text-slate-500 py-2">No recorded activities</p>
              ) : (
                task.activities.slice(0, 4).map((act: any) => {
                  const isStarted = act.action === 'TASK_STARTED';
                  const isUndone = act.action === 'TASK_START_UNDONE';
                  const isForwarded = act.action === 'TASK_FORWARDED';
                  return (
                    <div
                      key={act.id}
                      className={`text-xs p-2.5 rounded-lg border ${
                        isStarted
                          ? 'bg-emerald-950/30 border-emerald-800/50'
                          : isUndone
                          ? 'bg-amber-950/30 border-amber-800/50'
                          : isForwarded
                          ? 'bg-brand-950/30 border-brand-800/50'
                          : 'bg-slate-950/40 border-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-500 mb-0.5">
                        <span
                          className={`font-semibold ${
                            isStarted
                              ? 'text-emerald-300'
                              : isUndone
                              ? 'text-amber-300'
                              : isForwarded
                              ? 'text-brand-300'
                              : 'text-slate-300'
                          }`}
                        >
                          {isStarted
                            ? 'Task Started'
                            : isUndone
                            ? 'Start Undone (Reset to To Do)'
                            : isForwarded
                            ? 'Task Forwarded'
                            : act.action}
                        </span>
                        <span>{formatDateTime(act.createdAt)}</span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        by {act.actor?.fullName || 'System'}
                      </p>
                      {isForwarded && act.details?.toUserName && (
                        <p className="text-[10px] text-brand-300 mt-1">
                          ↳ Handoff to: <strong>{act.details.toUserName}</strong>
                          {act.details.reason ? ` (${act.details.reason})` : ''}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </Card>
      </div>

      {/* Forward Task Modal */}
      <Modal
        isOpen={isForwardModalOpen}
        onClose={() => setIsForwardModalOpen(false)}
        title="Forward Task to Colleague"
        description="Transfer this task to another active team member with an optional handoff reason"
      >
        <form onSubmit={handleForwardTask} className="space-y-4">
          <Select
            label="Select Colleague to Take Over"
            required
            value={forwardToUserId}
            onChange={(e) => setForwardToUserId(e.target.value)}
            options={[
              { label: 'Choose team member...', value: '' },
              ...colleaguesList
                .filter((c) => c.role !== 'ADMIN' && !c.isSuperAdmin && c.id !== task.assigneeId)
                .map((c) => ({
                  label: `${c.fullName}${c.userCode ? ` (${c.userCode})` : ''}`,
                  value: c.id,
                })),
            ]}
          />

          <Textarea
            label="Handoff Reason / Note (Optional)"
            rows={3}
            value={forwardReason}
            onChange={(e) => setForwardReason(e.target.value)}
            placeholder="e.g. Currently occupied with urgent priority tasks; forwarding for prompt execution..."
          />

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <p>
              • Current Assignee: <strong className="text-white">{task.assignee?.fullName || user?.fullName}</strong>
            </p>
            <p>
              • Original Assignee: <strong className="text-brand-300">{initialAssigneeName || 'Devang'}</strong>
            </p>
            <p className="text-slate-500">
              The administrator and new assignee will be notified of this forward handoff.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsForwardModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={forwarding}
              icon={<Forward className="w-4 h-4" />}
            >
              Confirm Forward
            </Button>
          </div>
        </form>
      </Modal>

      {/* Submit Report Modal */}
      <Modal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        title="Submit Task Progress Report"
        description="Provide deliverables and upload supporting evidence for review"
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          {!allChecklistsCompleted && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-300">Checklist Incomplete ({remainingCount} remaining)</p>
                <p className="text-[11px] text-amber-200/90 mt-0.5 leading-relaxed">
                  All {totalChecklists} checklist items must be checked off before you can submit this report for review.
                </p>
              </div>
            </div>
          )}

          <Input
            label="Report Title"
            required
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            placeholder="e.g. Completed initial security audit & implemented fixes"
          />

          <Textarea
            label="Summary & Accomplishments"
            required
            rows={4}
            value={reportDesc}
            onChange={(e) => setReportDesc(e.target.value)}
            placeholder="Describe the steps performed, test results, and any blockers resolved..."
          />

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Supporting Evidence File (Optional)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setSelectedFile(e.target.files ? e.target.files[0] : null)}
              className="w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border file:border-slate-800 file:text-xs file:font-semibold file:bg-slate-850 file:text-slate-50 hover:file:bg-slate-800 cursor-pointer"
            />
            {selectedFile && (
              <div className="mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-850 border border-slate-800">
                <p className="text-xs text-brand-400 flex items-center gap-1.5 min-w-0 truncate">
                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{selectedFile.name}</span>
                  <span className="text-slate-400 shrink-0">
                    ({(selectedFile.size / 1024).toFixed(1)} KB)
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) {
                      fileInputRef.current.value = '';
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] font-semibold text-rose-500 hover:bg-rose-500/20 transition shrink-0 cursor-pointer"
                  title="Remove selected file"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsReportModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={submittingReport}
              isLoading={submittingReport}
            >
              {allChecklistsCompleted
                ? 'Submit for Review'
                : `Submit Progress Report (${displayProgress}%)`}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Task Confirmation Modal (Creator only) */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleting && setIsDeleteModalOpen(false)}
        title="Delete Task"
        description="Are you sure you want to permanently delete this task? This action cannot be undone."
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-rose-950/40 border border-rose-800/60 rounded-xl text-rose-200 text-xs leading-relaxed flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-rose-100">Permanent Action</p>
              <p className="mt-0.5 text-rose-300/90">
                Deleting &ldquo;{task.title}&rdquo; will permanently remove all associated checklist items, comments, activity history, and reports.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              disabled={deleting}
              onClick={() => setIsDeleteModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleting}
              onClick={handleDeleteTask}
              icon={<Trash2 className="w-4 h-4" />}
              className="bg-rose-600 hover:bg-rose-500 text-white font-semibold"
            >
              Yes, Delete Task
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
