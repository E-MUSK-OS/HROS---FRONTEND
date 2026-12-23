'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { getInitials, cn } from '@/lib/utils';
import {
  Building,
  Users,
  Search,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  AlertTriangle,
  Mail,
  Briefcase,
  Hash,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  UserCheck,
  Clock,
  Send,
} from 'lucide-react';
import Link from 'next/link';

interface DepartmentUser {
  id: string;
  fullName: string;
  email: string;
  userCode?: string | null;
  jobTitle?: string | null;
  status?: string;
  avatarUrl?: string | null;
  role?: string;
  isSupervisor?: boolean;
  isPendingInvite?: boolean;
}

interface DepartmentItem {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  userCount: number;
  users: DepartmentUser[];
  createdAt?: string;
  updatedAt?: string;
}

export default function DepartmentsPage() {
  const { user: currentUser, isAdmin, isSuperAdmin } = useAuth();
  const { success, error: toastError } = useToast();

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Expanded department IDs (dropdown view)
  const [expandedDeptIds, setExpandedDeptIds] = useState<Set<string>>(new Set());

  // Create Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptStatus, setNewDeptStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [creating, setCreating] = useState(false);

  // Delete Modal
  const [deptToDelete, setDeptToDelete] = useState<DepartmentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Status toggle in-progress ID
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchDepartments = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.departments.list();
      setDepartments(res.departments || []);
    } catch (err: any) {
      toastError(err.message || 'Failed to load departments');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedDeptIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleStatus = async (dept: DepartmentItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const newStatus = dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      setTogglingId(dept.id);
      // Optimistic update
      setDepartments((prev) =>
        prev.map((d) => (d.id === dept.id ? { ...d, status: newStatus } : d))
      );
      const res = await api.departments.updateStatus(dept.id, newStatus);
      success(res.message || `Department status set to ${newStatus}`);
    } catch (err: any) {
      toastError(err.message || 'Failed to update department status');
      // Revert on error
      fetchDepartments(true);
    } finally {
      setTogglingId(null);
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) {
      toastError('Please enter a department name.');
      return;
    }

    try {
      setCreating(true);
      const res = await api.departments.create({
        name: newDeptName.trim(),
        status: newDeptStatus,
      });
      success(res.message || 'Department created successfully!');
      setIsCreateModalOpen(false);
      setNewDeptName('');
      setNewDeptStatus('ACTIVE');
      fetchDepartments(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to create department');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!deptToDelete) return;
    try {
      setDeleting(true);
      const res = await api.departments.delete(deptToDelete.id);
      success(res.message || 'Department deleted successfully');
      setDeptToDelete(null);
      fetchDepartments(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete department');
    } finally {
      setDeleting(false);
    }
  };

  // Filtered departments
  const filteredDepartments = departments.filter((dept) => {
    const matchesSearch =
      dept.name.toLowerCase().includes(search.toLowerCase()) ||
      dept.users.some(
        (u) =>
          u.fullName.toLowerCase().includes(search.toLowerCase()) ||
          u.email.toLowerCase().includes(search.toLowerCase()) ||
          (u.userCode && u.userCode.toLowerCase().includes(search.toLowerCase())) ||
          (u.jobTitle && u.jobTitle.toLowerCase().includes(search.toLowerCase()))
      );

    const matchesStatus =
      statusFilter === 'ALL' || dept.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalUsersInDepts = departments.reduce((acc, d) => acc + d.userCount, 0);
  const activeDeptsCount = departments.filter((d) => d.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-50 dark:text-white tracking-tight flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
              <Building className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            Department Management
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="md"
            onClick={() => fetchDepartments()}
            isLoading={loading}
            icon={<RefreshCw className="w-4 h-4" />}
            title="Refresh departments"
          >
            Refresh
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={() => setIsCreateModalOpen(true)}
            icon={<Plus className="w-4 h-4" />}
            className="shadow-lg shadow-brand-500/20 font-bold"
          >
            Add Department
          </Button>
        </div>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center gap-4 border border-slate-200 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xl">
            <Building className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Departments
            </p>
            <p className="text-2xl font-black text-slate-50 dark:text-white mt-0.5">
              {departments.length}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-4 border border-slate-200 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Active Departments
            </p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              {activeDeptsCount}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex items-center gap-4 border border-slate-200 dark:border-slate-800">
          <div className="w-12 h-12 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Assigned Team Members
            </p>
            <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-0.5">
              {totalUsersInDepts}
            </p>
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by department name, member name, email, or user code..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-850/60 dark:bg-slate-900 border border-slate-800 rounded-xl text-slate-50 dark:text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 transition"
            />
          </div>

          <div className="view-toggle-container flex flex-wrap items-center rounded-xl p-1 gap-1 border">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={cn(
                'view-toggle-btn px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer select-none',
                statusFilter === 'ALL'
                  ? 'view-toggle-active'
                  : 'view-toggle-inactive'
              )}
            >
              All ({departments.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ACTIVE')}
              className={cn(
                'view-toggle-btn px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer select-none',
                statusFilter === 'ACTIVE'
                  ? 'view-toggle-active'
                  : 'view-toggle-inactive'
              )}
            >
              Active ({activeDeptsCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('INACTIVE')}
              className={cn(
                'view-toggle-btn px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer select-none',
                statusFilter === 'INACTIVE'
                  ? 'view-toggle-active'
                  : 'view-toggle-inactive'
              )}
            >
              Inactive ({departments.length - activeDeptsCount})
            </button>
          </div>
        </div>
      </Card>

      {/* Mobile Departments Card View */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <Card className="p-8 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-500" />
            <p className="text-sm">Loading department records...</p>
          </Card>
        ) : filteredDepartments.length === 0 ? (
          <Card className="p-8 text-center text-slate-400">
            <Building className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">No departments found</p>
          </Card>
        ) : (
          filteredDepartments.map((dept, index) => {
            const isExpanded = expandedDeptIds.has(dept.id);
            const isActive = dept.status === 'ACTIVE';
            return (
              <Card key={`mob-${dept.id}`} className="p-4 space-y-3 border border-slate-200 dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-mono font-bold text-brand-500 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-bold text-sm text-white truncate">{dept.name}</h3>
                      <p className="text-[11px] text-slate-400">
                        {dept.userCount} {dept.userCount === 1 ? 'User' : 'Users'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleToggleStatus(dept, e)}
                    disabled={togglingId === dept.id}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                      isActive ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                    title={`Click to turn ${isActive ? 'OFF' : 'ON'}`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition ${
                        isActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => toggleExpand(dept.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-850 border border-slate-800 text-slate-300"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{isExpanded ? 'Hide Users' : 'View Users'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeptToDelete(dept)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-500 border border-rose-500/25"
                  >
                    Delete
                  </button>
                </div>

                {isExpanded && (
                  <div className="pt-2 border-t border-slate-800/60 space-y-2">
                    {(!dept.users || dept.users.length === 0) ? (
                      <p className="text-xs text-slate-400">No members assigned to this department.</p>
                    ) : (
                      dept.users.map((u: any) => (
                        <div key={u.id} className="p-2.5 rounded-xl bg-slate-850 border border-slate-800 text-xs flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">{u.fullName}</p>
                            <p className="text-[11px] text-slate-400 truncate">{u.jobTitle || u.email}</p>
                          </div>
                          {u.userCode && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 shrink-0">
                              {u.userCode}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Main Departments Table (Desktop & Tablet) */}
      <Card className="hidden md:block overflow-hidden p-0 border border-slate-200 dark:border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[800px]">
            <thead className="bg-[#F1F5F9] dark:bg-slate-950/60 text-[#1E4D7B] dark:text-slate-400 text-xs uppercase tracking-wider border-b border-[#CBD5E1] dark:border-slate-800">
              <tr>
                <th className="py-3.5 px-4 font-bold text-center w-16 whitespace-nowrap">Sr No.</th>
                <th className="py-3.5 px-4 font-bold whitespace-nowrap">Department</th>
                <th className="py-3.5 px-4 font-bold whitespace-nowrap">Users</th>
                <th className="py-3.5 px-4 font-bold text-center whitespace-nowrap">Status</th>
                <th className="py-3.5 px-4 font-bold text-center whitespace-nowrap">Status On / Off</th>
                <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">Delete Option</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand-500" />
                    <p className="text-sm">Loading department records...</p>
                  </td>
                </tr>
              ) : filteredDepartments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <Building className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-base font-bold text-slate-700 dark:text-slate-300">
                      No departments found
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {search
                        ? 'Try adjusting your search criteria'
                        : 'Create your first department using the "Add Department" button above'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDepartments.map((dept, index) => {
                  const isExpanded = expandedDeptIds.has(dept.id);
                  const isActive = dept.status === 'ACTIVE';

                  return (
                    <React.Fragment key={dept.id}>
                      {/* Main Department Row */}
                      <tr
                        onClick={() => toggleExpand(dept.id)}
                        className={`transition-colors cursor-pointer select-none border-b border-slate-800/40 ${
                          isExpanded
                            ? 'bg-brand-500/10'
                            : 'hover:bg-slate-850/80 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        {/* 1. Sr No. */}
                        <td className="py-4 px-4 text-center font-bold text-xs text-brand-600 dark:text-brand-400 font-mono">
                          {String(index + 1).padStart(2, '0')}
                        </td>

                        {/* 2. Department Name */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border transition ${
                                isActive
                                  ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 border-brand-500/30'
                                  : 'bg-slate-800/40 text-slate-400 border-slate-800'
                              }`}
                            >
                              <Building className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="font-bold text-slate-50 dark:text-white text-sm block">
                                {dept.name}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Click to view employee breakdown
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* 3. Users Count & Expand Indicator */}
                        <td className="py-4 px-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpand(dept.id);
                            }}
                            className={cn(
                              'dept-user-badge inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 select-none border cursor-pointer whitespace-nowrap',
                              isExpanded
                                ? 'bg-[#052659] border-[#052659] text-white dark:bg-brand-600 dark:border-brand-500 shadow-xs'
                                : 'notif-tab-inactive'
                            )}
                            style={isExpanded ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}
                            title={isExpanded ? 'Click to collapse employees table' : 'Click to expand employees table'}
                          >
                            <Users className={cn('w-3.5 h-3.5 shrink-0', isExpanded ? 'text-white' : '')} />
                            <span
                              className={cn('badge-text font-bold', isExpanded ? 'text-white' : '')}
                              style={isExpanded ? { color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' } : undefined}
                            >
                              {dept.userCount} {dept.userCount === 1 ? 'User' : 'Users'}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 shrink-0 text-white" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                            )}
                          </button>
                        </td>

                        {/* 4. Status Badge */}
                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              ACTIVE
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              INACTIVE
                            </span>
                          )}
                        </td>

                        {/* 5. Status ON / OFF Button (Interactive Switch) */}
                        <td
                          className="py-4 px-4 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => handleToggleStatus(dept, e)}
                            disabled={togglingId === dept.id}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 focus:ring-offset-slate-900 ${
                              isActive ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                            title={`Click to turn ${isActive ? 'OFF' : 'ON'}`}
                          >
                            <span className="sr-only">Toggle department status</span>
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                isActive ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </td>

                        {/* 6. Delete Option */}
                        <td
                          className="py-4 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeptToDelete(dept);
                            }}
                            className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-xs transition-all duration-150 cursor-pointer bg-rose-500/10 hover:bg-rose-600 border border-rose-500/25 hover:border-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white shadow-xs active:scale-95"
                            title={`Delete ${dept.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0 transition-colors group-hover:text-white" />
                            <span className="transition-colors group-hover:text-white">Delete</span>
                          </button>
                        </td>
                      </tr>

                      {/* Dropdown / Expandable List Showing Users Under This Department in Table Format */}
                      {isExpanded && (
                        <tr className="bg-slate-850/60 dark:bg-slate-950/40">
                          <td colSpan={6} className="p-4 sm:p-6 border-b border-slate-800/40">
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 overflow-hidden shadow-xs space-y-0">
                              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-800 bg-slate-850/40 dark:bg-slate-950/40">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Users className="w-4 h-4 text-brand-500" />
                                  <h4 className="text-xs sm:text-sm font-bold text-slate-50 dark:text-white uppercase tracking-wider">
                                    Employees & Invitations in {dept.name} ({dept.users.length})
                                  </h4>
                                </div>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                  Assigned Members & Pending Invites
                                </span>
                              </div>

                              {dept.users.length === 0 ? (
                                <div className="py-8 text-center text-slate-400 text-xs">
                                  <Users className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                                  <p className="font-semibold text-slate-600 dark:text-slate-300">
                                    No team members or pending invites are currently assigned to this department.
                                  </p>
                                  <p className="mt-1 text-slate-400">
                                    You can assign employees when inviting them or update their department in their profile.
                                  </p>
                                </div>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs min-w-[780px]">
                                    <thead className="bg-[#F1F5F9] dark:bg-slate-950/80 text-[#1E4D7B] dark:text-slate-400 uppercase tracking-wider border-b border-[#CBD5E1] dark:border-slate-800 font-bold">
                                      <tr>
                                        <th className="py-3 px-4 text-center w-14 whitespace-nowrap">Sr No.</th>
                                        <th className="py-3 px-4 w-32 whitespace-nowrap">User Code</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Employee / Invitee</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Work Email</th>
                                        <th className="py-3 px-4 whitespace-nowrap">Job Title</th>
                                        <th className="py-3 px-4 text-center w-40 whitespace-nowrap">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/30">
                                      {dept.users.map((member, mIdx) => {
                                        const isPending = member.isPendingInvite || member.status === 'PENDING';
                                        return (
                                          <tr
                                            key={member.id}
                                            className="hover:bg-slate-850/60 dark:hover:bg-slate-800/40 transition"
                                          >
                                            {/* 1. Sr No. */}
                                            <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-400 dark:text-slate-500">
                                              {String(mIdx + 1).padStart(2, '0')}
                                            </td>

                                            {/* 2. User Code */}
                                            <td className="py-3.5 px-4">
                                              {member.userCode ? (
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 border border-brand-500/25 inline-flex items-center gap-1.5">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-500" />
                                                    {member.userCode}
                                                  </span>
                                                  {member.isSupervisor && (
                                                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                                                      Supervisor
                                                    </span>
                                                  )}
                                                </div>
                                              ) : (
                                                <span className="text-slate-400 text-xs">—</span>
                                              )}
                                            </td>

                                            {/* 3. Employee Name / Avatar */}
                                            <td className="py-3.5 px-4">
                                              <div className="flex items-center gap-2.5">
                                                {member.avatarUrl ? (
                                                  <img
                                                    src={member.avatarUrl}
                                                    alt={member.fullName}
                                                    className="w-7 h-7 rounded-lg object-cover border border-slate-700 shrink-0"
                                                  />
                                                ) : isPending ? (
                                                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 font-bold text-[10px] flex items-center justify-center shrink-0">
                                                    <Clock className="w-3.5 h-3.5" />
                                                  </div>
                                                ) : (
                                                  <div className="w-7 h-7 rounded-lg bg-brand-500/15 border border-brand-500/30 text-brand-600 dark:text-brand-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                                                    {getInitials(member.fullName)}
                                                  </div>
                                                )}
                                                <div>
                                                  <span className="font-bold text-slate-50 dark:text-white block">
                                                    {member.fullName}
                                                  </span>
                                                  {isPending && (
                                                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                                      Invited Employee
                                                    </span>
                                                  )}
                                                </div>
                                              </div>
                                            </td>

                                            {/* 4. Work Email */}
                                            <td className="py-3.5 px-4">
                                              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                                                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                <span>{member.email}</span>
                                              </div>
                                            </td>

                                            {/* 5. Job Title */}
                                            <td className="py-3.5 px-4">
                                              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                                                <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                <span>{member.jobTitle || '—'}</span>
                                              </div>
                                            </td>

                                            {/* 6. Status Badge */}
                                            <td className="py-3.5 px-4 text-center">
                                              {isPending ? (
                                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                                  Pending Invitation
                                                </span>
                                              ) : (
                                                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                  Active Member
                                                </span>
                                              )}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL 1: Create Department */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => !creating && setIsCreateModalOpen(false)}
        title="Add New Department"
        description="Configure a new organizational division for team allocation"
      >
        <form onSubmit={handleCreateDepartment} className="space-y-5 pt-2">
          <Input
            label="Department Name *"
            required
            value={newDeptName}
            onChange={(e) => setNewDeptName(e.target.value)}
            placeholder="e.g. Engineering, Marketing, Operations..."
            icon={<Building className="w-4 h-4" />}
            helperText="Enter a distinct name for this department"
          />

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
              Initial Status
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setNewDeptStatus('ACTIVE')}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 font-bold text-xs transition cursor-pointer ${
                  newDeptStatus === 'ACTIVE'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md ring-2 ring-emerald-500/25'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-emerald-400/60'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                ACTIVE
              </button>

              <button
                type="button"
                onClick={() => setNewDeptStatus('INACTIVE')}
                className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 font-bold text-xs transition cursor-pointer ${
                  newDeptStatus === 'INACTIVE'
                    ? 'bg-rose-600 border-rose-500 text-white shadow-md ring-2 ring-rose-500/25'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-rose-400/60'
                }`}
              >
                <XCircle className="w-4 h-4" />
                INACTIVE
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCreateModalOpen(false)}
              disabled={creating}
              className="shrink-0 whitespace-nowrap"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={creating}
              icon={<Plus className="w-4 h-4" />}
              className="shrink-0 whitespace-nowrap"
            >
              Create Department
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Delete Department Confirmation */}
      <Modal
        isOpen={!!deptToDelete}
        onClose={() => !deleting && setDeptToDelete(null)}
        title="Delete Department"
        description="Permanently remove this department from workspace records"
      >
        {deptToDelete && (
          <div className="space-y-4 pt-2">
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs leading-relaxed text-rose-300">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200 text-sm">
                  Are you sure you want to delete &ldquo;{deptToDelete.name}&rdquo;?
                </p>
                <p className="mt-1 text-rose-300/90">
                  {deptToDelete.userCount > 0 ? (
                    <>
                      <strong>{deptToDelete.userCount} active employee{deptToDelete.userCount > 1 ? 's' : ''}</strong> currently assigned to this department will have their department reset to unassigned.
                    </>
                  ) : (
                    'This department currently has no assigned employees.'
                  )}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400">
              This action cannot be undone. Department history will be removed.
            </p>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => setDeptToDelete(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="lg"
                isLoading={deleting}
                onClick={handleDeleteDepartment}
                icon={<Trash2 className="w-4 h-4" />}
              >
                Yes, Delete Department
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

