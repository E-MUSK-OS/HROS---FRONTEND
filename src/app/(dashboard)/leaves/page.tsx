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
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmModal';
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

function enumerateUtcDates(startInput: string | Date, endInput: string | Date): string[] {
  const s = new Date(startInput);
  const e = new Date(endInput);
  const cur = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
  const end = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate()));
  const out: string[] = [];
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

function mergeSplitLeaves(rawLeaves: LeaveRequestItem[]): LeaveRequestItem[] {
  const groups = new Map<string, LeaveRequestItem[]>();
  const passthrough: LeaveRequestItem[] = [];

  for (const item of rawLeaves) {
    const isCancelled = Boolean(item.rejectionReason?.startsWith('[CANCELLED]'));
    if (item.status === 'APPROVED' || isCancelled) {
      const key = `${item.userId}|${item.leaveType}|${item.reason}`;
      const list = groups.get(key) || [];
      list.push(item);
      groups.set(key, list);
    } else {
      passthrough.push(item);
    }
  }

  const merged: LeaveRequestItem[] = [...passthrough];

  for (const list of groups.values()) {
    if (list.length <= 1) {
      merged.push(...list);
      continue;
    }

    const sorted = [...list].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );

    let cluster: LeaveRequestItem[] = [sorted[0]];

    const flushCluster = (items: LeaveRequestItem[]) => {
      const hasApproved = items.some((x) => x.status === 'APPROVED');
      const hasCancelled = items.some((x) => x.rejectionReason?.startsWith('[CANCELLED]'));
      if (items.length === 1 || !hasApproved || !hasCancelled) {
        merged.push(...items);
        return;
      }

      const primary = items.find((x) => x.status === 'APPROVED') || items[0];
      const cancelledDates = new Set<string>();
      let cancelReason = '';

      for (const it of items) {
        if (it.rejectionReason?.startsWith('[CANCELLED]')) {
          enumerateUtcDates(it.startDate, it.endDate).forEach((d) => cancelledDates.add(d));
          if (!cancelReason) {
            cancelReason = it.rejectionReason.replace(/^\[CANCELLED\]\s*/, '').trim();
          }
        } else {
          const pc = parsePartialCancelled(it.rejectionReason);
          if (pc) {
            pc.dates.forEach((d) => cancelledDates.add(d));
            if (!cancelReason && pc.reason) cancelReason = pc.reason;
          }
        }
      }

      const sortedDates = Array.from(cancelledDates).sort();
      merged.push({
        ...primary,
        startDate: items[0].startDate,
        endDate: items[items.length - 1].endDate,
        status: 'APPROVED',
        rejectionReason: `[PARTIAL_CANCELLED:${sortedDates.join(',')}] ${cancelReason}`,
      });
    };

    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = new Date(cluster[cluster.length - 1].endDate);
      const currStart = new Date(sorted[i].startDate);
      const prevUtc = Date.UTC(prevEnd.getUTCFullYear(), prevEnd.getUTCMonth(), prevEnd.getUTCDate());
      const currUtc = Date.UTC(currStart.getUTCFullYear(), currStart.getUTCMonth(), currStart.getUTCDate());
      const dayDiff = Math.round((currUtc - prevUtc) / (1000 * 60 * 60 * 24));
      if (dayDiff <= 1) {
        cluster.push(sorted[i]);
      } else {
        flushCluster(cluster);
        cluster = [sorted[i]];
      }
    }
    flushCluster(cluster);
  }

  return merged.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function parsePartialCancelled(raw?: string | null): { dates: string[]; reason: string } | null {
  if (!raw) return null;
  const m = raw.match(/^\[PARTIAL_CANCELLED:([^\]]+)\]\s*(.*)$/);
  if (!m) return null;
  const dates = m[1].split(',').map((d) => d.trim()).filter(Boolean);
  return { dates, reason: (m[2] || '').trim() };
}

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
  const { user, isAdmin: rawIsAdmin, isSuperAdmin, hasPermission } = useAuth();
  const isAdmin = rawIsAdmin || hasPermission('approve_leaves');
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();
  const confirmDialog = useConfirm();

  useEffect(() => {
    if (isSuperAdmin) {
      router.replace('/master-admin');
    }
  }, [isSuperAdmin, router]);

  const [leaves, setLeaves] = useState<LeaveRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'>('ALL');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState<string>('ALL');
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'DURATION'>('NEWEST');
  const [searchQuery, setSearchQuery] = useState('');

  // Apply Modal state
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [applicantName, setApplicantName] = useState(user?.fullName || '');
  const [leaveType, setLeaveType] = useState('Holiday');
  const [halfDaySession, setHalfDaySession] = useState<'Morning Session' | 'Afternoon Session'>('Morning Session');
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

  // Leave Cancellation Request Modal state (for approved leaves)
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedLeaveToCancel, setSelectedLeaveToCancel] = useState<LeaveRequestItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [selectedCancelDates, setSelectedCancelDates] = useState<string[]>([]);
  const [cancelling, setCancelling] = useState(false);

  // Official holidays (cannot apply for leave on official holidays)
  const [holidays, setHolidays] = useState<Array<{ id: string; holidayDate: string; reason: string; isPaid: boolean }>>([]);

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
        setLeaves(mergeSplitLeaves(res.leaves || []));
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
    api.holidays
      .list()
      .then((res) => setHolidays(res.holidays || []))
      .catch(() => {});
  }, [fetchLeaves]);

  const holidayDateMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const h of holidays) {
      map[h.holidayDate] = `Official Holiday: ${h.reason}`;
    }
    return map;
  }, [holidays]);

  const conflictingHolidayInSelection = useMemo(() => {
    if (!startDate) return null;
    const isHalfDay = leaveType.trim().toLowerCase() === 'half day';
    const end = isHalfDay ? startDate : endDate || startDate;
    const [s, e] = startDate <= end ? [startDate, end] : [end, startDate];
    return holidays.find((h) => h.holidayDate >= s && h.holidayDate <= e) || null;
  }, [startDate, endDate, leaveType, holidays]);

  const cancelableDatesForSelectedLeave = useMemo(() => {
    if (!selectedLeaveToCancel) return [];
    const s = new Date(selectedLeaveToCancel.startDate);
    const e = new Date(selectedLeaveToCancel.endDate);
    const startUtc = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    const endUtc = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate()));
    const prevCancelled = new Set(parsePartialCancelled(selectedLeaveToCancel.rejectionReason)?.dates || []);
    const dates: string[] = [];
    const cursor = new Date(startUtc);
    while (cursor <= endUtc) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!prevCancelled.has(iso)) {
        dates.push(iso);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return dates;
  }, [selectedLeaveToCancel]);

  useEffect(() => {
    if (!socket) return;
    const handleLeaveUpdate = () => fetchLeaves(false);
    socket.on('leave_status_updated', handleLeaveUpdate);
    return () => {
      socket.off('leave_status_updated', handleLeaveUpdate);
    };
  }, [socket, fetchLeaves]);

  const isLeaveCancelled = (l: LeaveRequestItem) =>
    Boolean(l.rejectionReason?.startsWith('[CANCELLED]'));

  const metrics = useMemo(() => {
    return {
      total: leaves.length,
      pending: leaves.filter((l) => l.status === 'PENDING').length,
      approved: leaves.filter((l) => l.status === 'APPROVED').length,
      rejected: leaves.filter((l) => l.status === 'REJECTED' && !isLeaveCancelled(l)).length,
      cancelled: leaves.filter((l) => isLeaveCancelled(l)).length,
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
      if (statusFilter === 'CANCELLED') {
        result = result.filter((l) => isLeaveCancelled(l));
      } else if (statusFilter === 'REJECTED') {
        result = result.filter((l) => l.status === 'REJECTED' && !isLeaveCancelled(l));
      } else {
        result = result.filter((l) => l.status === statusFilter);
      }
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
    setHalfDaySession('Morning Session');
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
    if (conflictingHolidayInSelection) {
      toastError(
        `${conflictingHolidayInSelection.holidayDate} is an official holiday (${conflictingHolidayInSelection.reason}). You cannot apply for leave on this date.`
      );
      return;
    }

    const isHalfDay = leaveType.trim().toLowerCase() === 'half day';

    try {
      setSubmitting(true);
      await api.leaves.create({
        applicantName: applicantName.trim() || user?.fullName,
        leaveType: isHalfDay ? `Half Day (${halfDaySession})` : leaveType.trim(),
        startDate,
        endDate: isHalfDay ? startDate : endDate || startDate,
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
    const confirmed = await confirmDialog({
      title: 'Withdraw Leave Request',
      description: 'Are you sure you want to withdraw/cancel this leave request?',
      message: 'This leave request will be removed and will no longer appear in pending approvals.',
      confirmText: 'Withdraw Leave',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.leaves.delete(leaveId);
      success('Leave request cancelled.');
      setDetailLeave(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to cancel leave request');
    }
  };

  const handleOpenCancelModal = (leave: LeaveRequestItem) => {
    setSelectedLeaveToCancel(leave);
    setCancelReason('');
    const s = new Date(leave.startDate);
    const e = new Date(leave.endDate);
    const startUtc = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate()));
    const endUtc = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate()));
    const prevCancelled = new Set(parsePartialCancelled(leave.rejectionReason)?.dates || []);
    const allDates: string[] = [];
    const cursor = new Date(startUtc);
    while (cursor <= endUtc) {
      const iso = cursor.toISOString().slice(0, 10);
      if (!prevCancelled.has(iso)) {
        allDates.push(iso);
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    // If single day, preselect it; if multi-day, let user pick which dates to cancel
    setSelectedCancelDates(allDates.length === 1 ? allDates : []);
    setDetailLeave(null);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancelRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeaveToCancel) return;
    if (cancelableDatesForSelectedLeave.length > 1 && selectedCancelDates.length === 0) {
      toastError('Please select at least one date to cancel.');
      return;
    }
    if (!cancelReason.trim() || cancelReason.trim().length < 3) {
      toastError('Please enter a reason for cancelling this leave.');
      return;
    }
    try {
      setCancelling(true);
      await api.leaves.requestCancel(
        selectedLeaveToCancel.id,
        cancelReason.trim(),
        selectedCancelDates
      );
      success('Leave cancellation request sent to Admin for approval.');
      setIsCancelModalOpen(false);
      setSelectedLeaveToCancel(null);
      setSelectedCancelDates([]);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to submit leave cancellation request');
    } finally {
      setCancelling(false);
    }
  };

  const handleApproveCancellation = async (leave: LeaveRequestItem) => {
    try {
      setApprovingId(leave.id);
      await api.leaves.approveCancel(leave.id);
      success(`Leave cancellation for ${leave.applicantName} approved.`);
      setDetailLeave(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to approve leave cancellation');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDeclineCancellation = async (leave: LeaveRequestItem) => {
    try {
      setApprovingId(leave.id);
      await api.leaves.declineCancel(leave.id);
      success(`Leave cancellation request for ${leave.applicantName} declined.`);
      setDetailLeave(null);
      fetchLeaves();
    } catch (err: any) {
      toastError(err.message || 'Failed to decline leave cancellation');
    } finally {
      setApprovingId(null);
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
          <div className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold !text-[#052659] dark:!text-slate-200 shadow-xs">
            <Calendar className="w-4 h-4 !text-[#1E4D7B] dark:!text-slate-400" />
            <span className="!text-[#052659] dark:!text-slate-200">{todayDisplay}</span>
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

        {/* Bottom Row: Mobile Status Dropdown + Desktop Status Pills + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          {/* Mobile View: Status Dropdown */}
          <div className="sm:hidden w-full">
            <Select
              size="sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED')}
              options={[
                { label: `All Requests (${metrics.total})`, value: 'ALL' },
                { label: `Pending (${metrics.pending})`, value: 'PENDING' },
                { label: `Approved (${metrics.approved})`, value: 'APPROVED' },
                { label: `Rejected (${metrics.rejected})`, value: 'REJECTED' },
                { label: `Cancelled (${metrics.cancelled})`, value: 'CANCELLED' },
              ]}
            />
          </div>

          {/* Desktop/Tablet View: Status Pills */}
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            {([
              { key: 'ALL', label: 'All Requests', count: metrics.total },
              { key: 'PENDING', label: 'Pending', count: metrics.pending },
              { key: 'APPROVED', label: 'Approved', count: metrics.approved },
              { key: 'REJECTED', label: 'Rejected', count: metrics.rejected },
              { key: 'CANCELLED', label: 'Cancelled', count: metrics.cancelled },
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
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center">
            <span className="text-xs text-[#1E4D7B] dark:text-[#7DA0CA] font-semibold whitespace-nowrap">Sort by:</span>
            <div className="w-44">
              <Select
                size="sm"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'NEWEST' | 'OLDEST' | 'DURATION')}
                options={[
                  { label: 'Newest First', value: 'NEWEST' },
                  { label: 'Oldest First', value: 'OLDEST' },
                  { label: 'Longest Duration', value: 'DURATION' },
                ]}
              />
            </div>
          </div>
        </div>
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
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F1F5F9] dark:bg-slate-850/90 text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 whitespace-nowrap">
                    <th className="py-3.5 px-4 whitespace-nowrap">Employee</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Leave Type</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">From – To</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Duration</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Applied On</th>
                    <th className="py-3.5 px-4 whitespace-nowrap min-w-[180px]">Reason</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs sm:text-sm">
                  {filteredLeaves.map((leave) => {
                    const isPending = leave.status === 'PENDING';
                    const isApproved = leave.status === 'APPROVED';
                    const isCancelled = isLeaveCancelled(leave);
                    const isRejected = leave.status === 'REJECTED' && !isCancelled;
                    const isCancelRequested =
                      isApproved &&
                      Boolean(
                        leave.rejectionReason?.startsWith('[CANCEL_REQUEST]') ||
                          leave.rejectionReason?.startsWith('[CANCEL_REQUEST_DATES:')
                      );
                    const cancelNote = isCancelRequested
                      ? leave.rejectionReason!
                          .replace(/^\[CANCEL_REQUEST_DATES:([^\]]+)\]\s*/, 'Dates: $1 — ')
                          .replace(/^\[CANCEL_REQUEST\]\s*/, '')
                      : '';
                    const isMyLeave = leave.userId === user?.id;
                    const canAdminReview = (isAdmin || isSuperAdmin) && !isMyLeave && isPending;
                    const canAdminReviewCancel = (isAdmin || isSuperAdmin) && isCancelRequested;
                    const todayStart = new Date();
                    todayStart.setHours(0, 0, 0, 0);
                    const leaveEnd = new Date(leave.endDate);
                    leaveEnd.setHours(23, 59, 59, 999);
                    const isLeaveDatePassed = leaveEnd.getTime() < todayStart.getTime();

                    const appliedShort = formatShortDate(leave.createdAt);
                    const fromShort = formatShortDate(leave.startDate);
                    const toShort = formatShortDate(leave.endDate);
                    const isSameDay = fromShort === toShort;

                    const diffTime = Math.abs(new Date(leave.endDate).getTime() - new Date(leave.startDate).getTime());
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
                    const partialCancelled = parsePartialCancelled(leave.rejectionReason);
                    const activeDays = Math.max(0, diffDays - (partialCancelled?.dates.length || 0));

                    return (
                      <tr
                        key={leave.id}
                        className="bg-white dark:bg-slate-900 hover:bg-[#F0F8FF] dark:hover:bg-slate-850/60 transition-colors"
                      >
                        {/* Employee */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-[180px]">
                            {leave.user?.avatarUrl ? (
                              <img
                                src={leave.user.avatarUrl}
                                alt={leave.applicantName}
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800 text-blue-800 dark:text-blue-200 flex items-center justify-center font-bold text-xs shrink-0">
                                {getInitials(leave.applicantName || 'HR')}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-[#021024] dark:text-white truncate">
                                {leave.applicantName}
                              </p>
                              <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                                {leave.user?.department || leave.user?.email || 'Team Member'}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Leave Type */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#EAF4FC] dark:bg-slate-800 text-[#052659] dark:text-slate-200 border border-[#C1E8FF] dark:border-slate-700/70">
                            <CalendarClock className="w-3.5 h-3.5 text-[#1E4D7B] dark:text-slate-400 shrink-0" />
                            {leave.leaveType || 'Holiday'}
                          </span>
                        </td>

                        {/* From - To */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold text-[#0F172A] dark:text-slate-200">
                          {isSameDay ? fromShort : `${fromShort} – ${toShort}`}
                        </td>

                        {/* Duration */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-bold text-[#0F172A] dark:text-slate-200">
                          <span>{activeDays} {activeDays === 1 ? 'Day' : 'Days'}</span>
                          {partialCancelled && partialCancelled.dates.length > 0 && (
                            <span className="block text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              ({partialCancelled.dates.length} cancelled)
                            </span>
                          )}
                        </td>

                        {/* Applied On */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#475569] dark:text-slate-400">
                          {appliedShort}
                        </td>

                        {/* Reason */}
                        <td className="py-3.5 px-4 min-w-[180px] max-w-[260px]">
                          <p
                            className="text-xs text-[#1E293B] dark:text-slate-300 line-clamp-2"
                            title={leave.reason}
                          >
                            {leave.reason}
                          </p>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="space-y-1">
                            {isPending && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                Pending
                              </span>
                            )}
                            {isApproved && !isCancelRequested && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Approved
                              </span>
                            )}
                            {isCancelRequested && (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                                  Cancel Requested
                                </span>
                                {cancelNote && (
                                  <p className="text-[10px] text-amber-600 dark:text-amber-300/90 max-w-[180px] truncate" title={cancelNote}>
                                    {cancelNote}
                                  </p>
                                )}
                              </div>
                            )}
                            {isRejected && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                Rejected
                              </span>
                            )}
                            {isCancelled && (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700">
                                <XCircle className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                                Cancelled
                              </span>
                            )}
                            {(isApproved || isRejected || isCancelled) && leave.reviewedBy && (
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                                by {leave.reviewedBy}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {canAdminReview && (
                              <>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleApprove(leave)}
                                  isLoading={approvingId === leave.id}
                                  icon={<Check className="w-3.5 h-3.5" />}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg px-2.5 py-1.5"
                                >
                                  Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleOpenRejectModal(leave)}
                                  icon={<X className="w-3.5 h-3.5" />}
                                  className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-bold text-xs rounded-lg px-2.5 py-1.5"
                                >
                                  Reject
                                </Button>
                              </>
                            )}

                            {canAdminReviewCancel && (
                              <>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleApproveCancellation(leave)}
                                  isLoading={approvingId === leave.id}
                                  icon={<Check className="w-3.5 h-3.5" />}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg px-2.5 py-1.5"
                                >
                                  Approve Cancel
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeclineCancellation(leave)}
                                  isLoading={approvingId === leave.id}
                                  icon={<X className="w-3.5 h-3.5" />}
                                  className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-bold text-xs rounded-lg px-2.5 py-1.5"
                                >
                                  Decline
                                </Button>
                              </>
                            )}

                            {isMyLeave && isPending && !isLeaveDatePassed && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteLeave(leave.id)}
                                icon={<Trash2 className="w-3.5 h-3.5 text-rose-500" />}
                                className="text-xs border-rose-300 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg px-2.5 py-1.5"
                              >
                                Cancel
                              </Button>
                            )}

                            {isMyLeave && isApproved && !isCancelRequested && !isLeaveDatePassed && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenCancelModal(leave)}
                                icon={<X className="w-3.5 h-3.5 text-amber-500" />}
                                className="text-xs border-amber-500/40 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10 rounded-lg px-2.5 py-1.5"
                              >
                                Cancel Leave
                              </Button>
                            )}

                            <button
                              type="button"
                              onClick={() => setDetailLeave(leave)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-[#E2E8F0] dark:hover:bg-slate-700 transition cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Details</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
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
              readOnly
              disabled
              value={user?.fullName || applicantName}
              placeholder="Your full name"
              className="w-full bg-slate-950/50 border border-slate-700/70 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 placeholder-slate-400 cursor-not-allowed opacity-80 focus:outline-none"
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

          {leaveType.trim().toLowerCase() === 'half day' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DatePicker
                label="Date *"
                required
                disabledDates={holidayDateMap}
                value={startDate}
                onChange={(val) => {
                  setStartDate(val);
                  setEndDate(val);
                }}
              />

              <Select
                label="Session *"
                value={halfDaySession}
                onChange={(e) =>
                  setHalfDaySession(e.target.value as 'Morning Session' | 'Afternoon Session')
                }
                options={[
                  { label: 'Morning Session', value: 'Morning Session' },
                  { label: 'Afternoon Session', value: 'Afternoon Session' },
                ]}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DatePicker
                label="Start Date *"
                required
                disabledDates={holidayDateMap}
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
                disabledDates={holidayDateMap}
                value={endDate}
                onChange={(val) => setEndDate(val)}
              />
            </div>
          )}

          {startDate && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#DBEAFE]/70 dark:bg-blue-500/15 border border-[#93C5FD]/70 dark:border-blue-400/35 text-xs font-semibold text-[#052659] dark:text-[#C1E8FF]">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Selected Duration:{' '}
                <strong>
                  {leaveType.trim().toLowerCase() === 'half day'
                    ? `0.5 Day (${halfDaySession})`
                    : `${selectedDaysCount} ${selectedDaysCount === 1 ? 'Day' : 'Days'}`}
                </strong>
              </span>
            </div>
          )}

          {conflictingHolidayInSelection && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {conflictingHolidayInSelection.holidayDate} is an official holiday (
                {conflictingHolidayInSelection.reason}). You cannot apply for leave on this date.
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
              variant="secondary"
              disabled={submitting}
              onClick={() => setIsApplyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={submitting}
              disabled={submitting || Boolean(conflictingHolidayInSelection)}
            >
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
              variant="secondary"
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

            {(() => {
              const partialInfo = parsePartialCancelled(detailLeave.rejectionReason);
              if (!partialInfo) return null;
              return (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <p className="text-[11px] text-amber-400 font-bold uppercase tracking-wider">
                    Cancelled Leave Dates ({partialInfo.dates.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {partialInfo.dates.map((d) => (
                      <span
                        key={d}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 line-through"
                      >
                        {formatShortDate(d)}
                      </span>
                    ))}
                  </div>
                  {partialInfo.reason && (
                    <p className="text-xs text-slate-200 italic">
                      Reason: “{partialInfo.reason}”
                    </p>
                  )}
                </div>
              );
            })()}

            {detailLeave.reviewedBy && (
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
                  Review Summary
                </p>
                <p className="text-slate-200">
                  Reviewed by <strong>{detailLeave.reviewedBy}</strong>
                  {detailLeave.reviewedAt ? ` on ${formatLongDateTime(detailLeave.reviewedAt)}` : ''}.
                </p>
                {detailLeave.rejectionReason &&
                  !detailLeave.rejectionReason.startsWith('[PARTIAL_CANCELLED:') && (
                  <p className="mt-1.5 text-rose-400 italic">
                    “{detailLeave.rejectionReason
                      .replace(/^\[CANCEL_REQUEST_DATES:([^\]]+)\]\s*/, 'Cancellation Request (Dates: $1): ')
                      .replace(/^\[CANCEL_REQUEST(?:\|PREV_CANCELLED:[^\]]+)?\]\s*/, 'Cancellation Request: ')
                      .replace(/^\[CANCELLED\]\s*/, 'Cancelled: ')}”
                  </p>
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
              {(isAdmin || isSuperAdmin) &&
                detailLeave.status === 'APPROVED' &&
                (detailLeave.rejectionReason?.startsWith('[CANCEL_REQUEST]') ||
                  detailLeave.rejectionReason?.startsWith('[CANCEL_REQUEST_DATES:')) && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleApproveCancellation(detailLeave)}
                      isLoading={approvingId === detailLeave.id}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      Approve Cancel
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeclineCancellation(detailLeave)}
                      isLoading={approvingId === detailLeave.id}
                      className="border-rose-300 text-rose-600"
                    >
                      Decline
                    </Button>
                  </>
                )}
              <Button variant="secondary" size="sm" onClick={() => setDetailLeave(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 4: Request Leave Cancellation */}
      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => !cancelling && setIsCancelModalOpen(false)}
        title="Request Leave Cancellation"
        description="Send a request to the administrator to cancel your approved leave."
      >
        <form onSubmit={handleConfirmCancelRequest} className="space-y-4 pt-1">
          {selectedLeaveToCancel && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-200">
              <p className="font-bold">{selectedLeaveToCancel.leaveType}</p>
              <p className="opacity-80 mt-0.5">
                {formatShortDate(selectedLeaveToCancel.startDate)} – {formatShortDate(selectedLeaveToCancel.endDate)}
              </p>
            </div>
          )}

          {cancelableDatesForSelectedLeave.length > 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-100 dark:text-slate-200">
                  Select Dates to Cancel *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCancelDates((prev) =>
                      prev.length === cancelableDatesForSelectedLeave.length
                        ? []
                        : [...cancelableDatesForSelectedLeave]
                    )
                  }
                  className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer"
                >
                  {selectedCancelDates.length === cancelableDatesForSelectedLeave.length
                    ? 'Clear All'
                    : 'Select All'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cancelableDatesForSelectedLeave.map((d) => {
                  const isPicked = selectedCancelDates.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setSelectedCancelDates((prev) =>
                          prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d]
                        )
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        isPicked
                          ? 'border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500'
                          : 'border-slate-700 bg-white dark:bg-slate-900 text-slate-100 dark:text-slate-300 hover:border-amber-500/50'
                      }`}
                    >
                      {formatShortDate(d)}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Only the selected dates will be cancelled upon Admin approval; remaining dates stay approved.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-200 mb-1.5">
              Cancellation Reason *
            </label>
            <textarea
              rows={3}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Family function got cancelled, I will come to office on this date."
              className="w-full bg-slate-950/70 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-brand-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsCancelModalOpen(false)}
              disabled={cancelling}
            >
              Back
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={cancelling}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
            >
              Send Cancel Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
