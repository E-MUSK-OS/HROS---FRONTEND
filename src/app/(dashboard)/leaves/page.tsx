'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { DatePicker } from '@/components/ui/DatePicker';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime, getInitials } from '@/lib/utils';
import {
  CalendarClock,
  Calendar,
  Clock,
  Plus,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Search,
  FileText,
  Trash2,
  SlidersHorizontal,
  Eye,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';

interface LeaveRequestItem {
  id: string;
  userId: string;
  applicantName: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl?: string | null;
    department?: string | null;
    role?: string | null;
  };
}

const LEAVE_TYPE_PRESETS = ['Holiday', 'Casual Leave', 'Sick Leave', 'Half Day', 'Personal'];

function formatShortDate(dateInput: string | Date): string {
  return new Date(dateInput).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatLongDateTime(dateInput: string | Date): string {
  return new Date(dateInput).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default function LeavesPage() {
  const router = useRouter();
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  useEffect(() => {
    if (isSuperAdmin) {
      router.replace('/master-admin');
    }
  }, [isSuperAdmin, router]);

  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<string>('ALL');
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'DURATION'>('NEWEST');
  const [searchQuery, setSearchQuery] = useState('');

  // Apply Modal state
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState(user?.fullName || '');
  const [leaveType, setLeaveType] = useState('Holiday');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Compulsory Rejection Modal state
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [selectedLeaveToReject, setSelectedLeaveToReject] = useState<LeaveRequestItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  // Details Modal state
  const [detailLeave, setDetailLeave] = useState<LeaveRequestItem | null>(null);

  // Approving state
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.fullName && !applicantName) {
      setApplicantName(user.fullName);
    }
  }, [user?.fullName]);

  const fetchLeaves = useCallback(
    async (showLoading = false) => {
      try {
        if (showLoading) setLoading(true);
        const res = await api.leaves.list({
          myOnly: !isAdmin && !isSuperAdmin,
        });
        setLeaves(res.leaves || []);
      } catch (err: any) {
        toastError(err.message || 'Failed to load leave requests');
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, isSuperAdmin, toastError]
  );

  useEffect(() => {
    fetchLeaves(true);
  }, [fetchLeaves]);

  useEffect(() => {
    if (!socket) return;
    const handleLeaveUpdate = () => fetchLeaves(false);
    socket.on('leave_status_updated', handleLeaveUpdate);
    return () => {
      socket.off('leave_status_updated', handleLeaveUpdate);
    };
  }, [socket, fetchLeaves]);

  const metrics = useMemo(() => {
    return {
      total: leaves.length,
      pending: leaves.filter((l) => l.status === 'PENDING').length,
      approved: leaves.filter((l) => l.status === 'APPROVED').length,
      rejected: leaves.filter((l) => l.status === 'REJECTED').length,
    };
  }, [leaves]);

  const uniqueLeaveTypes = useMemo(() => {
    const types = new Set<string>();
    leaves.forEach((l) => {
      if (l.leaveType) types.add(l.leaveType);
    });
    return Array.from(types);
  }, [leaves]);

  const filteredLeaves = useMemo(() => {
    let result = [...leaves];
    if (statusFilter !== 'ALL') {
      result = result.filter((l) => l.status === statusFilter);
    }
    if (leaveTypeFilter !== 'ALL') {
      result = result.filter((l) => (l.leaveType || '').toLowerCase() === leaveTypeFilter.toLowerCase());
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (l) =>
          l.applicantName.toLowerCase().includes(q) ||
          (l.leaveType && l.leaveType.toLowerCase().includes(q)) ||
          l.reason.toLowerCase().includes(q) ||
          l.user?.email.toLowerCase().includes(q) ||
          l.user?.department?.toLowerCase().includes(q)
      );
    }

    result.sort((a, b) => {
      if (sortBy === 'OLDEST') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'DURATION') {
        const durA = Math.abs(new Date(a.endDate).getTime() - new Date(a.startDate).getTime());
        const durB = Math.abs(new Date(b.endDate).getTime() - new Date(b.startDate).getTime());
        return durB - durA;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return result;
  }, [leaves, statusFilter, leaveTypeFilter, searchQuery, sortBy]);

  const groupedLeaves = useMemo(() => {
    const groups = new Map<
      string,
      {
        userKey: string;
        applicantName: string;
        user?: LeaveRequestItem['user'];
        leaves: LeaveRequestItem[];
      }
    >();

    for (const leave of filteredLeaves) {
      const key = leave.userId || leave.applicantName;
      if (!groups.has(key)) {
        groups.set(key, {
          userKey: key,
          applicantName: leave.applicantName,
          user: leave.user,
          leaves: [],
        });
      }
      groups.get(key)!.leaves.push(leave);
    }

    return Array.from(groups.values());
  }, [filteredLeaves]);

  const selectedDaysCount = useMemo(() => {
    if (!startDate) return 0;
    const start = new Date(startDate);
    const end = new Date(endDate || startDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
    const diff = Math.abs(end.getTime() - start.getTime());
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)) + 1);
  }, [startDate, endDate]);

  const todayDisplay = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, []);

  const handleOpenApplyModal = () => {
    setApplicantName(user?.fullName || '');
    setLeaveType('Holiday');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    setStartDate(tomorrowStr);
    setEndDate(tomorrowStr);
    setReason('');
    setIsApplyModalOpen(true);
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveType.trim()) {
      toastError('Please specify the permission or leave type');
      return;
    }
    if (!startDate) {
      toastError('Please select a leave date');
      return;
    }
    if (!reason.trim()) {
      toastError('Please provide a reason for your leave request');
      return;
    }

    try {
      setSubmitting(true);
      await api.leaves.create({
        applicantName: applicantName.trim() || user?.fullName,
        leaveType: leaveType.trim(),
        startDate,
        endDate: endDate || startDate,
        reason: reason.trim(),
      });
      success('Leave request submitted successfully. Administrator has been notified.');
      setIsApplyModalOpen(false);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to submit leave request');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (leave: LeaveRequestItem) => {
    try {
      setApprovingId(leave.id);
      await api.leaves.approve(leave.id);
      success(`Leave request for ${leave.applicantName} approved successfully.`);
      setDetailLeave(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to approve leave request');
    } finally {
      setApprovingId(null);
    }
  };

  const handleOpenRejectModal = (leave: LeaveRequestItem) => {
    setSelectedLeaveToReject(leave);
    setRejectionReason('');
    setDetailLeave(null);
    setIsRejectModalOpen(true);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeaveToReject) return;

    if (!rejectionReason.trim()) {
      toastError('A rejection reason is compulsory.');
      return;
    }

    try {
      setRejecting(true);
      await api.leaves.reject(selectedLeaveToReject.id, rejectionReason.trim());
      success(`Leave request for ${selectedLeaveToReject.applicantName} rejected with reason provided.`);
      setIsRejectModalOpen(false);
      setSelectedLeaveToReject(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to reject leave request');
    } finally {
      setRejecting(false);
    }
  };

  const handleDeleteLeave = async (leaveId: string) => {
    if (!confirm('Are you sure you want to withdraw/cancel this leave request?')) return;
    try {
      await api.leaves.delete(leaveId);
      success('Leave request cancelled.');
      setDetailLeave(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to cancel leave request');
    }
  };

  const kpiCards = [
    {
      key: 'ALL' as const,
      label: 'Total Requests',
      value: metrics.total,
      subtext: 'All submissions',
      icon: FileText,
      iconClass: 'text-blue-600 dark:text-blue-400',
      ringActive: 'ring-2 ring-blue-500/30',
    },
    {
      key: 'PENDING' as const,
      label: 'Pending',
      value: metrics.pending,
      subtext: 'Awaiting review',
      icon: Clock,
      iconClass: 'text-amber-600 dark:text-amber-400',
      ringActive: 'ring-2 ring-amber-500/30',
    },
    {
      key: 'APPROVED' as const,
      label: 'Approved',
      value: metrics.approved,
      subtext: 'Successfully approved',
      icon: CheckCircle2,
      iconClass: 'text-emerald-600 dark:text-emerald-400',
      ringActive: 'ring-2 ring-emerald-500/30',
    },
    {
      key: 'REJECTED' as const,
      label: 'Rejected',
      value: metrics.rejected,
      subtext: 'Declined requests',
      icon: XCircle,
      iconClass: 'text-rose-600 dark:text-rose-400',
      ringActive: 'ring-2 ring-rose-500/30',
    },
  ];

  return (
    <div className="w-full space-y-5">
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-center shrink-0 shadow-xs">
            <CalendarClock className="w-6 h-6 sm:w-7 sm:h-7 text-blue-700 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl md:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              Leave & Permissions
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
              {isAdmin || isSuperAdmin
                ? 'Manage employee leave requests and holiday approvals.'
                : 'Submit leave requests and track holiday approval status.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-center">
          <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-xs">
            <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>{todayDisplay}</span>
          </div>

          {!isAdmin && !isSuperAdmin && (
            <Button
              variant="primary"
              onClick={handleOpenApplyModal}
              icon={<Plus className="w-4 h-4 text-white" />}
              className="shadow-sm shrink-0"
            >
              Apply for Leave
            </Button>
          )}
        </div>
      </div>

      {/* 4 Crisp KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isSelected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              className={`relative overflow-hidden text-left rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer ${
                isSelected ? card.ringActive : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 shrink-0 ${card.iconClass}`} />
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 truncate">
                    {card.label}
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2 leading-none tabular-nums">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1.5 font-medium truncate">
                  {card.subtext}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Two-Row Filter & Search Card */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 shadow-xs space-y-3.5">
        {/* Top Row: Title + Count Pill + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Leave Requests
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
              {filteredLeaves.length} {filteredLeaves.length === 1 ? 'request' : 'requests'}
            </span>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, department or reason..."
              className="w-full bg-[#F8FAFC] dark:bg-slate-950/70 border border-[#CBD5E1] dark:border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-[#0F172A] dark:text-white placeholder-[#64748B] focus:outline-none focus:border-blue-500 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Bottom Row: Status Pills + Filters + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { key: 'ALL', label: 'All Requests', count: metrics.total },
              { key: 'PENDING', label: 'Pending', count: metrics.pending },
              { key: 'APPROVED', label: 'Approved', count: metrics.approved },
              { key: 'REJECTED', label: 'Rejected', count: metrics.rejected },
            ] as const).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'notif-tab-active bg-[#0A2463] text-white shadow-xs'
                      : 'bg-slate-100/90 hover:bg-slate-200/70 text-slate-700 dark:bg-slate-800/80 dark:hover:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="opacity-80">&bull; {tab.count}</span>
                </button>
              );
            })}

            <span className="hidden sm:inline-block h-5 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

            <button
              type="button"
              onClick={() => setShowFiltersBar((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                leaveTypeFilter !== 'ALL'
                  ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/60 dark:border-blue-700 dark:text-blue-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showFiltersBar ? 'rotate-180' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'NEWEST' | 'OLDEST' | 'DURATION')}
              className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First</option>
              <option value="DURATION">Longest Duration</option>
            </select>
          </div>
        </div>

        {/* Optional Leave-Type Filter Bar */}
        {showFiltersBar && uniqueLeaveTypes.length > 0 && (
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Leave Type:
            </span>
            <button
              type="button"
              onClick={() => setLeaveTypeFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                leaveTypeFilter === 'ALL'
                  ? 'notif-tab-active'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              All Types
            </button>
            {uniqueLeaveTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setLeaveTypeFilter(type)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  leaveTypeFilter === type
                    ? 'notif-tab-active'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Leave Request Cards */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : filteredLeaves.length === 0 ? (
          <Card className="py-14 text-center border-dashed">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 flex items-center justify-center mx-auto mb-3 text-blue-600 dark:text-blue-400">
              <CalendarClock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No leave requests found</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
              {searchQuery || leaveTypeFilter !== 'ALL'
                ? 'No leave requests match your current search or filters.'
                : statusFilter !== 'ALL'
                ? `There are currently no requests with "${statusFilter.toLowerCase()}" status.`
                : isAdmin || isSuperAdmin
                ? 'No pending or submitted leave requests from team members.'
                : 'Need time off? Click "Apply for Leave" above to request permission or a holiday.'}
            </p>
            {!isAdmin && !isSuperAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenApplyModal}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="mt-4 text-xs font-bold"
              >
                Apply for Leave
              </Button>
            )}
          </Card>
        ) : (
          groupedLeaves.map((group) => (
            <div
              key={group.userKey}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs hover:shadow-md transition-all space-y-4"
            >
              {/* User Card Header */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3.5 min-w-0">
                  {group.user?.avatarUrl ? (
                    <img
                      src={group.user.avatarUrl}
                      alt={group.applicantName}
                      className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800 text-blue-800 dark:text-blue-200 flex items-center justify-center font-bold text-sm shrink-0">
                      {getInitials(group.applicantName || 'HR')}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-bold text-base text-slate-900 dark:text-white truncate">
                      {group.applicantName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {group.user?.department || group.user?.email || 'Team Member'}
                    </p>
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60 shrink-0">
                  {group.leaves.length} {group.leaves.length === 1 ? 'Request' : 'Requests'}
                </span>
              </div>

              {/* All Leave Requests for this User */}
              <div className="space-y-3.5">
                {group.leaves.map((leave) => {
                  const isPending = leave.status === 'PENDING';
                  const isApproved = leave.status === 'APPROVED';
                  const isRejected = leave.status === 'REJECTED';
                  const isMyLeave = leave.userId === user?.id;
                  const canAdminReview = (isAdmin || isSuperAdmin) && !isMyLeave && isPending;

                  const appliedShort = formatShortDate(leave.createdAt);
                  const fromShort = formatShortDate(leave.startDate);
                  const toShort = formatShortDate(leave.endDate);
                  const isSameDay = fromShort === toShort;

                  const diffTime = Math.abs(new Date(leave.endDate).getTime() - new Date(leave.startDate).getTime());
                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                  return (
                    <div
                      key={leave.id}
                      className="rounded-xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3.5"
                    >
                      {/* Row 1: Metadata Columns + Status Pill & Quick Actions */}
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 items-center">
                          {/* Applied On */}
                          <div className="flex items-center gap-2.5">
                            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Applied on</p>
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{appliedShort}</p>
                            </div>
                          </div>

                          {/* From - To */}
                          <div className="flex items-center gap-2.5 sm:border-l sm:border-slate-200/80 dark:sm:border-slate-800 sm:pl-4">
                            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">From – To</p>
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {isSameDay ? fromShort : `${fromShort} – ${toShort}`}
                              </p>
                            </div>
                          </div>

                          {/* Duration */}
                          <div className="flex items-center gap-2.5 sm:border-l sm:border-slate-200/80 dark:sm:border-slate-800 sm:pl-4">
                            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                            <div>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Duration</p>
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                {diffDays} {diffDays === 1 ? 'Day' : 'Days'}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Status Pill & Quick Actions */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isPending && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              Pending
                            </span>
                          )}
                          {isApproved && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Approved
                            </span>
                          )}
                          {isRejected && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
                              <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              Rejected
                            </span>
                          )}

                          {canAdminReview && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleApprove(leave)}
                                isLoading={approvingId === leave.id}
                                icon={<Check className="w-3.5 h-3.5" />}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl whitespace-nowrap"
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenRejectModal(leave)}
                                icon={<X className="w-3.5 h-3.5" />}
                                className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-bold text-xs rounded-xl whitespace-nowrap"
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {isMyLeave && isPending && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteLeave(leave.id)}
                              icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                              className="text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl"
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Leave Type & Employee Reason */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch pt-1">
                        <div className="lg:col-span-3 flex items-center gap-2.5 px-1">
                          <CalendarClock className="w-4 h-4 text-slate-400 shrink-0" />
                          <div>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Leave Type</p>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                              {leave.leaveType || 'Holiday'}
                            </p>
                          </div>
                        </div>

                        <div className="lg:col-span-9 rounded-xl bg-[#F1F5F9] dark:bg-slate-950/60 border border-[#E2E8F0] dark:border-slate-800 px-4 py-2.5 flex items-start gap-2.5">
                          <MessageSquare className="w-4 h-4 text-[#64748B] dark:text-slate-400 mt-0.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-[11px] text-[#64748B] dark:text-slate-500 font-medium">Employee Reason</p>
                            <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200 leading-relaxed">
                              {leave.reason}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Row 3: Status Footer Banner + View Details */}
                      {isApproved && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#EAF8F0] dark:bg-emerald-950/40 border border-[#C3EBD4] dark:border-emerald-800/50">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-4 h-4" strokeWidth={2.5} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                                Approval completed
                              </p>
                              <p className="text-xs text-emerald-800 dark:text-emerald-300 truncate">
                                Approved by <strong className="font-bold">{leave.reviewedBy || 'Administrator'}</strong>
                                {leave.reviewedAt ? ` • ${formatLongDateTime(leave.reviewedAt)}` : ''}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDetailLeave(leave)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-xs self-start sm:self-center shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                        </div>
                      )}

                      {isRejected && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                              <X className="w-4 h-4" strokeWidth={2.5} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-rose-950 dark:text-rose-200">
                                Request rejected
                              </p>
                              <p className="text-xs text-rose-800 dark:text-rose-300">
                                Rejected by <strong className="font-bold">{leave.reviewedBy || 'Administrator'}</strong>
                                {leave.reviewedAt ? ` • ${formatLongDateTime(leave.reviewedAt)}` : ''}
                              </p>
                              {leave.rejectionReason && (
                                <p className="text-xs text-rose-700 dark:text-rose-200 italic mt-0.5">
                                  “{leave.rejectionReason}”
                                </p>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDetailLeave(leave)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-xs self-start sm:self-center shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                        </div>
                      )}

                      {isPending && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                                Awaiting administrator review
                              </p>
                              <p className="text-xs text-amber-800 dark:text-amber-300 truncate">
                                Submitted on {formatDateTime(leave.createdAt)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setDetailLeave(leave)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-xs self-start sm:self-center shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* MODAL 1: Apply for Leave */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => !submitting && setIsApplyModalOpen(false)}
        title="Apply for Leave / Holiday Permission"
        description="Submit a time-off request for immediate administrator review."
      >
        <form onSubmit={handleSubmitLeave} className="space-y-4 pt-1">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
              Applicant Name *
            </label>
            <input
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="Your full name"
              className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
              Permission / Leave Type *
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {LEAVE_TYPE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLeaveType(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    leaveType === preset
                      ? 'notif-tab-active'
                      : 'bg-slate-800/60 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              placeholder="e.g. Holiday, Full Day, Half Day, Sick Leave, Permission..."
              className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DatePicker
              label="Start Date *"
              required
              value={startDate}
              onChange={(val) => {
                setStartDate(val);
                if (!endDate || val > endDate) {
                  setEndDate(val);
                }
              }}
            />

            <DatePicker
              label="End Date (Optional for single day)"
              min={startDate}
              value={endDate}
              onChange={(val) => setEndDate(val)}
            />
          </div>

          {startDate && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-brand-500/10 border border-brand-500/20 text-xs font-semibold text-brand-300">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Selected Duration: <strong>{selectedDaysCount} {selectedDaysCount === 1 ? 'Day' : 'Days'}</strong>
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
              Reason for Leave *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Urgent personal family function, doctor appointment, out of station..."
              className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Your request will be submitted to Administrators with a high-priority real-time alert.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => setIsApplyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submitting}>
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 2: Compulsory Rejection Modal */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => !rejecting && setIsRejectModalOpen(false)}
        title="Reject Leave Request"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4 pt-1">
          {selectedLeaveToReject && (
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs space-y-1">
              <p className="font-bold text-white">
                Applicant: {selectedLeaveToReject.applicantName}
              </p>
              <p className="text-slate-400">
                Requested Dates: {formatShortDate(selectedLeaveToReject.startDate)} to{' '}
                {formatShortDate(selectedLeaveToReject.endDate)}
              </p>
              <p className="text-slate-300 italic">
                Reason: “{selectedLeaveToReject.reason}”
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-rose-500 dark:text-rose-400 mb-1.5 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Compulsory Reason for Rejection *
            </label>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Specify the exact reason for rejecting this leave (e.g., Critical deadline clash, client demo scheduled, insufficient notice...)"
              className="w-full bg-slate-950/70 border-2 border-rose-300 dark:border-rose-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-rose-500"
            />
            <p className="text-[11px] text-rose-500 dark:text-rose-400 mt-1 font-medium">
              * A clear reason is required and will be delivered directly to the employee in their rejection notification.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-800">
            <Button
              type="button"
              variant="ghost"
              disabled={rejecting}
              onClick={() => setIsRejectModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={rejecting}
              disabled={!rejectionReason.trim()}
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL 3: View Leave Details */}
      <Modal
        isOpen={!!detailLeave}
        onClose={() => setDetailLeave(null)}
        title="Leave Request Details"
        description={detailLeave ? `Submitted by ${detailLeave.applicantName}` : undefined}
      >
        {detailLeave && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <div>
                <p className="text-[11px] text-slate-400">Applicant</p>
                <p className="font-bold text-white mt-0.5">{detailLeave.applicantName}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Department</p>
                <p className="font-bold text-white mt-0.5">{detailLeave.user?.department || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Leave Type</p>
                <p className="font-bold text-white mt-0.5">{detailLeave.leaveType || 'Holiday'}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Status</p>
                <p className="font-bold text-white mt-0.5">{detailLeave.status}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">From – To</p>
                <p className="font-bold text-white mt-0.5">
                  {formatShortDate(detailLeave.startDate)} – {formatShortDate(detailLeave.endDate)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Applied On</p>
                <p className="font-bold text-white mt-0.5">{formatDateTime(detailLeave.createdAt)}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
              <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
                Employee Reason
              </p>
              <p className="text-sm text-slate-200 leading-relaxed">{detailLeave.reason}</p>
            </div>

            {detailLeave.reviewedBy && (
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
                  Review Summary
                </p>
                <p className="text-slate-200">
                  Reviewed by <strong>{detailLeave.reviewedBy}</strong>
                  {detailLeave.reviewedAt ? ` on ${formatLongDateTime(detailLeave.reviewedAt)}` : ''}.
                </p>
                {detailLeave.rejectionReason && (
                  <p className="mt-1.5 text-rose-400 italic">“{detailLeave.rejectionReason}”</p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              {(isAdmin || isSuperAdmin) &&
                detailLeave.userId !== user?.id &&
                detailLeave.status === 'PENDING' && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApprove(detailLeave)}
                      isLoading={approvingId === detailLeave.id}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenRejectModal(detailLeave)}
                      className="border-rose-300 text-rose-600"
                    >
                      Reject
                    </Button>
                  </>
                )}
              <Button variant="ghost" size="sm" onClick={() => setDetailLeave(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
