'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { getInitials } from '@/lib/utils';
import {
  FileBarChart2,
  Search,
  Building2,
  Briefcase,
  Mail,
  Shield,
  User as UserIcon,
  ArrowRight,
  Users,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Bell,
} from 'lucide-react';

interface UserSummary {
  id: string;
  fullName: string;
  email: string;
  userCode?: string | null;
  role: 'ADMIN' | 'USER';
  isSupervisor?: boolean;
  status: string;
  department?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  reportCount: number;
  pendingReportCount: number;
  taskStats: {
    total: number;
    completed: number;
    inProgress: number;
    todo: number;
    inReview: number;
    blocked: number;
    due: number;
    overdue: number;
    completionRate: number;
  };
}

export default function ReportsPage() {
  const { isAdmin, isSuperAdmin, isSupervisor, hasPermission } = useAuth();
  const canViewTeamReports = isAdmin || isSuperAdmin || isSupervisor || hasPermission('view_all_reports');
  const { error: toastError } = useToast();

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');

  const fetchUserSummaries = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.reports.userSummaries({
        search: search.trim() || undefined,
        department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
      });
      setUsers(res.users || []);
      if (departmentFilter === 'ALL' && !search.trim() && Array.isArray(res.departments)) {
        setDepartments(res.departments);
      }
    } catch (err: any) {
      toastError(err.message || 'Failed to load user reports');
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter, toastError]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUserSummaries();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchUserSummaries]);

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-brand-600/10 border border-brand-500/20 flex items-center justify-center shrink-0">
            <FileBarChart2 className="w-6 h-6 text-brand-500" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              User Reports
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {canViewTeamReports
                ? 'Select a team member to view their task breakdown, due/overdue metrics, and performance graphs.'
                : 'View your personal task breakdown, due/overdue metrics, and performance graphs.'}
            </p>
          </div>
        </div>

        {canViewTeamReports && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 self-start sm:self-center shadow-xs">
            <Users className="w-4 h-4 text-brand-500" />
            <span>
              {users.length} {users.length === 1 ? 'User' : 'Users'}
            </span>
          </div>
        )}
      </div>

      {/* Search & Department Filter */}
      {canViewTeamReports && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shadow-xs">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, code, department, or role..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
            />
          </div>

          <div className="sm:w-56">
            <Select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              options={[
                { label: 'All Departments', value: 'ALL' },
                ...departments.map((dept) => ({ label: dept, value: dept })),
              ]}
            />
          </div>
        </div>
      )}

      {/* User Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 text-center py-16 px-4">
          <Users className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No users found</h3>
          <p className="text-xs text-slate-400 mt-1">
            {search || departmentFilter !== 'ALL'
              ? 'Try adjusting your search or department filter.'
              : 'Team members will appear here once added.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {users.map((u) => (
            <div
              key={u.id}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-5 shadow-xs hover:shadow-md hover:border-slate-700 transition-all duration-200 flex flex-col justify-between gap-4"
            >
              {/* User Info */}
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {u.avatarUrl ? (
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-brand-600/10 border border-brand-500/20 flex items-center justify-center text-sm font-bold text-brand-500 shrink-0">
                        {getInitials(u.fullName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-white truncate">
                        {u.fullName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {u.userCode && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-850 border border-slate-800 text-slate-300">
                            {u.userCode}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            u.role === 'ADMIN'
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                              : u.isSupervisor
                              ? 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                              : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                          }`}
                        >
                          {u.role === 'ADMIN' ? (
                            <Shield className="w-3 h-3" />
                          ) : (
                            <UserIcon className="w-3 h-3" />
                          )}
                          {u.role === 'ADMIN' ? 'ADMIN' : u.isSupervisor ? 'SUPERVISOR' : 'USER'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {canViewTeamReports && u.pendingReportCount > 0 && (
                    <span
                      title={`${u.pendingReportCount} new report${u.pendingReportCount > 1 ? 's' : ''} received`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500 text-white shadow-xs shrink-0"
                    >
                      <Bell className="w-3 h-3" />
                      <span>{u.pendingReportCount}</span>
                    </span>
                  )}
                </div>

                {/* Details: Department, Job Title, Email */}
                <div className="space-y-2 text-xs text-slate-400">
                  <div className="flex items-center gap-2 truncate">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      Department:{' '}
                      <strong className="text-white font-semibold">
                        {u.department || 'Not assigned'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 truncate">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      Role / Title:{' '}
                      <strong className="text-white font-semibold">
                        {u.jobTitle && u.jobTitle !== 'Team Member' ? u.jobTitle : (u.role === 'ADMIN' ? 'Admin' : 'User')}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{u.email}</span>
                  </div>
                </div>

                {/* Quick Task Snapshot */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pt-3 border-t border-slate-800">
                  <div className="min-w-0 rounded-xl bg-slate-850 border border-slate-800 px-1.5 py-2 sm:p-2.5 text-center">
                    <p className="text-[10px] sm:text-[11px] font-semibold text-slate-400 whitespace-nowrap">
                      Total
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 tabular-nums">
                      {u.taskStats.total}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-2 sm:p-2.5 text-center">
                    <p className="text-[10px] sm:text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1 whitespace-nowrap">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>Done</span>
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                      {u.taskStats.completed}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-rose-500/10 border border-rose-500/20 px-1.5 py-2 sm:p-2.5 text-center">
                    <p className="text-[10px] sm:text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1 whitespace-nowrap">
                      {u.taskStats.overdue > 0 ? (
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                      ) : (
                        <Clock className="w-3 h-3 shrink-0" />
                      )}
                      <span>Overdue</span>
                    </p>
                    <p className="text-sm sm:text-base font-extrabold text-rose-600 dark:text-rose-400 mt-0.5 tabular-nums">
                      {u.taskStats.overdue}
                    </p>
                  </div>
                </div>
              </div>

              {/* View Report Button */}
              <Link href={`/reports/${u.id}`} className="block">
                <Button
                  variant="primary"
                  className="w-full justify-center"
                  icon={<FileBarChart2 className="w-4 h-4" />}
                >
                  <span>View Report</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
