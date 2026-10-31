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
} from 'lucide-react';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSuperAdmin) {
      router.replace('/master-admin');
    }
  }, [isSuperAdmin, router]);

  const fetchDashboardData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      if (isAdmin) {
        const res = await api.analytics.adminDashboard();
        setData(res);
      } else {
        const res = await api.analytics.userDashboard();
        setData(res);
      }
    } catch (err) {
      console.error('Failed to load dashboard data', err);
    } finally {
      if (!silent) setLoading(false);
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

    return () => {
      socket.off('task:created', handleLiveRefresh);
      socket.off('task:updated', handleLiveRefresh);
      socket.off('task:deleted', handleLiveRefresh);
      socket.off('project:created', handleLiveRefresh);
      socket.off('project:updated', handleLiveRefresh);
      socket.off('project:deleted', handleLiveRefresh);
      socket.off('team:member_joined', handleLiveRefresh);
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
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-6 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-300 text-xs font-semibold uppercase tracking-wider mb-2">
              <span>HROS Platform</span>
              <span className="w-1 h-1 rounded-full bg-brand-400"></span>
              <span>{isAdmin ? 'Administrator Mode' : 'Employee Workspace'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Welcome to HROS, {user?.fullName}!
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              {isAdmin
                ? 'Oversee active initiatives, track employee tasks, review milestone reports, and manage workspace members.'
                : 'Manage your assigned tasks, record progress reports with evidence, and collaborate in real-time with your team.'}
            </p>
          </div>

          {isAdmin ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/profile">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<User className="w-4 h-4 text-white" />}
                  className="border-white/35 text-white bg-white/15 hover:bg-white/25 hover:text-white hover:border-white/60 shadow-sm"
                >
                  My Profile
                </Button>
              </Link>
              <Link href="/invitations?invite=true">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<UserPlus className="w-4 h-4 text-white" />}
                  className="border-white/35 text-white bg-white/15 hover:bg-white/25 hover:text-white hover:border-white/60 shadow-sm"
                >
                  Invite Member
                </Button>
              </Link>
              <Link href="/projects">
                <Button variant="primary" size="sm" icon={<Plus className="w-4 h-4 text-white" />}>
                  New Project
                </Button>
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/profile">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<User className="w-4 h-4 text-white" />}
                  className="border-white/35 text-white bg-white/15 hover:bg-white/25 hover:text-white hover:border-white/60 shadow-sm"
                >
                  My Profile
                </Button>
              </Link>
              <Link href="/tasks">
                <Button variant="primary" size="sm" icon={<CheckSquare className="w-4 h-4 text-white" />}>
                  My Tasks
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* User Profile Overview Card */}
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName}
              className="w-12 h-12 rounded-xl object-cover border border-slate-700 shadow-md"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center text-sm font-black shadow-md">
              {getInitials(user?.fullName || 'HR')}
            </div>
          )}
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white">{user?.fullName}</h3>
              {isAdmin && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-brand-600/15 text-brand-300 border border-brand-500/30">
                  Administrator
                </span>
              )}
            </div>
            {user?.department && (
              <p className="text-xs text-slate-400 mt-0.5">
                {user.department}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/profile">
            <Button variant="outline" size="sm" icon={<User className="w-4 h-4" />}>
              Account Settings
            </Button>
          </Link>
        </div>
      </Card>

      {/* Admin Dashboard */}
      {isAdmin && (
        <>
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Status Breakdown */}
            <Card className="lg:col-span-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-brand-400" />
                  Task Statuses
                </h3>
              </div>
              <div className="space-y-3">
                {Object.entries(data?.statusDistribution || {}).map(([key, val]: any) => (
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
                  <div key={m.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-950/40">
                    <div className="flex items-center gap-2.5">
                      {m.avatar ? (
                        <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-lg object-cover" />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-brand-600 text-brand-text flex items-center justify-center text-[10px] font-bold shadow-sm">
                          {getInitials(m.name)}
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-semibold text-white">{m.name}</p>
                        <p className="text-[10px] text-slate-300">{m.title}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-800 text-brand-300">
                      {m.taskCount} tasks
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Recent Audit Feed */}
            <Card className="lg:col-span-1">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-brand-400" />
                  Audit Trail
                </h3>
                <Link href="/audit-logs" className="text-xs font-semibold text-brand-300 hover:underline">
                  View Logs
                </Link>
              </div>
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {(!data?.recentActivity || data.recentActivity.length === 0) && (
                  <p className="text-xs text-slate-400 py-6 text-center">No audit records recorded yet</p>
                )}
                {data?.recentActivity?.map((log: any) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800/60 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-300 mb-1">
                      <span className="font-semibold text-brand-300">{log.action}</span>
                      <span className="text-slate-400">{formatDate(log.createdAt)}</span>
                    </div>
                    <p className="text-[11px] text-slate-200">
                      by {log.actor?.fullName || 'System'} ({log.entityType})
                    </p>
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
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="pb-3 font-semibold">Title</th>
                        <th className="pb-3 font-semibold">Project</th>
                        <th className="pb-3 font-semibold">Priority</th>
                        <th className="pb-3 font-semibold">Due Date</th>
                        <th className="pb-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {data.upcomingTasks.map((task: any) => (
                        <tr key={task.id} className="hover:bg-slate-800/30">
                          <td className="py-3 font-medium text-white max-w-[200px] truncate">{task.title}</td>
                          <td className="py-3 text-slate-300">{task.project?.name || '—'}</td>
                          <td className="py-3">
                            <PriorityBadge priority={task.priority} />
                          </td>
                          <td className="py-3 text-slate-400">{formatDate(task.dueDate)}</td>
                          <td className="py-3 text-right">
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
