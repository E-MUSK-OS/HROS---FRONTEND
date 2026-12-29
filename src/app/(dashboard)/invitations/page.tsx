'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmModal';
import { formatDateTime } from '@/lib/utils';
import { TeamUserCodeModal } from '@/components/auth/TeamUserCodeModal';
import { ExcelUploadErrorModal } from '@/components/ui/ExcelUploadErrorModal';
import {
  UserPlus,
  Mail,
  Send,
  RefreshCw,
  XCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Building,
  Briefcase,
  Hash,
  Trash2,
  Upload,
  Download,
} from 'lucide-react';

export default function InvitationsPage() {
  const { user, isAdmin, isSupervisor } = useAuth();
  const isDepartmentSupervisor = !isAdmin && isSupervisor;
  const { success, error: toastError, info } = useToast();
  const confirmDialog = useConfirm();

  const [invitations, setInvitations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Send Invitation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTeamCodeModalOpen, setIsTeamCodeModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [userCode, setUserCode] = useState('');
  const [deviceEmployeeId, setDeviceEmployeeId] = useState('');
  const [leaveDeviceIdUnmapped, setLeaveDeviceIdUnmapped] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [isSupervisorInvite, setIsSupervisorInvite] = useState(false);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [excelErrorModal, setExcelErrorModal] = useState<{ fileName?: string; message: string } | null>(null);
  const [downloadingSample, setDownloadingSample] = useState(false);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const fetchDepartments = async () => {
    try {
      setLoadingDepartments(true);
      const res = await api.departments.list();
      const list = (res.departments || [])
        .filter((d: any) => d.status !== 'INACTIVE')
        .map((d: any) => d.name.trim())
        .filter(Boolean);
      const unique = Array.from(new Set(list));
      setDepartmentOptions(unique);
    } catch {
      setDepartmentOptions([]);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const handleOpenModal = async () => {
    // If company admin hasn't configured team user code prefix yet, ask them first!
    const needsPrefixSetup = Boolean(
      isAdmin &&
      !user?.isSuperAdmin &&
      (!user?.userCode || !user?.userCodePrefix)
    );

    if (needsPrefixSetup) {
      setIsTeamCodeModalOpen(true);
      return;
    }

    setSelectedDepartment(isDepartmentSupervisor ? (user?.department || '') : '');
    setIsSupervisorInvite(false);
    fetchDepartments();
    setIsModalOpen(true);
    try {
      const res = await api.invitations.getNextCode();
      if (res?.userCode) {
        setUserCode(res.userCode);
      }
    } catch {
      const p = user?.userCodePrefix || 'USER';
      setUserCode(`${p}-002`);
    }
  };

  const fetchInvitations = async () => {
    try {
      setLoading(true);
      const res = await api.invitations.list({
        status: statusFilter || undefined,
      });
      setInvitations(res.invitations);
    } catch (err: any) {
      toastError(err.message || 'Failed to load invitations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvitations();
    fetchDepartments();
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('invite') === 'true' || params.get('new') === 'true') {
        handleOpenModal();
      }
    }
  }, [statusFilter]);

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    if (!selectedDepartment.trim() && !(isDepartmentSupervisor && user?.department)) {
      toastError('Please select a department from the dropdown before sending the invitation.');
      return;
    }

    if (!jobTitle.trim()) {
      toastError('Please enter a job title before sending the invitation.');
      return;
    }

    const trimmedDeviceId = deviceEmployeeId.trim();
    if (!leaveDeviceIdUnmapped && !trimmedDeviceId) {
      toastError('Please enter the Employee ID from your punching machine, or check "Leave unmapped".');
      return;
    }

    try {
      setSending(true);
      const res = await api.invitations.create({
        email,
        userCode: userCode.trim() || undefined,
        deviceEmployeeId: leaveDeviceIdUnmapped ? null : trimmedDeviceId,
        department: (isDepartmentSupervisor ? user?.department : selectedDepartment)?.trim(),
        jobTitle: jobTitle.trim() || undefined,
        isSupervisor: isAdmin ? isSupervisorInvite : false,
      });

      if (res.emailDelivery?.accepted) {
        success(`Invitation dispatched to ${email} (User Code: ${res.invitation?.userCode || userCode})! Provider accepted.`);
      } else {
        info(`Invitation recorded for ${email} (User Code: ${res.invitation?.userCode || userCode}). Note: Email provider status: ${res.emailDelivery?.error || 'logged'}`);
      }

      setIsModalOpen(false);
      setEmail('');
      setUserCode('');
      setDeviceEmployeeId('');
      setLeaveDeviceIdUnmapped(false);
      setSelectedDepartment(isDepartmentSupervisor ? (user?.department || '') : '');
      setIsSupervisorInvite(false);
      setJobTitle('');
      fetchInvitations();
    } catch (err: any) {
      toastError(err.message || 'Failed to send invitation');
    } finally {
      setSending(false);
    }
  };

  const handleResend = async (id: string, targetEmail: string) => {
    try {
      const res = await api.invitations.resend(id);
      success(`Invitation resent to ${targetEmail}`);
      fetchInvitations();
    } catch (err: any) {
      toastError(err.message || 'Failed to resend invitation');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.invitations.cancel(id);
      success('Invitation cancelled');
      fetchInvitations();
    } catch (err: any) {
      toastError(err.message || 'Failed to cancel invitation');
    }
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string, targetEmail: string) => {
    const confirmed = await confirmDialog({
      title: 'Delete Invitation',
      description: `Are you sure you want to permanently delete the invitation for ${targetEmail}?`,
      message: 'The invitee will no longer be able to use this invitation link to register.',
      confirmText: 'Delete Invitation',
      variant: 'danger',
    });
    if (!confirmed) {
      return;
    }
    try {
      setDeletingId(id);
      await api.invitations.delete(id);
      success(`Invitation for ${targetEmail} has been deleted.`);
      fetchInvitations();
    } catch (err: any) {
      toastError(err.message || 'Failed to delete invitation');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadSampleExcel = async () => {
    try {
      setDownloadingSample(true);
      const blob = await api.invitations.downloadSampleExcel();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'invitation-sample.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toastError(err.message || 'Failed to download sample Excel');
    } finally {
      setDownloadingSample(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setExcelErrorModal({
        fileName: file.name,
        message: 'Only Excel files (.xlsx or .xls) are allowed.',
      });
      return;
    }

    try {
      setUploadingExcel(true);
      const res = await api.invitations.bulkUpload(file);
      success(`Successfully sent ${res.createdCount} invitation(s) from Excel.`);
      fetchInvitations();
    } catch (err: any) {
      setExcelErrorModal({
        fileName: file.name,
        message: err.message || 'Failed to upload invitation Excel sheet',
      });
    } finally {
      setUploadingExcel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-brand-400" />
            Employee Invitations
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Send secure workspace invitations, monitor delivery states, and manage onboarding tokens
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            onChange={handleExcelUpload}
            className="hidden"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleDownloadSampleExcel}
            isLoading={downloadingSample}
            icon={<Download className="w-4 h-4" />}
          >
            Sample Excel
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => excelInputRef.current?.click()}
            isLoading={uploadingExcel}
            icon={<Upload className="w-4 h-4" />}
          >
            Upload Excel
          </Button>
          <Button
            variant="primary"
            onClick={handleOpenModal}
            icon={<Send className="w-4 h-4" />}
          >
            Send Workspace Invitation
          </Button>
        </div>
      </div>

      {/* Filter */}
      <div className="flex justify-end">
        <div className="w-full sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Pending', value: 'PENDING' },
              { label: 'Accepted', value: 'ACCEPTED' },
              { label: 'Expired', value: 'EXPIRED' },
              { label: 'Cancelled', value: 'CANCELLED' },
            ]}
          />
        </div>
      </div>

      {/* Mobile Invitations Cards (Visible on screens < md) */}
      <div className="block md:hidden space-y-3.5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 bg-slate-900/60 rounded-2xl animate-pulse border border-slate-800" />
            ))}
          </div>
        ) : invitations.length === 0 ? (
          <Card className="text-center py-10 text-slate-500">
            No invitations found
          </Card>
        ) : (
          invitations.map((inv) => (
            <Card key={inv.id} className="p-4 space-y-4 border border-slate-800/80 bg-slate-900/90 shadow-md">
              {/* Top Row: User Code + Status Badge */}
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></span>
                  <span>{inv.userCode || '—'}</span>
                </div>
                <div className="shrink-0">
                  <StatusBadge status={inv.status} />
                </div>
              </div>

              {/* Recipient Email & Department */}
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/70 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white break-all">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{inv.email}</span>
                </div>

                {/* Department & Job Title */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
                    <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-200 break-words min-w-0" title={inv.department || 'General Operations'}>
                      {inv.department || 'General Operations'}
                    </span>
                    {inv.isSupervisor && (
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 break-words max-w-full">
                        Supervisor
                      </span>
                    )}
                  </div>
                  {inv.jobTitle && (
                    <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
                      <Briefcase className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate" title={inv.jobTitle}>
                        {inv.jobTitle}
                      </span>
                    </div>
                  )}
                </div>

                {/* Metadata: Invited By & Invited On */}
                <div className="grid grid-cols-2 gap-3.5 sm:gap-5 pt-3 mt-1.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                  <div className="min-w-0">
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold tracking-wider">Invited By</span>
                    <span className="font-medium text-slate-300 truncate block mt-0.5" title={inv.invitedBy?.fullName || '—'}>
                      {inv.invitedBy?.fullName || '—'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold tracking-wider">Invited On</span>
                    <span className="font-medium text-slate-300 block mt-0.5 leading-snug">
                      {formatDateTime(inv.createdAt || inv.expiresAt)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="pt-2 sm:pt-2.5">
                {inv.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2 w-full">
                    <button
                      onClick={() => handleResend(inv.id, inv.email)}
                      title="Resend invitation email"
                      className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <span>Resend</span>
                    </button>
                    <button
                      onClick={() => handleCancel(inv.id)}
                      title="Cancel pending invitation"
                      className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-amber-950/60 hover:bg-amber-900 border border-amber-800/60 text-amber-300 text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleDelete(inv.id, inv.email)}
                      title="Delete invitation permanently"
                      disabled={deletingId === inv.id}
                      className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
                {inv.status === 'ACCEPTED' && (
                  <div className="flex items-center justify-between w-full">
                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      Onboarded
                    </span>
                    <button
                      onClick={() => handleDelete(inv.id, inv.email)}
                      title="Delete invitation record"
                      disabled={deletingId === inv.id}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-900 border border-slate-700 hover:border-rose-800 text-slate-400 hover:text-rose-300 text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
                {['EXPIRED', 'CANCELLED'].includes(inv.status) && (
                  <div className="flex items-center justify-end gap-2 w-full">
                    <button
                      onClick={() => handleResend(inv.id, inv.email)}
                      title="Renew invitation email"
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      Renew
                    </button>
                    <button
                      onClick={() => handleDelete(inv.id, inv.email)}
                      title="Delete invitation permanently"
                      disabled={deletingId === inv.id}
                      className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Desktop & Tablet Invitations Table (Visible on md and larger) */}
      <Card className="hidden md:block overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[850px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">User Code</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Recipient Email</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Department & Title</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Invited By</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Invited On</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-500">
                    Loading invitations...
                  </td>
                </tr>
              ) : invitations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-500">
                    No invitations found
                  </td>
                </tr>
              ) : (
                invitations.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></span>
                        <span>{inv.userCode || '—'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2 whitespace-nowrap">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{inv.email}</span>
                    </td>

                    <td className="py-3.5 px-4 text-[#021024] dark:text-slate-200 font-medium whitespace-nowrap">
                      <span>{inv.department || '—'}</span>
                      {inv.isSupervisor && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Supervisor
                        </span>
                      )}
                      {inv.jobTitle && <span className="block text-[10px] text-[#1E4D7B] dark:text-slate-400 whitespace-nowrap">{inv.jobTitle}</span>}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.status} />
                    </td>

                    <td className="py-3.5 px-4 text-[#052659] dark:text-slate-300 font-medium whitespace-nowrap">{inv.invitedBy?.fullName}</td>

                    <td className="py-3.5 px-4 text-[#1E4D7B] dark:text-slate-400 whitespace-nowrap">{formatDateTime(inv.createdAt || inv.expiresAt)}</td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {inv.status === 'PENDING' && (
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            onClick={() => handleResend(inv.id, inv.email)}
                            title="Resend invitation email"
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold inline-flex items-center gap-1 transition whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" /> Resend
                          </button>
                          <button
                            onClick={() => handleCancel(inv.id)}
                            title="Cancel pending invitation"
                            className="px-2 py-1 rounded bg-amber-950/60 hover:bg-amber-900 border border-amber-800/60 text-amber-300 text-[10px] font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id, inv.email)}
                            title="Delete invitation permanently"
                            disabled={deletingId === inv.id}
                            className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-[10px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}
                      {inv.status === 'ACCEPTED' && (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-[10px] font-semibold text-emerald-400">Onboarded</span>
                          <button
                            onClick={() => handleDelete(inv.id, inv.email)}
                            title="Delete invitation record"
                            disabled={deletingId === inv.id}
                            className="p-1 rounded bg-slate-800 hover:bg-rose-900 border border-slate-700 hover:border-rose-800 text-slate-400 hover:text-rose-300 text-[10px] transition disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      {['EXPIRED', 'CANCELLED'].includes(inv.status) && (
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            onClick={() => handleResend(inv.id, inv.email)}
                            title="Renew invitation email"
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold cursor-pointer"
                          >
                            Renew
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id, inv.email)}
                            title="Delete invitation permanently"
                            disabled={deletingId === inv.id}
                            className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-[10px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" /> Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Send Invitation Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Invite New Employee"
        description="A real invitation email with an onboarding token link will be dispatched"
        overflowVisible
      >
        <form onSubmit={handleSendInvitation} className="space-y-6 pt-2 flex flex-col justify-between flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            <Input
              label="User Code"
              value={userCode}
              readOnly
              placeholder="Auto-assigned"
              helperText="Auto-assigned unique ID (non-editable)"
              icon={<Hash className="w-4 h-4 text-slate-500" />}
              className="bg-slate-950/80 border-slate-800 text-slate-300 font-mono cursor-not-allowed select-all"
            />

            <Input
              label="Employee Work Email *"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              helperText="Invitation link will be dispatched here"
              icon={<Mail className="w-4 h-4" />}
            />

            <Select
              label="Department"
              required
              disabled={isDepartmentSupervisor}
              placeholder="Select Department"
              value={isDepartmentSupervisor ? (user?.department || '') : selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              options={[
                ...departmentOptions.map((name) => ({ label: name, value: name })),
                ...(isDepartmentSupervisor && user?.department && !departmentOptions.includes(user.department)
                  ? [{ label: user.department, value: user.department }]
                  : []),
                { label: 'Other', value: 'Other' },
              ]}
              icon={<Building className="w-4 h-4" />}
              helperText={
                isDepartmentSupervisor
                  ? 'Fixed to your assigned department'
                  : loadingDepartments
                  ? 'Loading departments...'
                  : departmentOptions.length === 0
                  ? 'No created departments found'
                  : 'Select from created departments or Other'
              }
            />

            {isAdmin && (
              <Select
                label="Account Role *"
                required
                value={isSupervisorInvite ? 'SUPERVISOR' : 'USER'}
                onChange={(e) => setIsSupervisorInvite(e.target.value === 'SUPERVISOR')}
                options={[
                  { label: 'User', value: 'USER' },
                  { label: 'Supervisor', value: 'SUPERVISOR' },
                ]}
                helperText="Select whether this member is a Department Supervisor or regular User"
              />
            )}

            <Input
              label="Job Title *"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Full-Stack Developer"
              icon={<Briefcase className="w-4 h-4" />}
              helperText="Employee's role or designation"
            />

            <div className="sm:col-span-2 space-y-2">
              <Input
                label={leaveDeviceIdUnmapped ? 'Employee ID (Unmapped)' : 'Employee ID *'}
                required={!leaveDeviceIdUnmapped}
                disabled={leaveDeviceIdUnmapped}
                value={leaveDeviceIdUnmapped ? '' : deviceEmployeeId}
                onChange={(e) => setDeviceEmployeeId(e.target.value)}
                placeholder="Enter Employee ID from punching machine."
                maxLength={50}
                icon={<Hash className="w-4 h-4" />}
                helperText="Enter the exact Employee ID assigned to this employee in your office punching machine. HROS uses this ID to automatically identify the employee when importing attendance and salary data."
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={leaveDeviceIdUnmapped}
                  onChange={(e) => setLeaveDeviceIdUnmapped(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-900 text-brand-500 focus:ring-brand-500"
                />
                <span>Employee does not have a punching machine ID yet (leave explicitly unmapped)</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-5 border-t border-slate-800 mt-6">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-6 py-2.5 text-sm font-semibold border-slate-700 hover:bg-slate-800/80"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="px-7 py-2.5 text-sm font-bold shadow-xl shadow-brand-500/20"
              isLoading={sending}
              icon={<Send className="w-4 h-4" />}
            >
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Team User Code Setup Modal (Prompted when inviting first user) */}
      <TeamUserCodeModal
        isOpen={isTeamCodeModalOpen}
        onClose={() => setIsTeamCodeModalOpen(false)}
        onSuccess={(newPrefix) => {
          setIsTeamCodeModalOpen(false);
          setUserCode(`${newPrefix}-002`);
          setIsModalOpen(true);
        }}
      />

      <ExcelUploadErrorModal
        isOpen={!!excelErrorModal}
        onClose={() => setExcelErrorModal(null)}
        title="Invitation Excel Upload Issue"
        fileName={excelErrorModal?.fileName}
        message={excelErrorModal?.message || ''}
      />
    </div>
  );
}
