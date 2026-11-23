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
import { formatDateTime, getInitials, cn } from '@/lib/utils';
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
  Filter,
  FileText,
  User,
  Sparkles,
  Trash2,
  Users,
  Send,
  Building,
  Tag,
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

const getLeaveTypeStyle = (type: string) => {
  const lower = (type || '').toLowerCase();
  if (lower.includes('sick') || lower.includes('med') || lower.includes('doctor')) {
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800';
  }
  if (lower.includes('half') || lower.includes('short') || lower.includes('permission')) {
    return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800';
  }
  if (lower.includes('casual') || lower.includes('personal')) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800';
  }
  return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800';
};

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
  const [myOnly, setMyOnly] = useState(false);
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

  // Approving state
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Sync applicant name when user loads
  useEffect(() => {
    if (user?.fullName && !applicantName) {
      setApplicantName(user.fullName);
    }
  }, [user?.fullName]);

  // Fetch leaves from API
  const fetchLeaves = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await api.leaves.list({
        // For admin, fetch all leaves so client-side filter is instant with zero blinking
        myOnly: (!isAdmin && !isSuperAdmin),
      });
      setLeaves(res.leaves || []);
    } catch (err: any) {
      toastError(err.message || 'Failed to load leave requests');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isSuperAdmin, toastError]);

  useEffect(() => {
    fetchLeaves(true);
  }, [fetchLeaves]);

  // Real-time socket updates
  useEffect(() => {
    if (!socket) return;

    const handleLeaveUpdate = () => {
      fetchLeaves(false);
    };

    socket.on('leave_status_updated', handleLeaveUpdate);

    return () => {
      socket.off('leave_status_updated', handleLeaveUpdate);
    };
  }, [socket, fetchLeaves]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const list = myOnly ? leaves.filter((l) => l.userId === user?.id) : leaves;
    const total = list.length;
    const pending = list.filter((l) => l.status === 'PENDING').length;
    const approved = list.filter((l) => l.status === 'APPROVED').length;
    const rejected = list.filter((l) => l.status === 'REJECTED').length;
    return { total, pending, approved, rejected };
  }, [leaves, myOnly, user?.id]);

  // Filtered leaves by myOnly, statusFilter, and search
  const filteredLeaves = useMemo(() => {
    let result = leaves;
    if (myOnly) {
      result = result.filter((l) => l.userId === user?.id);
    }
    if (statusFilter !== 'ALL') {
      result = result.filter((l) => l.status === statusFilter);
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
    return result;
  }, [leaves, myOnly, user?.id, statusFilter, searchQuery]);

  // Handle Apply for Leave
  const handleOpenApplyModal = () => {
    setApplicantName(user?.fullName || '');
    setLeaveType('Holiday');
    // Pre-fill tomorrow as default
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

  // Handle Approve
  const handleApprove = async (leave: LeaveRequestItem) => {
    try {
      setApprovingId(leave.id);
      await api.leaves.approve(leave.id);
      success(`Leave request for ${leave.applicantName} approved successfully.`);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to approve leave request');
    } finally {
      setApprovingId(null);
    }
  };

  // Handle Reject Modal
  const handleOpenRejectModal = (leave: LeaveRequestItem) => {
    setSelectedLeaveToReject(leave);
    setRejectionReason('');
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

  // Handle Delete / Withdraw
  const handleDeleteLeave = async (leaveId: string) => {
    if (!confirm('Are you sure you want to withdraw/cancel this leave request?')) return;
    try {
      await api.leaves.delete(leaveId);
      success('Leave request cancelled.');
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to cancel leave request');
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Banner Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-brand-950 via-slate-900 to-slate-900 border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-xs font-bold text-brand-300">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>HR & Attendance Governance</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Leave & Holiday Permissions
            </h1>
            <p className="text-xs sm:text-sm text-[#EAF4FC] dark:text-[#BFDBFE] max-w-2xl font-medium leading-relaxed">
              {isAdmin || isSuperAdmin
                ? 'Review, approve, or reject employee leave and holiday permission requests.'
                : 'Submit permission requests for upcoming leaves or holidays with automatic admin review and notification delivery.'}
            </p>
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

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-3.5 sm:p-5 flex items-center justify-between border-slate-200 dark:border-slate-800">
          <div>
            <p className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Requests
            </p>
            <p className="text-xl sm:text-2xl font-black text-slate-50 dark:text-white mt-1">
              {metrics.total}
            </p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-850 dark:bg-slate-800 flex items-center justify-center text-brand-600 dark:text-slate-300 shrink-0">
            <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </Card>

        <Card className="p-3.5 sm:p-5 flex items-center justify-between border-amber-200/60 dark:border-amber-900/40 bg-amber-500/5">
          <div>
            <p className="text-[10px] sm:text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              Pending Review
            </p>
            <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1.5 sm:gap-2">
              {metrics.pending}
              {metrics.pending > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-100 dark:bg-amber-950 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </Card>

        <Card className="p-3.5 sm:p-5 flex items-center justify-between border-emerald-200/60 dark:border-emerald-900/40 bg-emerald-500/5">
          <div>
            <p className="text-[10px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Approved
            </p>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {metrics.approved}
            </p>
          </div>
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </Card>

        <Card className="p-4 sm:p-5 flex items-center justify-between border-rose-200/60 dark:border-rose-900/40 bg-rose-500/5">
          <div>
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
              Rejected
            </p>
            <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
              {metrics.rejected}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <XCircle className="w-5 h-5" />
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 sm:p-5 border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    active ? 'notif-tab-active shadow-xs' : 'notif-tab-inactive'
                  }`}
                >
                  {st === 'ALL'
                    ? 'All Requests'
                    : st === 'PENDING'
                    ? `Pending (${metrics.pending})`
                    : st === 'APPROVED'
                    ? `Approved (${metrics.approved})`
                    : `Rejected (${metrics.rejected})`}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            {/* Admin Toggle: Team Requests vs My Requests */}
            {(isAdmin || isSuperAdmin) && (
              <div className="view-toggle-container flex items-center rounded-xl p-1 gap-1 border">
                <button
                  type="button"
                  onClick={() => setMyOnly(false)}
                  className={cn(
                    'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                    !myOnly ? 'view-toggle-active' : 'view-toggle-inactive'
                  )}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>All Team</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMyOnly(true)}
                  className={cn(
                    'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                    myOnly ? 'view-toggle-active' : 'view-toggle-inactive'
                  )}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>My Requests</span>
                </button>
              </div>
            )}

            {/* Search Box */}
            <div className="relative w-full sm:w-auto sm:min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search applicant, reason..."
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3.5 py-1.5 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Leave Requests Stream */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
            ))}
          </div>
        ) : filteredLeaves.length === 0 ? (
          <Card className="py-14 text-center border-dashed border-slate-300 dark:border-slate-800">
            <div className="w-14 h-14 rounded-2xl bg-brand-500/10 flex items-center justify-center mx-auto mb-3 text-brand-600 dark:text-brand-400">
              <CalendarClock className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-50 dark:text-white">
              No leave requests found
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
              {searchQuery
                ? 'No leave requests match your search criteria.'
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
          filteredLeaves.map((leave) => {
            const isPending = leave.status === 'PENDING';
            const isApproved = leave.status === 'APPROVED';
            const isRejected = leave.status === 'REJECTED';
            const isMyLeave = leave.userId === user?.id;
            const canAdminReview = (isAdmin || isSuperAdmin) && !isMyLeave && isPending;

            const startStr = new Date(leave.startDate).toLocaleDateString('en-IN', {
              timeZone: 'Asia/Kolkata',
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const endStr = new Date(leave.endDate).toLocaleDateString('en-IN', {
              timeZone: 'Asia/Kolkata',
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const isSameDay = startStr === endStr;

            // Calculate duration in days
            const diffTime = Math.abs(new Date(leave.endDate).getTime() - new Date(leave.startDate).getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

            return (
              <Card
                key={leave.id}
                className={`p-5 sm:p-6 rounded-2xl border transition-all ${
                  isPending
                    ? 'border-amber-300/80 dark:border-amber-900/60 bg-white dark:bg-slate-900 shadow-xs'
                    : isApproved
                    ? 'border-emerald-200/80 dark:border-emerald-950/60 bg-white dark:bg-slate-900'
                    : 'border-rose-200/80 dark:border-rose-950/60 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left Column: Applicant & Request Details */}
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-brand-500/15 border border-brand-500/30 text-brand-600 dark:text-brand-300 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                      {getInitials(leave.applicantName || 'HR')}
                    </div>

                    <div className="space-y-2 flex-1 min-w-0">
                      {/* Name, Badges & Timestamp */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm sm:text-base text-slate-50 dark:text-white">
                          {leave.applicantName}
                        </span>

                        {leave.user?.department && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-850 text-slate-50 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {leave.user.department}
                          </span>
                        )}

                        <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${getLeaveTypeStyle(leave.leaveType)}`}>
                          {leave.leaveType || 'Holiday'}
                        </span>

                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                          Applied {formatDateTime(leave.createdAt)}
                        </span>
                      </div>

                      {/* Date Range Highlight */}
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-850 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 text-xs">
                        <Calendar className="w-3.5 h-3.5 text-brand-500" />
                        <span className="font-semibold text-slate-50 dark:text-slate-200">
                          {isSameDay ? startStr : `${startStr}  →  ${endStr}`}
                        </span>
                        <span className="font-bold text-brand-600 dark:text-brand-400 font-mono text-[11px]">
                          ({diffDays} {diffDays === 1 ? 'Day' : 'Days'})
                        </span>
                      </div>

                      {/* Reason Description */}
                      <div className="space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Reason:
                        </p>
                        <p className="text-xs sm:text-sm text-slate-50 dark:text-slate-200 leading-relaxed bg-slate-850 dark:bg-slate-850 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                          {leave.reason}
                        </p>
                      </div>

                      {/* Approved Remark Banner */}
                      {isApproved && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>
                            Approved by <strong className="font-bold">{leave.reviewedBy || 'Administrator'}</strong>
                            {leave.reviewedAt ? ` on ${formatDateTime(leave.reviewedAt)}` : ''}.
                          </span>
                        </div>
                      )}

                      {/* REJECTED PROMINENT BANNER (WITH COMPULSORY REASON) */}
                      {isRejected && (
                        <div className="space-y-1.5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200">
                          <div className="flex items-center gap-2 font-bold text-rose-700 dark:text-rose-300">
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>
                              Rejected by {leave.reviewedBy || 'Administrator'}
                              {leave.reviewedAt ? ` on ${formatDateTime(leave.reviewedAt)}` : ''}
                            </span>
                          </div>
                          {leave.rejectionReason && (
                            <div className="pl-6 pt-1 text-xs">
                              <span className="font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider text-[10px] block mb-0.5">
                                Compulsory Rejection Reason:
                              </span>
                              <p className="italic bg-white/70 dark:bg-black/30 p-2.5 rounded-lg border border-rose-200 dark:border-rose-900 leading-relaxed font-medium">
                                "{leave.rejectionReason}"
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Status Badge & Administrative Actions */}
                  <div className="flex sm:flex-row lg:flex-col items-end justify-between sm:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-200 dark:border-slate-800 shrink-0">
                    {/* Status Pill */}
                    <div>
                      {isPending && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-800 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                          Pending Review
                        </span>
                      )}
                      {isApproved && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Approved
                        </span>
                      )}
                      {isRejected && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-800 whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          Rejected
                        </span>
                      )}
                    </div>

                    {/* Admin Action Buttons */}
                    {canAdminReview && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleApprove(leave)}
                          isLoading={approvingId === leave.id}
                          icon={<Check className="w-3.5 h-3.5" />}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs whitespace-nowrap shrink-0"
                        >
                          Approve
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenRejectModal(leave)}
                          icon={<X className="w-3.5 h-3.5" />}
                          className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-bold text-xs whitespace-nowrap shrink-0"
                        >
                          Reject
                        </Button>
                      </div>
                    )}

                    {/* User Self-Cancellation (if pending) */}
                    {isMyLeave && isPending && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteLeave(leave.id)}
                        icon={<Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600" />}
                        className="text-xs text-slate-500 hover:text-rose-600"
                        title="Withdraw leave request"
                      >
                        Cancel Request
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* MODAL 1: Apply for Leave */}
      <Modal
        isOpen={isApplyModalOpen}
        onClose={() => !submitting && setIsApplyModalOpen(false)}
        title="Apply for Leave / Holiday Permission"
      >
        <form onSubmit={handleSubmitLeave} className="space-y-4 pt-1">
          {/* Applicant Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-50 dark:text-slate-200 mb-1.5">
              Applicant Name *
            </label>
            <input
              type="text"
              required
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="Your full name"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Permission / Leave Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-50 dark:text-slate-200 mb-1.5">
              Permission / Leave Type *
            </label>
            <input
              type="text"
              required
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              placeholder="e.g. Holiday, Full Day, Half Day, Sick Leave, Permission..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Dates Grid */}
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

          {/* Reason Field */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-50 dark:text-slate-200 mb-1.5">
              Reason for Leave *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Urgent personal family function, doctor appointment, out of station..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-brand-500"
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Your request will be submitted to Administrators with a high-priority real-time alert.
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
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
            <div className="p-3.5 rounded-xl bg-slate-850 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <p className="font-bold text-slate-50 dark:text-white">
                Applicant: {selectedLeaveToReject.applicantName}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Requested Dates: {new Date(selectedLeaveToReject.startDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', year: 'numeric' })} to{' '}
                {new Date(selectedLeaveToReject.endDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
              <p className="text-slate-600 dark:text-slate-300 italic">
                Reason: "{selectedLeaveToReject.reason}"
              </p>
            </div>
          )}

          {/* Mandatory Rejection Reason Input */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1.5 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Compulsory Reason for Rejection *
            </label>
            <textarea
              required
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Specify the exact reason for rejecting this leave (e.g., Critical deadline clash, client demo scheduled, insufficient notice...)"
              className="w-full bg-white dark:bg-slate-900 border-2 border-rose-300 dark:border-rose-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-50 dark:text-white placeholder-slate-400 focus:outline-none focus:border-rose-500 ring-rose-500/20"
            />
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 font-medium">
              * A clear reason is required and will be delivered directly to the employee in their rejection notification.
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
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
    </div>
  );
}
