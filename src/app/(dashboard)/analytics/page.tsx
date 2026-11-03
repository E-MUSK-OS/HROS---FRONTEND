'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card, StatCard } from '@/components/ui/Card';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import {
  BarChart3,
  TrendingUp,
  Users,
  CheckSquare,
  Clock,
  AlertTriangle,
  FolderKanban,
  FileCheck,
} from 'lucide-react';
import { getInitials } from '@/lib/utils';

export default function AnalyticsPage() {
  const { isAdmin } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await api.analytics.adminDashboard();
        setData(res);
      } catch (err) {
        console.error('Failed to load analytics', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 bg-slate-900 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const statusDist = data?.statusDistribution || {};
  const priorityDist = data?.priorityDistribution || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-brand-400" />
          Executive Operations Analytics
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          High-level operational metrics, velocity indicators, and team execution analysis
        </p>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Overall Completion Velocity"
          value={`${metrics.overallCompletionRate || 0}%`}
          icon={<TrendingUp className="w-5 h-5" />}
          subtext={`${metrics.completedTasks} of ${metrics.totalTasks} total tasks`}
        />
        <StatCard
          title="Active Projects Count"
          value={metrics.activeProjects || 0}
          icon={<FolderKanban className="w-5 h-5 text-brand-400" />}
          subtext="Under management"
        />
        <StatCard
          title="Due Today vs Overdue"
          value={`${metrics.tasksDueToday || 0} / ${metrics.overdueTasks || 0}`}
          icon={<Clock className="w-5 h-5 text-amber-400" />}
          subtext="Attention required"
        />
        <StatCard
          title="Pending Approvals"
          value={metrics.pendingReports || 0}
          icon={<FileCheck className="w-5 h-5 text-emerald-400" />}
          subtext="Awaiting review"
        />
      </div>

      {/* Visual Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Breakdown Card */}
        <Card className="space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-brand-400" />
            Workflow Status Distribution
          </h3>
          <div className="space-y-3 pt-2">
            {Object.entries(statusDist)
              .filter(([st]) => st !== 'BLOCKED' && st !== 'CANCELLED')
              .map(([st, count]: any) => {
              const total = metrics.totalTasks || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{st.replace('_', ' ')}</span>
                    <span className="text-slate-400">
                      {count} tasks ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-brand-500 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Priority Breakdown Card */}
        <Card className="space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-brand-400" />
            Task Priority Distribution
          </h3>
          <div className="space-y-3 pt-2">
            {Object.entries(priorityDist).map(([prio, count]: any) => {
              const total = metrics.totalTasks || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={prio} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <PriorityBadge priority={prio} />
                    <span className="text-slate-400">
                      {count} tasks ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        prio === 'URGENT'
                          ? 'bg-rose-500'
                          : prio === 'HIGH'
                          ? 'bg-amber-500'
                          : prio === 'MEDIUM'
                          ? 'bg-sky-500'
                          : 'bg-slate-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Team Workload Distribution */}
      <Card className="space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
          <Users className="w-4 h-4 text-brand-400" />
          Employee Execution & Workload Allocation
        </h3>

        {(!data?.workload || data.workload.length === 0) ? (
          <p className="text-xs text-slate-500 py-6 text-center">No assigned workload recorded yet</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.workload.map((m: any) => (
              <div key={m.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
                  {getInitials(m.name)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate">{m.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">{m.title}</p>
                  <p className="text-xs font-semibold text-brand-400 mt-1">{m.taskCount} assigned tasks</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
