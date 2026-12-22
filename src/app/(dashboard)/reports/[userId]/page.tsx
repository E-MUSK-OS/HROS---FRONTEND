'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { openProxiedDocument } from '@/lib/fileProxy';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { DatePicker } from '@/components/ui/DatePicker';
import { formatDate, formatDateTime, formatDueDate, getInitials } from '@/lib/utils';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Mail,
  Shield,
  User as UserIcon,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
  TrendingUp,
  Calendar,
  FolderKanban,
  Paperclip,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  ChevronDown,
  Search,
  Download,
  Eye,
  RotateCcw,
} from 'lucide-react';

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
  Title
);

type TaskFilterTab = 'ALL' | 'BEFORE_DUE' | 'DUE' | 'OVERDUE';

function toDateOnlyMs(value: string | Date): number {
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function getCompletionTimeliness(task: any): 'BEFORE_DUE' | 'ON_TIME' | 'OVERDUE' | null {
  if (task.status !== 'COMPLETED' || !task.dueDate) return null;
  const doneAt = task.completedAt || task.updatedAt;
  if (!doneAt) return null;
  const doneDay = toDateOnlyMs(doneAt);
  const dueDay = toDateOnlyMs(task.dueDate);
  if (doneDay < dueDay) return 'BEFORE_DUE';
  if (doneDay === dueDay) return 'ON_TIME';
  return 'OVERDUE';
}

function FilePreviewGrid({ files }: { files: any[] }) {
  const [activeImagePreview, setActiveImagePreview] = useState<{ url: string; name: string } | null>(null);
  const { error: toastError } = useToast();

  if (!files || files.length === 0) return null;
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
        {files.map((file) => {
          const isImage =
            file.mimeType?.startsWith('image/') ||
            /\.(png|jpe?g|gif|webp|svg)$/i.test(file.fileName || '');
          const isPdf =
            file.mimeType === 'application/pdf' ||
            /\.pdf$/i.test(file.fileName || '');

          if (isImage) {
            return (
              <button
                key={file.id}
                type="button"
                onClick={() =>
                  setActiveImagePreview({
                    url: file.fileUrl,
                    name: file.fileName || 'Image Attachment',
                  })
                }
                className="group text-left rounded-xl bg-slate-900 border border-slate-800 hover:border-brand-500/50 overflow-hidden transition flex flex-col cursor-pointer"
              >
                <div className="h-36 w-full bg-slate-950 overflow-hidden flex items-center justify-center">
                  <img
                    src={file.fileUrl}
                    alt={file.fileName}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                  />
                </div>
                <div className="p-2.5 w-full flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="text-xs font-medium text-white truncate">
                      {file.fileName || 'Image Attachment'}
                    </span>
                  </div>
                  <Eye className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
              </button>
            );
          }

          return (
            <button
              key={file.id}
              type="button"
              onClick={() => {
                openProxiedDocument(
                  file.fileUrl,
                  file.fileName || (isPdf ? 'Document.pdf' : 'Attachment'),
                  file.mimeType || (isPdf ? 'application/pdf' : undefined)
                ).catch((err: any) => toastError(err?.message || 'Failed to open document'));
              }}
              className="group text-left rounded-xl bg-slate-900 border border-slate-800 hover:border-brand-500/50 overflow-hidden transition flex flex-col cursor-pointer"
            >
              <div className="h-24 w-full bg-slate-950 flex items-center justify-center">
                <FileText className="w-8 h-8 text-rose-500" />
              </div>
              <div className="p-2.5 w-full flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <FileText className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="text-xs font-medium text-white truncate">
                    {file.fileName || (isPdf ? 'Document.pdf' : 'Attachment')}
                  </span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Image Preview Lightbox Modal (matches Chat lightbox) */}
      <Modal
        isOpen={!!activeImagePreview}
        onClose={() => setActiveImagePreview(null)}
        title={activeImagePreview?.name || 'Image Preview'}
        description="Full-resolution image preview"
        maxWidth="2xl"
      >
        {activeImagePreview && (
          <div className="space-y-4">
            <div className="max-h-[70vh] flex items-center justify-center overflow-auto rounded-xl bg-slate-950/90 border border-slate-800 p-2">
              <img
                src={activeImagePreview.url}
                alt={activeImagePreview.name}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg shadow-2xl"
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <span className="text-xs text-slate-400 truncate max-w-md">
                {activeImagePreview.name}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeImagePreview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-850 border border-slate-800 hover:bg-slate-800 text-xs text-white transition font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in New Tab
                </a>
                <a
                  href={activeImagePreview.url}
                  download={activeImagePreview.name}
                  className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-xs text-white transition font-semibold"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

export default function UserReportDetailPage() {
  const params = useParams();
  const userId = params?.userId as string;
  const { user: currentUser, isAdmin, isSuperAdmin, isSupervisor } = useAuth();
  const { success, error: toastError } = useToast();
  const canManage = isAdmin || isSuperAdmin || isSupervisor;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [taskFilter, setTaskFilter] = useState<TaskFilterTab>('ALL');
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [reviewingReportId, setReviewingReportId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');

  const fetchDetail = useCallback(async (silent = false) => {
    if (!userId) return;
    try {
      if (!silent) setLoading(true);
      const res = await api.reports.userDetail(userId, selectedDate || undefined);
      setData(res);
    } catch (err: any) {
      toastError(err.message || 'Failed to load user report');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [userId, selectedDate, toastError]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleReportReview = async (reportId: string, status: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED') => {
    try {
      setReviewingReportId(reportId);
      await api.reports.review(reportId, { status });
      success(`Report marked as ${status.replace('_', ' ')}`);
      await fetchDetail(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to review report');
    } finally {
      setReviewingReportId(null);
    }
  };

  const targetUser = data?.user;
  const metrics = data?.metrics || {};
  const statusDist = data?.statusDistribution || {};
  const priorityDist = data?.priorityDistribution || {};
  const monthlyTrend = data?.monthlyTrend || [];
  const tasks: any[] = data?.tasks || [];
  const reports: any[] = data?.reports || [];
  const allTaskReports: any[] = data?.allTaskReports || reports;

  const now = useMemo(() => new Date(), []);

  const groupedTaskSubmissions = useMemo(() => {
    const taskLookup = new Map(tasks.map((t) => [t.id, t]));
    const groups = new Map<
      string,
      {
        key: string;
        taskId?: string;
        isTaskBoard?: boolean;
        creatorId?: string;
        creatorName?: string;
        creatorIsSupervisor?: boolean;
        taskTitle: string;
        taskStatus?: string;
        projectName?: string;
        taskDescription?: string;
        forwardHistory?: any[];
        reports: any[];
        attachments: any[];
      }
    >();

    const sourceReports = allTaskReports.length > 0 ? allTaskReports : reports;
    for (const rep of sourceReports) {
      const taskId = rep.task?.id;
      const key = taskId ? `task-${taskId}` : `rep-${rep.id}`;
      const matchedTask = taskId ? taskLookup.get(taskId) : undefined;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          taskId,
          isTaskBoard: Boolean(matchedTask?.isTaskBoard || rep.isTaskBoardReport),
          creatorId: matchedTask?.creatorId || rep.task?.creatorId,
          creatorName: matchedTask?.creator?.fullName || rep.task?.creator?.fullName,
          creatorIsSupervisor: Boolean(matchedTask?.creator?.isSupervisor),
          taskTitle: rep.task?.title || matchedTask?.title || rep.title,
          taskStatus: matchedTask?.status || rep.status,
          projectName: rep.task?.project?.name || matchedTask?.project?.name,
          taskDescription: matchedTask?.description,
          forwardHistory: Array.isArray(matchedTask?.forwardHistory)
            ? matchedTask.forwardHistory
            : Array.isArray(rep.task?.forwardHistory)
            ? rep.task.forwardHistory
            : [],
          reports: [],
          attachments: matchedTask?.attachments || [],
        });
      }
      groups.get(key)!.reports.push(rep);
    }

    for (const task of tasks) {
      if (!Array.isArray(task.attachments) || task.attachments.length === 0) continue;
      const key = `task-${task.id}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          taskId: task.id,
          isTaskBoard: Boolean(task.isTaskBoard),
          creatorId: task.creatorId,
          creatorName: task.creator?.fullName,
          creatorIsSupervisor: Boolean(task.creator?.isSupervisor),
          taskTitle: task.title,
          taskStatus: task.status,
          projectName: task.project?.name,
          taskDescription: task.description,
          reports: [],
          attachments: task.attachments,
        });
      }
    }

    const q = submissionSearch.trim().toLowerCase();
    const list = Array.from(groups.values());
    if (!q) return list;

    return list.filter(
      (g) =>
        g.taskTitle.toLowerCase().includes(q) ||
        (g.projectName && g.projectName.toLowerCase().includes(q)) ||
        g.reports.some((r) => r.title?.toLowerCase().includes(q))
    );
  }, [reports, tasks, submissionSearch]);

  const timelinessCounts = useMemo(() => {
    let beforeDue = 0;
    let onTime = 0;
    let completedOverdue = 0;
    for (const t of tasks) {
      const status = getCompletionTimeliness(t);
      if (status === 'BEFORE_DUE') beforeDue++;
      else if (status === 'ON_TIME') onTime++;
      else if (status === 'OVERDUE') completedOverdue++;
    }
    return { beforeDue, onTime, completedOverdue };
  }, [tasks]);

  const totalOverdueCount = useMemo(() => {
    const todayMs = toDateOnlyMs(now);
    return tasks.filter((t) => {
      const isCompleted = t.status === 'COMPLETED';
      const isCancelled = t.status === 'CANCELLED';
      const isActiveOverdue =
        !isCompleted && !isCancelled && t.dueDate && toDateOnlyMs(t.dueDate) < todayMs;
      const isCompletedOverdue = getCompletionTimeliness(t) === 'OVERDUE';
      return Boolean(isActiveOverdue || isCompletedOverdue);
    }).length;
  }, [tasks, now]);

  const filteredTasks = useMemo(() => {
    const todayMs = toDateOnlyMs(now);
    return tasks.filter((t) => {
      const isCompleted = t.status === 'COMPLETED';
      const isCancelled = t.status === 'CANCELLED';
      const isActiveOverdue =
        !isCompleted && !isCancelled && t.dueDate && toDateOnlyMs(t.dueDate) < todayMs;
      const isCompletedOverdue = getCompletionTimeliness(t) === 'OVERDUE';
      const isActiveDue =
        !isCompleted && !isCancelled && t.dueDate && toDateOnlyMs(t.dueDate) >= todayMs;
      const isCompletedOnDue = getCompletionTimeliness(t) === 'ON_TIME';

      switch (taskFilter) {
        case 'BEFORE_DUE':
          return getCompletionTimeliness(t) === 'BEFORE_DUE';
        case 'DUE':
          return Boolean(isActiveDue || isCompletedOnDue);
        case 'OVERDUE':
          return Boolean(isActiveOverdue || isCompletedOverdue);
        default:
          return true;
      }
    });
  }, [tasks, taskFilter, now]);

  // Chart 1: Status Doughnut
  const statusChartData = {
    labels: ['Completed', 'In Progress', 'To Do', 'In Review'],
    datasets: [
      {
        data: [
          statusDist.COMPLETED || 0,
          statusDist.IN_PROGRESS || 0,
          statusDist.TODO || 0,
          statusDist.IN_REVIEW || 0,
        ],
        backgroundColor: [
          '#10B981', // Emerald
          '#3B82F6', // Blue
          '#94A3B8', // Slate
          '#8B5CF6', // Violet
        ],
        borderWidth: 0,
      },
    ],
  };

  // Chart 2: 6-Month Activity Bar Chart
  const trendChartData = {
    labels: monthlyTrend.map((m: any) => m.label),
    datasets: [
      {
        label: 'Assigned',
        data: monthlyTrend.map((m: any) => m.assigned),
        backgroundColor: '#3B82F6',
        borderRadius: 6,
      },
      {
        label: 'Completed',
        data: monthlyTrend.map((m: any) => m.completed),
        backgroundColor: '#10B981',
        borderRadius: 6,
      },
      {
        label: 'Overdue',
        data: monthlyTrend.map((m: any) => m.overdue),
        backgroundColor: '#EF4444',
        borderRadius: 6,
      },
    ],
  };

  // Chart 3: Priority Distribution Bar Chart
  const priorityChartData = {
    labels: ['Urgent', 'High', 'Medium', 'Low'],
    datasets: [
      {
        label: 'Tasks',
        data: [
          priorityDist.URGENT || 0,
          priorityDist.HIGH || 0,
          priorityDist.MEDIUM || 0,
          priorityDist.LOW || 0,
        ],
        backgroundColor: ['#EF4444', '#F59E0B', '#3B82F6', '#64748B'],
        borderRadius: 6,
      },
    ],
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-9 w-36 bg-slate-900 rounded-xl animate-pulse" />
        <div className="h-32 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse" />
          <div className="h-80 bg-slate-900 rounded-2xl border border-slate-800 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!targetUser) {
    return (
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-white">User report not found</h2>
        <Link
          href="/reports"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand-500 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Reports
        </Link>
      </div>
    );
  }

  const kpiCards = [
    {
      label: 'Total Tasks',
      value: metrics.totalTasks ?? 0,
      subtext: '',
      icon: ListTodo,
      iconClass: 'text-blue-500',
    },
    {
      label: 'Completed',
      value: metrics.completedTasks ?? 0,
      subtext: '',
      icon: CheckCircle2,
      iconClass: 'text-emerald-500',
    },
    {
      label: 'Due Tasks',
      value: metrics.dueTasks ?? 0,
      subtext: '',
      icon: Clock,
      iconClass: 'text-amber-500',
    },
    {
      label: 'Overdue',
      value: totalOverdueCount,
      subtext: '',
      icon: AlertTriangle,
      iconClass: 'text-rose-500',
    },
    {
      label: 'Reassigned Tasks',
      value: metrics.reassignedTasks ?? 0,
      subtext: '',
      icon: RotateCcw,
      iconClass: 'text-indigo-500',
    },
  ];

  return (
    <div className="w-full space-y-6">
      {/* User Profile Header Card */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/reports"
                title="Back to Users"
                aria-label="Back to Users"
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 bg-[#EAF4FC]/70 dark:bg-slate-850 border border-[#7DA0CA]/40 dark:border-slate-700/70 text-[#052659] dark:text-[#C1E8FF] hover:border-[#2563EB]/60 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-all group"
              >
                <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              </Link>

              {targetUser.avatarUrl ? (
                <img
                  src={targetUser.avatarUrl}
                  alt={targetUser.fullName}
                  className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-brand-600/10 border border-brand-500/20 flex items-center justify-center text-base sm:text-lg font-extrabold text-brand-500 shrink-0">
                  {getInitials(targetUser.fullName)}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">
                  {targetUser.fullName}
                </h1>
                {targetUser.userCode && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-slate-850 border border-slate-800 text-slate-300">
                    {targetUser.userCode}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-lg ${
                    targetUser.role === 'ADMIN'
                      ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                  }`}
                >
                  {targetUser.role === 'ADMIN' ? (
                    <Shield className="w-3.5 h-3.5" />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5" />
                  )}
                  {targetUser.role}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-400" />
                  {targetUser.department || 'No department'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                  {targetUser.jobTitle || (targetUser.role === 'ADMIN' ? 'Administrator' : 'Team Member')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  {targetUser.email}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Date Calendar Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <DatePicker
            value={selectedDate}
            onChange={(val) => setSelectedDate(val)}
            placeholder="Select date..."
          />
        </div>
        {selectedDate && (
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className="px-3 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#052659] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            All Dates
          </button>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 shrink-0 ${card.iconClass}`} />
                <span className="text-xs font-bold text-slate-300 truncate">
                  {card.label}
                </span>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-white mt-2 leading-none tabular-nums">
                {card.value}
              </p>
              <p className="text-[11px] text-slate-400 mt-1.5 font-medium truncate">
                {card.subtext}
              </p>
            </div>
          );
        })}
      </div>

      {/* Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Doughnut Chart */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Task Status Breakdown
            </h2>
          </div>
          {metrics.totalTasks === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-xs text-slate-400">
              No tasks assigned yet
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center">
              <Doughnut
                data={statusChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: {
                        boxWidth: 12,
                        padding: 14,
                        color: '#64748B',
                        font: { size: 11 },
                      },
                    },
                  },
                }}
              />
            </div>
          )}
        </div>

        {/* 6-Month Activity Bar Chart */}
        <div className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              6-Month Task Trend (Assigned vs Completed vs Overdue)
            </h2>
          </div>
          <div className="h-64">
            <Bar
              data={trendChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'top',
                    labels: {
                      boxWidth: 12,
                      color: '#64748B',
                      font: { size: 11 },
                    },
                  },
                },
                scales: {
                  x: {
                    grid: { display: false },
                    ticks: { color: '#64748B', font: { size: 11 } },
                  },
                  y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1, color: '#64748B', font: { size: 11 } },
                    grid: { color: 'rgba(148, 163, 184, 0.15)' },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Priority Chart + Task List Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs">
          <h2 className="text-sm font-bold text-white mb-4">
            Priority Distribution
          </h2>
          <div className="h-52">
            <Bar
              data={priorityChartData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  x: {
                    beginAtZero: true,
                    ticks: { stepSize: 1, color: '#64748B', font: { size: 11 } },
                    grid: { color: 'rgba(148, 163, 184, 0.15)' },
                  },
                  y: {
                    grid: { display: false },
                    ticks: { color: '#64748B', font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Task List Breakdown */}
        <div className="lg:col-span-2 rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ListTodo className="w-4 h-4 text-blue-500" />
              Assigned Tasks ({filteredTasks.length})
            </h2>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'ALL', label: 'All' },
                  { key: 'BEFORE_DUE', label: 'Before Due' },
                  { key: 'DUE', label: 'Due' },
                  { key: 'OVERDUE', label: 'Overdue', count: totalOverdueCount },
                ] as { key: TaskFilterTab; label: string; count?: number }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTaskFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    taskFilter === tab.key
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-850 border border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`px-1.5 py-0.2 rounded-md text-[10px] font-bold tabular-nums ${
                        taskFilter === tab.key
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No tasks match the selected filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-800 max-h-80 overflow-y-auto pr-1">
              {filteredTasks.map((task) => {
                const isOverdue =
                  task.status !== 'COMPLETED' &&
                  task.status !== 'CANCELLED' &&
                  task.dueDate &&
                  toDateOnlyMs(task.dueDate) < toDateOnlyMs(now);
                const timeliness = getCompletionTimeliness(task);

                return (
                  <div
                    key={task.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={task.isTaskBoard ? `/task-board/${task.taskBoardId || task.id}` : `/tasks/${task.id}`}
                          className="text-sm font-semibold text-white hover:text-brand-500 truncate"
                        >
                          {task.title}
                        </Link>
                        <StatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                        {timeliness === 'BEFORE_DUE' && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            Before Due
                          </span>
                        )}
                        {timeliness === 'ON_TIME' && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            On Time
                          </span>
                        )}
                        {timeliness === 'OVERDUE' && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            Overdue
                          </span>
                        )}
                        {task.creator?.fullName && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                              task.creator.isSupervisor
                                ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                                : 'bg-brand-500/10 text-brand-700 border-brand-500/25 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30'
                            }`}
                          >
                            Assigned by {task.creator.isSupervisor ? `Supervisor (${task.creator.fullName})` : task.creator.fullName}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        {task.project?.name && (
                          <span className="inline-flex items-center gap-1">
                            <FolderKanban className="w-3 h-3" />
                            {task.project.name}
                          </span>
                        )}
                        {task.dueDate && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isOverdue ? 'text-rose-500 font-semibold' : ''
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            Due: {formatDueDate(task.dueDate)}
                            {isOverdue && ' (Overdue)'}
                          </span>
                        )}
                        {task.status === 'COMPLETED' && (task.completedAt || task.updatedAt) && (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Completed: {formatDateTime(task.completedAt || task.updatedAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Task Details & Submitted Files (Images / PDFs) */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Paperclip className="w-4 h-4 text-blue-500" />
            Task Details &amp; Submitted Files
          </h2>
          <span className="text-xs font-semibold text-slate-400">
            {groupedTaskSubmissions.length}{' '}
            {groupedTaskSubmissions.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={submissionSearch}
            onChange={(e) => setSubmissionSearch(e.target.value)}
            placeholder="Search by task name..."
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>

        {groupedTaskSubmissions.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {submissionSearch.trim()
              ? 'No tasks match your search.'
              : 'No images, PDFs, or report submissions have been sent by this user yet.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {groupedTaskSubmissions.map((group) => {
              const isExpanded = expandedItemId === group.key;
              const reviewTargetReport =
                group.reports.find((r: any) => r.status !== 'APPROVED') || group.reports[0];

              return (
                <div
                  key={group.key}
                  className="rounded-xl bg-slate-850 border border-slate-800 overflow-hidden"
                >
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-800/40 transition">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setExpandedItemId(isExpanded ? null : group.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setExpandedItemId(isExpanded ? null : group.key);
                        }
                      }}
                      className="flex-1 min-w-0 flex items-center justify-between gap-3 text-left cursor-pointer select-none"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-sm font-bold text-white break-words">
                          {group.taskTitle}
                        </span>
                        {group.taskStatus && <StatusBadge status={group.taskStatus} />}
                        {group.reports.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap">
                            {group.reports.length}{' '}
                            {group.reports.length === 1 ? 'report' : 'reports'}
                          </span>
                        )}
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                      />
                    </div>

                    {reviewTargetReport && reviewTargetReport.status !== 'APPROVED' && (
                      group.creatorId === currentUser?.id ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                          <button
                            type="button"
                            disabled={reviewingReportId === reviewTargetReport.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReportReview(reviewTargetReport.id, 'APPROVED');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-semibold hover:bg-emerald-500/25 transition disabled:opacity-50 cursor-pointer"
                          >
                            Approve (Complete)
                          </button>
                          <button
                            type="button"
                            disabled={reviewingReportId === reviewTargetReport.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleReportReview(reviewTargetReport.id, 'CHANGES_REQUESTED');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-semibold hover:bg-amber-500/25 transition disabled:opacity-50 cursor-pointer"
                          >
                            Request Changes
                          </button>
                        </div>
                      ) : group.creatorName ? (
                        <span className="text-[11px] font-medium text-slate-400 shrink-0">
                          Review: {group.creatorName} only
                        </span>
                      ) : null
                    )}
                  </div>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-slate-800 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          {group.projectName && (
                            <span>
                              Project:{' '}
                              <strong className="text-slate-200">{group.projectName}</strong>
                            </span>
                          )}
                          {group.creatorName && (
                            <span>
                              Assigned by:{' '}
                              <strong className="text-slate-200">
                                {group.creatorIsSupervisor ? `Supervisor (${group.creatorName})` : group.creatorName}
                              </strong>
                            </span>
                          )}
                        </div>
                        {group.taskId && (
                          <Link
                            href={group.isTaskBoard ? `/task-board/${group.taskId}` : `/tasks/${group.taskId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-500 hover:underline shrink-0"
                          >
                            Open Task <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>

                      {group.taskDescription && (
                        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {group.taskDescription}
                        </p>
                      )}

                      {Array.isArray(group.forwardHistory) && group.forwardHistory.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                          <span className="font-bold">Task Forwarded:</span>
                          {group.forwardHistory.map((fh: any, idx: number) => (
                            <span key={idx} className="inline-flex items-center gap-1 font-medium">
                              {fh.fromUserName || fh.fromName || 'Previous Assignee'} &rarr; {fh.toUserName || fh.toName || 'New Assignee'}
                              {idx < group.forwardHistory!.length - 1 ? ' • ' : ''}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* All reports submitted for this task */}
                      {group.reports.length > 0 && (
                        <div className="space-y-3">
                          {group.reports.map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-white">
                                    {rep.title}
                                  </span>
                                  {rep.submitter?.fullName && (
                                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-500/15 text-brand-300 border border-brand-500/30">
                                      By {rep.submitter.fullName}
                                      {rep.submitter.userCode ? ` (${rep.submitter.userCode})` : ''}
                                    </span>
                                  )}
                                  <StatusBadge status={rep.status} />
                                  <span className="text-[11px] text-slate-400">
                                    Submitted {formatDateTime(rep.createdAt)}
                                  </span>
                                </div>
                              </div>

                              {rep.description && (
                                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                                  {rep.description}
                                </p>
                              )}

                              <FilePreviewGrid files={rep.evidence || []} />
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Task-level attachments */}
                      {group.attachments.length > 0 && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-400">
                            Task Attachments
                          </p>
                          <FilePreviewGrid files={group.attachments} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
