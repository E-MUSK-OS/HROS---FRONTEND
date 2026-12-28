'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { api } from '@/lib/api';
import { StatCard, Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { formatDate, getInitials } from '@/lib/utils';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BirthdaySection } from '@/components/dashboard/BirthdaySection';
import {
  Users,
  FolderKanban,
  CheckSquare,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileText,
  UserPlus,
  User,
  Plus,
  ArrowRight,
  TrendingUp,
  Activity,
  Megaphone,
  CalendarClock,
} from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const [data, setData] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const cached = sessionStorage.getItem('hros_dashboard_cache');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return !sessionStorage.getItem('hros_dashboard_cache');
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (isSuperAdmin) {
      router.replace('/master-admin');
    }
  }, [isSuperAdmin, router]);

  const fetchDashboardData = async (silent = false) => {
    try {
      if (!silent && !data) setLoading(true);
      if (isAdmin) {
        const res = await api.analytics.adminDashboard();
        setData(res);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('hros_dashboard_cache', JSON.stringify(res));
        }
      } else {
        const res = await api.analytics.userDashboard();
        setData(res);
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('hros_dashboard_cache', JSON.stringify(res));
        }
      }
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [isAdmin]);

  // Real-time reactive updates via Socket.IO
  useEffect(() => {
    if (!socket) return;

    const handleLiveRefresh = () => {
      fetchDashboardData(true);
    };

    socket.on('task:created', handleLiveRefresh);
    socket.on('task:updated', handleLiveRefresh);
    socket.on('task:deleted', handleLiveRefresh);
    socket.on('project:created', handleLiveRefresh);
    socket.on('project:updated', handleLiveRefresh);
    socket.on('project:deleted', handleLiveRefresh);
    socket.on('team:member_joined', handleLiveRefresh);
    socket.on('birthday:today', handleLiveRefresh);
    socket.on('birthday:update', handleLiveRefresh);

    return () => {
      socket.off('task:created', handleLiveRefresh);
      socket.off('task:updated', handleLiveRefresh);
      socket.off('task:deleted', handleLiveRefresh);
      socket.off('project:created', handleLiveRefresh);
      socket.off('project:updated', handleLiveRefresh);
      socket.off('project:deleted', handleLiveRefresh);
      socket.off('team:member_joined', handleLiveRefresh);
      socket.off('birthday:today', handleLiveRefresh);
      socket.off('birthday:update', handleLiveRefresh);
    };
  }, [socket]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-28 bg-slate-900/60 rounded-2xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {};

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Greeting Banner */}
      <div className="relative overflow-hidden rounded-3xl hros-glass-panel-strong p-4 sm:p-6 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-44 rounded-full bg-[#2563EB]/20 blur-3xl"
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2563EB]/10 border border-[#2563EB]/25 text-[#2563EB] dark:text-[#C1E8FF] text-xs font-bold uppercase tracking-wider mb-2.5">
              <span>HROS Platform</span>
              <span className="w-1 h-1 rounded-full bg-[#2563EB] dark:bg-[#C1E8FF]" />
              <span>{isAdmin ? 'Administrator Mode' : 'Employee Workspace'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-[#021024] dark:text-white tracking-tight break-words">
              Welcome to HROS, {user?.fullName}!
            </h2>
            <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-[#7DA0CA] mt-1.5 max-w-2xl font-medium leading-relaxed">
              {isAdmin
                ? 'Oversee active initiatives, track employee tasks, review milestone reports, and manage workspace members.'
                : 'Manage your assigned tasks, record progress reports with evidence, and collaborate in real-time with your team.'}
            </p>
          </div>

          {isAdmin ? (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto shrink-0">
              <Link href="/profile" className="w-full sm:w-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<User className="w-4 h-4" />}
                  className="w-full sm:w-auto justify-center"
                >
                  My Profile
                </Button>
              </Link>
              <Link href="/invitations?invite=true" className="w-full sm:w-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<UserPlus className="w-4 h-4" />}
                  className="w-full sm:w-auto justify-center"
                >
                  Invite Member
                </Button>
              </Link>
              <Link href="/projects" className="col-span-2 sm:col-span-1 w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-4 h-4" />}
                  className="w-full sm:w-auto justify-center"
                >
                  New Project
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 w-full lg:w-auto lg:flex lg:items-center shrink-0">
              <Link href="/profile" className="w-full lg:w-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<User className="w-4 h-4" />}
                  className="w-full lg:w-auto justify-center"
                >
                  My Profile
                </Button>
              </Link>
              <Link href="/tasks" className="w-full lg:w-auto">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<CheckSquare className="w-4 h-4" />}
                  className="w-full lg:w-auto justify-center"
                >
                  My Tasks
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* User Profile Overview Card */}
      <Card className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-sm">
        <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover border border-slate-700 shadow-md shrink-0"
            />
          ) : (
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center text-xs sm:text-sm font-black shadow-md shrink-0">
              {getInitials(user?.fullName || 'HR')}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">{user?.fullName}</h3>
              {isAdmin && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-brand-600/15 text-brand-700 dark:text-brand-300 border border-brand-500/30">
                  Administrator
                </span>
              )}
              {!isAdmin && user?.isSupervisor && (
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                  {user.department ? `${user.department} Supervisor` : 'Supervisor'}
                </span>
              )}
            </div>
            {(user?.department || (user?.departmentSupervisor && user.departmentSupervisor.id !== user.id)) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                {user?.department && (
                  <p className="text-xs text-slate-400 truncate">
                    {user.department}
                  </p>
                )}
                {user?.departmentSupervisor && user.departmentSupervisor.id !== user.id && (
                  <p className="text-xs text-[#1E4D7B] dark:text-slate-300 flex items-center gap-1.5">
                    <span>Supervisor:</span>
                    <span className="font-semibold text-[#021024] dark:text-white">{user.departmentSupervisor.fullName}</span>
                    {user.departmentSupervisor.userCode && (
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-brand-500/15 text-[#052659] dark:text-brand-300 border border-brand-500/30">
                        {user.departmentSupervisor.userCode}
                      </span>
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <Link href="/profile" className="w-full sm:w-auto">
            <Button variant="outline" size="sm" icon={<User className="w-4 h-4" />} className="w-full sm:w-auto justify-center">
              Account Settings
            </Button>
          </Link>
        </div>
      </Card>

      {/* Admin Dashboard (Sub Admin Panel) */}
      {isAdmin && (
        <>
          {/* Leave Reminder Card (2 days before startDate until endDate) */}
          {Array.isArray(data?.upcomingHolidays) && data.upcomingHolidays.length > 0 && (
            <Card className="border-amber-500/30 bg-slate-900">
              <div className="flex items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-amber-500" />
                  Leave Reminders ({data.upcomingHolidays.length})
                </h3>
                <Link
                  href="/leaves"
                  className="text-xs font-semibold text-brand-400 hover:underline flex items-center gap-1"
                >
                  View Leaves <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.upcomingHolidays.map((holiday: any) => {
                  const displayName = holiday.user?.fullName || holiday.applicantName;
                  const start = new Date(holiday.startDate);
                  const end = new Date(holiday.endDate);
                  const nowDate = new Date();
                  const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
                  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
                  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
                  const isSameDay = startDay === endDay;
                  const isTodayOnLeave = todayStart >= startDay && todayStart <= endDay;
                  const isPending = holiday.status === 'PENDING';
                  const dateText = isSameDay
                    ? formatDate(holiday.startDate)
                    : `${formatDate(holiday.startDate)} – ${formatDate(holiday.endDate)}`;

                  return (
                    <div
                      key={holiday.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 p-3.5 rounded-xl bg-slate-850 border border-slate-800 min-w-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {holiday.user?.avatarUrl ? (
                          <img
                            src={holiday.user.avatarUrl}
                            alt={displayName}
                            className="w-9 h-9 rounded-xl object-cover border border-slate-700 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center text-xs font-bold shrink-0">
                            {getInitials(displayName)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-white truncate">
                            {isPending
                              ? `${displayName} requested ${holiday.leaveType || 'Leave'} for ${dateText}`
                              : `${displayName} is on ${holiday.leaveType || 'Holiday'} on ${dateText}`}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate mt-0.5">
                            {holiday.user?.department || holiday.user?.jobTitle || 'Team Member'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`self-start sm:self-center px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          isPending
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                            : isTodayOnLeave
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                            : 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                        }`}
                      >
                        {isPending ? 'Pending' : isTodayOnLeave ? 'On Leave' : 'Upcoming'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Birthday Celebrations Section - Visible Only in Sub Admin Panel */}
          <BirthdaySection birthdays={data?.birthdays} />

          {/* Key Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Active Team Members"
              value={metrics.totalActiveUsers || 0}
              icon={<Users className="w-5 h-5" />}
              subtext={`${metrics.pendingInvitations || 0} pending invitations`}
            />
            <StatCard
              title="Active Projects"
              value={metrics.activeProjects || 0}
              icon={<FolderKanban className="w-5 h-5" />}
              subtext="Initiatives in progress"
            />
            <StatCard
              title="Total Workspace Tasks"
              value={metrics.totalTasks || 0}
              icon={<CheckSquare className="w-5 h-5" />}
              subtext={`${metrics.completedTasks || 0} tasks completed (${metrics.overallCompletionRate || 0}%)`}
            />
            <StatCard
              title="Pending Reports"
              value={metrics.pendingReports || 0}
              icon={<FileText className="w-5 h-5" />}
              subtext={`${metrics.inReviewTasks || 0} tasks in review`}
            />
          </div>

          {/* Urgent Deadlines & Progress Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card hoverEffect className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-bold text-white">{metrics.tasksDueToday || 0}</span>
                <p className="text-xs text-slate-300 font-medium">Tasks Due Today</p>
              </div>
            </Card>

            <Card hoverEffect className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-bold text-white">{metrics.overdueTasks || 0}</span>
                <p className="text-xs text-slate-300 font-medium">Overdue Tasks</p>
              </div>
            </Card>

            <Card hoverEffect className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-2xl font-bold text-white">{metrics.completedTasks || 0}</span>
                <p className="text-xs text-slate-300 font-medium">Verified Completed Tasks</p>
              </div>
            </Card>
          </div>

          {/* Breakdown & Workload */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Breakdown */}
            <Card className="lg:col-span-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-brand-400" />
                  Task Statuses
                </h3>
              </div>
              <div className="space-y-3">
                {Object.entries(data?.statusDistribution || {})
                  .filter(([key]) => key !== 'BLOCKED' && key !== 'CANCELLED')
                  .map(([key, val]: any) => (
                    <div key={key} className="flex items-center justify-between text-xs">
                      <StatusBadge status={key} />
                      <span className="font-bold text-slate-200">{val}</span>
                    </div>
                  ))}
              </div>
            </Card>

            {/* Employee Workload */}
            <Card className="lg:col-span-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-brand-400" />
                  Team Workload
                </h3>
                <Link href="/team" className="text-xs font-semibold text-brand-300 hover:underline">
                  All Members
                </Link>
              </div>
              <div className="space-y-3">
                {(!data?.workload || data.workload.length === 0) && (
                  <p className="text-xs text-slate-400 py-6 text-center">No assigned workload yet</p>
                )}
                {data?.workload?.map((m: any) => (
                  <div key={m.id} className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-slate-950/40 min-w-0">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {m.avatar ? (
                        <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-lg object-cover shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-brand-600 text-brand-text flex items-center justify-center text-[10px] font-bold shadow-sm shrink-0">
                          {getInitials(m.name)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white truncate" title={m.name}>{m.name}</p>
                        <p className="text-[10px] text-slate-300 truncate" title={m.title}>{m.title}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#EAF4FC] text-[#052659] dark:bg-brand-500/20 dark:!text-sky-200 border border-[#C1E8FF] dark:border-brand-400/30 shrink-0 whitespace-nowrap">
                      {m.taskCount} {m.taskCount === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}

      {/* User Dashboard */}
      {!isAdmin && (
        <>
          {/* User Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="My Assigned Tasks"
              value={metrics.assignedActiveTasks || 0}
              icon={<CheckSquare className="w-5 h-5" />}
              subtext="Tasks currently open"
            />
            <StatCard
              title="Tasks Due Today"
              value={metrics.tasksDueToday || 0}
              icon={<Clock className="w-5 h-5 text-amber-400" />}
              subtext="Due before midnight"
            />
            <StatCard
              title="Overdue Tasks"
              value={metrics.overdueTasks || 0}
              icon={<AlertTriangle className="w-5 h-5 text-rose-400" />}
              subtext="Requires immediate action"
            />
            <StatCard
              title="Completed Tasks"
              value={metrics.completedTasks || 0}
              icon={<CheckCircle2 className="w-5 h-5 text-emerald-400" />}
              subtext="Approved achievements"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upcoming Tasks Table */}
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <CheckSquare className="w-4 h-4 text-brand-400" />
                  Upcoming Tasks
                </h3>
                <Link href="/tasks" className="text-xs font-semibold text-brand-400 hover:underline">
                  View All Tasks
                </Link>
              </div>

              {(!data?.upcomingTasks || data.upcomingTasks.length === 0) ? (
                <div className="text-center py-10">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500/40 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-300">No active tasks assigned</p>
                  <p className="text-xs text-slate-500">You are all caught up with your duties.</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#C1E8FF]/60 dark:border-slate-800/70">
                  <table className="w-full text-left text-xs min-w-[500px]">
                    <thead>
                      <tr className="border-b border-[#C1E8FF]/60 dark:border-slate-800 text-slate-400 bg-[#F0F8FF]/60 dark:bg-slate-900/40">
                        <th className="py-2.5 px-3.5 font-semibold">Title</th>
                        <th className="py-2.5 px-3.5 font-semibold">Project</th>
                        <th className="py-2.5 px-3.5 font-semibold">Priority</th>
                        <th className="py-2.5 px-3.5 font-semibold">Due Date</th>
                        <th className="py-2.5 px-3.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C1E8FF]/50 dark:divide-slate-800/60">
                      {data.upcomingTasks.map((task: any) => (
                        <tr key={task.id} className="hover:bg-[#EAF4FC]/70 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-3.5 font-medium text-white max-w-[200px] truncate" title={task.title}>{task.title}</td>
                          <td className="py-3 px-3.5 text-slate-300">{task.project?.name || '—'}</td>
                          <td className="py-3 px-3.5">
                            <PriorityBadge priority={task.priority} />
                          </td>
                          <td className="py-3 px-3.5 text-slate-400">{formatDate(task.dueDate)}</td>
                          <td className="py-3 px-3.5 text-right">
                            <Link
                              href={`/tasks/${task.id}`}
                              className="text-brand-400 hover:text-brand-300 font-semibold inline-flex items-center gap-1"
                            >
                              Open <ArrowRight className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Company Announcements */}
            <Card className="lg:col-span-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-brand-400" />
                  Announcements
                </h3>
                <Link href="/announcements" className="text-xs font-semibold text-brand-400 hover:underline">
                  All
                </Link>
              </div>

              <div className="space-y-3">
                {(!data?.recentAnnouncements || data.recentAnnouncements.length === 0) ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No company announcements</p>
                ) : (
                  data.recentAnnouncements.map((ann: any) => (
                    <div key={ann.id} className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span className="font-semibold text-white truncate max-w-[150px]">{ann.title}</span>
                        <span>{formatDate(ann.publishedAt)}</span>
                      </div>
                      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">{ann.content}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
