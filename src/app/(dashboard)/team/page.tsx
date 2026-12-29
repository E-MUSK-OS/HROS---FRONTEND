'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { formatDate, getInitials } from '@/lib/utils';
import Link from 'next/link';
import { TeamUserCodeModal } from '@/components/auth/TeamUserCodeModal';
import { ExcelUploadErrorModal } from '@/components/ui/ExcelUploadErrorModal';
import {
  Users,
  Search,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Trash2,
  Mail,
  Send,
  Building,
  Briefcase,
  Hash,
  Edit,
  Download,
  Upload,
} from 'lucide-react';

export default function TeamPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError, info } = useToast();

  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [memberToDelete, setMemberToDelete] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);
  const [excelErrorModal, setExcelErrorModal] = useState<{ fileName?: string; message: string } | null>(null);
  const teamExcelInputRef = useRef<HTMLInputElement | null>(null);

  // Edit Employee modal state
  const [memberToEdit, setMemberToEdit] = useState<any | null>(null);
  const [editRole, setEditRole] = useState<'ADMIN' | 'USER' | 'SUPERVISOR'>('USER');
  const [editDepartment, setEditDepartment] = useState('');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editBasicSalary, setEditBasicSalary] = useState<string>('');
  const [editDailyHours, setEditDailyHours] = useState<string>('8');
  const [editDeviceEmployeeId, setEditDeviceEmployeeId] = useState<string>('');
  const [confirmDeviceIdChange, setConfirmDeviceIdChange] = useState<boolean>(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Direct Invite Employee modal state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isTeamCodeModalOpen, setIsTeamCodeModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUserCode, setInviteUserCode] = useState('');
  const [inviteDeviceEmployeeId, setInviteDeviceEmployeeId] = useState('');
  const [inviteLeaveUnmapped, setInviteLeaveUnmapped] = useState(false);
  const [selectedInviteDepartment, setSelectedInviteDepartment] = useState('');
  const [inviteIsSupervisor, setInviteIsSupervisor] = useState(false);
  const [departmentOptions, setDepartmentOptions] = useState<string[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [inviteJobTitle, setInviteJobTitle] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);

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

  const handleOpenInviteModal = async () => {
    // If company admin hasn't configured team user code prefix yet, ask them first!
    const needsPrefixSetup = Boolean(
      isAdmin &&
      !currentUser?.isSuperAdmin &&
      (!currentUser?.userCode || !currentUser?.userCodePrefix)
    );

    if (needsPrefixSetup) {
      setIsTeamCodeModalOpen(true);
      return;
    }

    setSelectedInviteDepartment('');
    fetchDepartments();
    setIsInviteModalOpen(true);
    try {
      const res = await api.invitations.getNextCode();
      if (res?.userCode) {
        setInviteUserCode(res.userCode);
      }
    } catch {
      const p = currentUser?.userCodePrefix || 'USER';
      setInviteUserCode(`${p}-002`);
    }
  };

  const fetchMembers = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.users.list({
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setMembers(res.members);
    } catch (err: any) {
      toastError(err.message || 'Failed to load team members');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
    fetchDepartments();
  }, [statusFilter]);

  // Real-time live updates for team members
  useEffect(() => {
    if (!socket) return;

    const handleLiveTeamUpdate = () => {
      fetchMembers(true);
    };

    socket.on('team:member_joined', handleLiveTeamUpdate);
    socket.on('team:member_left', handleLiveTeamUpdate);
    socket.on('user:deleted', handleLiveTeamUpdate);
    socket.on('admin:updated', handleLiveTeamUpdate);

    return () => {
      socket.off('team:member_joined', handleLiveTeamUpdate);
      socket.off('team:member_left', handleLiveTeamUpdate);
      socket.off('user:deleted', handleLiveTeamUpdate);
      socket.off('admin:updated', handleLiveTeamUpdate);
    };
  }, [socket, search, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchMembers();
  };

  const handleToggleStatus = async (memberId: string, newStatus: string) => {
    try {
      await api.users.updateStatus(memberId, newStatus);
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, status: newStatus } : m))
      );
      success(`Member account status changed to ${newStatus}`);
    } catch (err: any) {
      toastError(err.message || 'Failed to update member status');
    }
  };

  const handleDeleteMember = async () => {
    if (!memberToDelete) return;
    try {
      setDeleting(true);
      await api.users.delete(memberToDelete.id);
      setMembers((prev) => prev.filter((m) => m.id !== memberToDelete.id));
      success(`Team member ${memberToDelete.fullName} has been deleted.`);
      setMemberToDelete(null);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete team member');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenEditModal = (member: any) => {
    setMemberToEdit(member);
    setEditRole(member.role === 'ADMIN' ? 'ADMIN' : member.isSupervisor ? 'SUPERVISOR' : 'USER');
    setEditDepartment(member.department || '');
    setEditJobTitle(member.jobTitle || '');
    setEditBasicSalary(Number(member.basicSalary) > 0 ? String(member.basicSalary) : '');
    setEditDailyHours(Number(member.dailyHours) > 0 ? String(member.dailyHours) : '8');
    setEditDeviceEmployeeId(member.deviceEmployeeId || '');
    setConfirmDeviceIdChange(false);
    fetchDepartments();
  };

  const handleSaveMemberEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberToEdit) return;

    const originalDeviceId = (memberToEdit.deviceEmployeeId || '').trim();
    const nextDeviceId = editDeviceEmployeeId.trim();
    const isChangingExistingDeviceId = Boolean(originalDeviceId) && originalDeviceId !== nextDeviceId;

    if (isChangingExistingDeviceId && !confirmDeviceIdChange) {
      toastError(
        'Please confirm the Employee ID change warning before saving.'
      );
      return;
    }

    try {
      setSavingEdit(true);
      await api.users.update(memberToEdit.id, {
        role: editRole === 'ADMIN' ? 'ADMIN' : 'USER',
        isSupervisor: editRole === 'SUPERVISOR',
        department: editDepartment || null,
        jobTitle: editJobTitle || null,
        basicSalary: Math.max(0, Number(editBasicSalary) || 0),
        dailyHours: Math.max(0.5, Math.min(24, Number(editDailyHours) || 8)),
        deviceEmployeeId: nextDeviceId || null,
      });

      success(`Updated ${memberToEdit.fullName}'s profile & salary settings successfully.`);
      setMemberToEdit(null);
      fetchMembers(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to update member');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    if (!selectedInviteDepartment.trim()) {
      toastError('Please select a department from the dropdown before sending the invitation.');
      return;
    }

    if (!inviteJobTitle.trim()) {
      toastError('Please enter a job title before sending the invitation.');
      return;
    }

    const trimmedInviteDeviceId = inviteDeviceEmployeeId.trim();
    if (!inviteLeaveUnmapped && !trimmedInviteDeviceId) {
      toastError('Please enter the Employee ID from your punching machine, or check "Leave unmapped".');
      return;
    }

    try {
      setSendingInvite(true);
      const res = await api.invitations.create({
        email: inviteEmail.trim(),
        userCode: inviteUserCode.trim() || undefined,
        deviceEmployeeId: inviteLeaveUnmapped ? null : trimmedInviteDeviceId,
        department: selectedInviteDepartment.trim(),
        jobTitle: inviteJobTitle.trim() || undefined,
        isSupervisor: inviteIsSupervisor,
      });

      if (res.emailDelivery?.accepted) {
        success(`Invitation dispatched to ${inviteEmail} with code ${res.invitation?.userCode || inviteUserCode}!`);
      } else {
        success(`Invitation created for ${inviteEmail} (Code: ${res.invitation?.userCode || inviteUserCode}).`);
      }

      setIsInviteModalOpen(false);
      setInviteEmail('');
      setInviteUserCode('');
      setInviteDeviceEmployeeId('');
      setInviteLeaveUnmapped(false);
      setSelectedInviteDepartment('');
      setInviteIsSupervisor(false);
      setInviteJobTitle('');
    } catch (err: any) {
      toastError(err.message || 'Failed to send invitation');
    } finally {
      setSendingInvite(false);
    }
  };

  const selectableMembers = members.filter(
    (m) => m.id !== currentUser?.id && !m.isSuperAdmin
  );
  const allSelectableSelected =
    selectableMembers.length > 0 &&
    selectableMembers.every((m) => selectedMemberIds.includes(m.id));

  const toggleSelectAll = () => {
    if (allSelectableSelected) {
      setSelectedMemberIds([]);
    } else {
      setSelectedMemberIds(selectableMembers.map((m) => m.id));
    }
  };

  const toggleSelectMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownloadSelectedExcel = async () => {
    if (selectedMemberIds.length === 0) {
      toastError('Please select at least one team member to download.');
      return;
    }
    try {
      setDownloadingExcel(true);
      const blob = await api.users.exportExcel(selectedMemberIds);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'team-members-edit.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toastError(err.message || 'Failed to download Excel');
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleUploadTeamExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      const orderedSelectedIds = members
        .filter((m) => selectedMemberIds.includes(m.id))
        .sort((a, b) => String(a.userCode || '').localeCompare(String(b.userCode || '')))
        .map((m) => m.id);
      const res = await api.users.bulkImport(file, orderedSelectedIds);
      success(`Successfully updated ${res.updatedCount} team member(s) from Excel.`);
      setSelectedMemberIds([]);
      fetchMembers(true);
    } catch (err: any) {
      setExcelErrorModal({
        fileName: file.name,
        message: err.message || 'Failed to upload team edit Excel sheet',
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
            <Users className="w-6 h-6 text-brand-400" />
            Team Members
          </h2>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={teamExcelInputRef}
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              onChange={handleUploadTeamExcel}
              className="hidden"
            />
            {selectedMemberIds.length > 0 && (
              <Button
                type="button"
                variant="secondary"
                onClick={handleDownloadSelectedExcel}
                isLoading={downloadingExcel}
                icon={<Download className="w-4 h-4" />}
              >
                Download Excel ({selectedMemberIds.length})
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              onClick={() => teamExcelInputRef.current?.click()}
              isLoading={uploadingExcel}
              icon={<Upload className="w-4 h-4" />}
            >
              Upload Excel
            </Button>
            <Button
              variant="primary"
              onClick={handleOpenInviteModal}
              icon={<UserPlus className="w-4 h-4" />}
            >
              Invite New Employee
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Input
            placeholder="Search by name, email, role, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

        <div className="sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'Inactive', value: 'INACTIVE' },
              { label: 'Suspended', value: 'SUSPENDED' },
            ]}
          />
        </div>
      </div>

      {/* Mobile Team Member Cards (Visible on screens < md) */}
      <div className="block md:hidden space-y-3.5">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 bg-slate-900/60 rounded-2xl animate-pulse border border-slate-800" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <Card className="text-center py-10 text-slate-500">
            No team members found
          </Card>
        ) : (
          <>
            {isAdmin && selectableMembers.length > 0 && (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-xs">
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#052659] dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    aria-label="Select all team members"
                    checked={allSelectableSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-slate-400 dark:border-slate-600 accent-brand-500 cursor-pointer"
                  />
                  <span>Select All ({selectableMembers.length})</span>
                </label>
                {selectedMemberIds.length > 0 && (
                  <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-300">
                    {selectedMemberIds.length} selected
                  </span>
                )}
              </div>
            )}
            {members.map((m) => (
            <Card key={m.id} className="p-4 space-y-3.5 border border-slate-800/80 bg-slate-900/90 shadow-md">
              {/* Top Row: User Avatar, Name, Email, and Status */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {isAdmin && m.id !== currentUser?.id && !m.isSuperAdmin && (
                    <input
                      type="checkbox"
                      aria-label={`Select ${m.fullName}`}
                      checked={selectedMemberIds.includes(m.id)}
                      onChange={() => toggleSelectMember(m.id)}
                      className="w-4 h-4 mt-3 rounded border-slate-600 accent-brand-500 cursor-pointer shrink-0"
                    />
                  )}
                  {m.avatarUrl ? (
                    <img src={m.avatarUrl} alt={m.fullName} className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-700" />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-xl bg-brand-600 avatar-badge text-white font-bold text-xs shadow-sm flex items-center justify-center shrink-0 border border-white/20"
                      style={{ color: '#FFFFFF' }}
                    >
                      <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                        {getInitials(m.fullName)}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold text-sm text-white break-words">{m.fullName}</p>
                      {m.id === currentUser?.id && (
                        <span className="text-[10px] text-brand-400 font-semibold shrink-0">(You)</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate mt-0.5">{m.email}</p>
                  </div>
                </div>

                {/* Status Badge */}
                <div className="shrink-0">
                  <StatusBadge status={m.status} />
                </div>
              </div>

              {/* Middle Section: User Code + Role Badge + Department & Job Title */}
              <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/70 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all whitespace-nowrap">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></span>
                      <span>{m.userCode || '—'}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md font-mono text-[11px] border whitespace-nowrap ${
                      m.deviceEmployeeId
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                        : 'bg-slate-800/60 text-slate-400 border-slate-700/60'
                    }`}>
                      {m.deviceEmployeeId ? `EmpID: ${m.deviceEmployeeId}` : 'No EmpID'}
                    </span>
                  </div>

                  {/* Role & Supervisor Badges */}
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
                    {m.isSupervisor && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase break-words max-w-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                        {m.department ? `${m.department} Supervisor` : 'Supervisor'}
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shrink-0 ${
                        m.role === 'ADMIN'
                          ? 'bg-brand-950 text-brand-300 border border-brand-800'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {m.role}
                    </span>
                  </div>
                </div>

                {/* Department & Job Title */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-200 truncate" title={m.department || 'General Operations'}>
                      {m.department || 'General Operations'}
                    </span>
                  </div>
                  {m.jobTitle && (
                    <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
                      <Briefcase className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate" title={m.jobTitle}>
                        {m.role === 'ADMIN' && m.jobTitle === 'Team Member' ? 'Admin' : m.jobTitle}
                      </span>
                    </div>
                  )}
                </div>

                {/* Stats: Tasks & Joined Date */}
                <div className="grid grid-cols-2 gap-3.5 sm:gap-5 pt-3 mt-1.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                  <div className="min-w-0">
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold tracking-wider">Assigned Tasks</span>
                    <span className="font-bold text-slate-200 block mt-0.5">{m._count?.assignedTasks || 0}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold tracking-wider">Joined Date</span>
                    <span className="font-medium text-slate-300 block mt-0.5 leading-snug">{formatDate(m.createdAt)}</span>
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              {isAdmin && (
                <div className="pt-2 sm:pt-2.5">
                  {m.id === currentUser?.id ? (
                    <div className="w-full text-center py-1.5 rounded-xl text-xs font-semibold bg-brand-950/60 text-brand-300 border border-brand-800/60">
                      {m.role === 'ADMIN' ? 'Current Admin' : 'Current User'}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 w-full">
                      <button
                        onClick={() => handleOpenEditModal(m)}
                        className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-brand-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                        title="Edit Member Role, Department & Job Title"
                      >
                        <Edit className="w-3.5 h-3.5 shrink-0" />
                        <span>Edit</span>
                      </button>
                      {m.status !== 'ACTIVE' ? (
                        <button
                          onClick={() => handleToggleStatus(m.id, 'ACTIVE')}
                          className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer"
                        >
                          Activate
                        </button>
                      ) : (
                        <button
                          onClick={() => handleToggleStatus(m.id, 'INACTIVE')}
                          className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center justify-center transition cursor-pointer"
                        >
                          Deactivate
                        </button>
                      )}
                      <button
                        onClick={() => setMemberToDelete(m)}
                        className="flex-1 min-w-[90px] px-2.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 hover:text-rose-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                        title="Delete Team Member"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
          </>
        )}
      </div>

      {/* Desktop & Tablet Team Table (Visible on md and larger) */}
      <Card className="hidden md:block overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[950px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                {isAdmin && (
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all team members"
                      checked={allSelectableSelected}
                      onChange={toggleSelectAll}
                      disabled={selectableMembers.length === 0}
                      className="w-4 h-4 rounded border-slate-600 accent-brand-500 cursor-pointer"
                    />
                  </th>
                )}
                <th className="py-3 px-4 font-semibold whitespace-nowrap">User Code</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Member</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Role</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Department</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Assigned Tasks</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Joined Date</th>
                {isAdmin && <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="text-center py-10 text-slate-500">
                    Loading team members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="text-center py-10 text-slate-500">
                    No team members found
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30">
                    {isAdmin && (
                      <td className="py-3.5 pl-4 pr-2 whitespace-nowrap">
                        {m.id !== currentUser?.id && !m.isSuperAdmin ? (
                          <input
                            type="checkbox"
                            aria-label={`Select ${m.fullName}`}
                            checked={selectedMemberIds.includes(m.id)}
                            onChange={() => toggleSelectMember(m.id)}
                            className="w-4 h-4 rounded border-slate-600 accent-brand-500 cursor-pointer"
                          />
                        ) : (
                          <span className="inline-block w-4 h-4" />
                        )}
                      </td>
                    )}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"></span>
                          <span>{m.userCode || '—'}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                          m.deviceEmployeeId
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                            : 'bg-slate-800/60 text-slate-400 border-slate-700/60'
                        }`}>
                          {m.deviceEmployeeId ? `EmpID: ${m.deviceEmployeeId}` : 'Unmapped'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        {m.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.fullName} className="w-8 h-8 rounded-xl object-cover shrink-0" />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-xl bg-brand-600 avatar-badge text-white font-bold text-xs shadow-sm flex items-center justify-center shrink-0"
                            style={{ color: '#FFFFFF' }}
                          >
                            <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                              {getInitials(m.fullName)}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-white whitespace-nowrap">{m.fullName}</p>
                            {m.id === currentUser?.id && (
                              <span className="text-[10px] text-brand-400 font-semibold shrink-0">(You)</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 whitespace-nowrap">{m.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-medium whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap inline-block ${
                          m.role === 'ADMIN'
                            ? 'bg-brand-950 text-brand-300 border border-brand-800'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {m.role}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-300 whitespace-nowrap">
                      <span>{m.department || '—'}</span>
                      {m.jobTitle && (
                        <span className="block text-[10px] text-slate-500 whitespace-nowrap">
                          {m.role === 'ADMIN' && m.jobTitle === 'Team Member' ? 'Admin' : m.jobTitle}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={m.status} />
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-200 whitespace-nowrap">
                      {m._count?.assignedTasks || 0}
                    </td>

                    <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">{formatDate(m.createdAt)}</td>

                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {m.id === currentUser?.id ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-950/60 text-brand-300 border border-brand-800/60 whitespace-nowrap">
                            {m.role === 'ADMIN' ? 'Current Admin' : 'Current User'}
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 justify-end whitespace-nowrap">
                            <button
                              onClick={() => handleOpenEditModal(m)}
                              className="px-2.5 py-1 rounded-lg bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 hover:border-brand-500/50 text-brand-600 dark:text-brand-300 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                              title="Edit Member Role, Department & Job Title"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            {m.status !== 'ACTIVE' ? (
                              <button
                                onClick={() => handleToggleStatus(m.id, 'ACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Activate
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleStatus(m.id, 'INACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                Deactivate
                              </button>
                            )}
                            <button
                              onClick={() => setMemberToDelete(m)}
                              className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 hover:text-rose-100 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                              title="Delete Team Member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!memberToDelete}
        onClose={() => !deleting && setMemberToDelete(null)}
        title="Delete Team Member"
        description="Permanently remove this member from your workspace"
      >
        {memberToDelete && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
              {memberToDelete.avatarUrl ? (
                <img
                  src={memberToDelete.avatarUrl}
                  alt={memberToDelete.fullName}
                  className="w-10 h-10 rounded-xl object-cover shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center font-bold text-sm shrink-0">
                  {getInitials(memberToDelete.fullName)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-white text-sm truncate">{memberToDelete.fullName}</p>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      memberToDelete.role === 'ADMIN'
                        ? 'bg-brand-950 text-brand-300 border border-brand-800'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {memberToDelete.role}
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate">{memberToDelete.email}</p>
                {memberToDelete.department && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{memberToDelete.department}</p>
                )}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-900 dark:text-rose-200">Warning: This action cannot be undone.</p>
                <p className="text-rose-700 dark:text-rose-300/80 mt-0.5 leading-relaxed">
                  All memberships, tasks, reports, and direct communications associated with this account will be cleaned up or reassigned.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMemberToDelete(null)}
                disabled={deleting}
                className="shrink-0 whitespace-nowrap"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDeleteMember}
                isLoading={deleting}
                icon={<Trash2 className="w-4 h-4" />}
              >
                Delete Member
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Invite New Employee Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => !sendingInvite && setIsInviteModalOpen(false)}
        title="Invite New Employee"
        description="Send an invitation email with a secure registration link"
        overflowVisible
      >
        <form onSubmit={handleSendInvitation} className="space-y-6 pt-2 flex flex-col justify-between flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
            <Input
              label="User Code"
              value={inviteUserCode}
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
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colleague@company.com"
              helperText="Invitation link will be dispatched here"
              icon={<Mail className="w-4 h-4" />}
            />

            <Select
              label="Department"
              required
              placeholder="Select Department"
              value={selectedInviteDepartment}
              onChange={(e) => setSelectedInviteDepartment(e.target.value)}
              options={[
                ...departmentOptions.map((name) => ({ label: name, value: name })),
                { label: 'Other', value: 'Other' },
              ]}
              icon={<Building className="w-4 h-4" />}
              helperText={
                loadingDepartments
                  ? 'Loading departments...'
                  : departmentOptions.length === 0
                  ? 'No created departments found'
                  : 'Select from created departments or Other'
              }
            />

            <Select
              label="Account Role *"
              required
              value={inviteIsSupervisor ? 'SUPERVISOR' : 'USER'}
              onChange={(e) => setInviteIsSupervisor(e.target.value === 'SUPERVISOR')}
              options={[
                { label: 'User', value: 'USER' },
                { label: 'Supervisor', value: 'SUPERVISOR' },
              ]}
              helperText="Select whether this member is a Department Supervisor or regular User"
            />

            <Input
              label="Job Title *"
              required
              value={inviteJobTitle}
              onChange={(e) => setInviteJobTitle(e.target.value)}
              placeholder="e.g. Software Engineer"
              icon={<Briefcase className="w-4 h-4" />}
              helperText="Employee's role or designation"
            />

            <div className="sm:col-span-2 space-y-2">
              <Input
                label={inviteLeaveUnmapped ? 'Employee ID (Unmapped)' : 'Employee ID *'}
                required={!inviteLeaveUnmapped}
                disabled={inviteLeaveUnmapped}
                value={inviteLeaveUnmapped ? '' : inviteDeviceEmployeeId}
                onChange={(e) => setInviteDeviceEmployeeId(e.target.value)}
                placeholder="Enter Employee ID from punching machine."
                maxLength={50}
                icon={<Hash className="w-4 h-4" />}
                helperText="Enter the exact Employee ID assigned to this employee in your office punching machine. HROS uses this ID to automatically identify the employee when importing attendance and salary data."
              />
              <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={inviteLeaveUnmapped}
                  onChange={(e) => setInviteLeaveUnmapped(e.target.checked)}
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
              onClick={() => setIsInviteModalOpen(false)}
              disabled={sendingInvite}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="px-7 py-2.5 text-sm font-bold shadow-xl shadow-brand-500/20"
              isLoading={sendingInvite}
              icon={<Send className="w-4 h-4" />}
            >
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        isOpen={!!memberToEdit}
        onClose={() => !savingEdit && setMemberToEdit(null)}
        title="Edit Team Member"
        description="Update role, department assignment, job title, and salary settings"
      >
        {memberToEdit && (
          <form onSubmit={handleSaveMemberEdit} className="space-y-5 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center gap-3">
              {memberToEdit.avatarUrl ? (
                <img
                  src={memberToEdit.avatarUrl}
                  alt={memberToEdit.fullName}
                  className="w-10 h-10 rounded-xl object-cover shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center font-bold text-sm shrink-0">
                  {getInitials(memberToEdit.fullName)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-white text-sm truncate">{memberToEdit.fullName}</p>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      memberToEdit.role === 'ADMIN'
                        ? 'bg-brand-950 text-brand-300 border border-brand-800'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {memberToEdit.role}
                  </span>
                </div>
                <p className="text-xs text-slate-400 truncate">{memberToEdit.email}</p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  {memberToEdit.userCode && (
                    <span className="text-[11px] font-mono text-brand-400">HROS: {memberToEdit.userCode}</span>
                  )}
                  <span className="text-[11px] font-mono text-emerald-400">
                    Punching ID: {memberToEdit.deviceEmployeeId || 'Unmapped'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <Select
                label="System Role *"
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as 'ADMIN' | 'USER' | 'SUPERVISOR')}
                options={[
                  { label: 'Employee (USER)', value: 'USER' },
                  { label: 'Department Supervisor (SUPERVISOR)', value: 'SUPERVISOR' },
                  ...(memberToEdit.role === 'ADMIN' ? [{ label: 'Administrator (ADMIN)', value: 'ADMIN' }] : []),
                ]}
                icon={<ShieldCheck className="w-4 h-4" />}
                helperText="Supervisors have employee access plus Invitations for their assigned department"
              />

              <Select
                label="Department"
                placeholder="Select Department"
                value={editDepartment}
                onChange={(e) => setEditDepartment(e.target.value)}
                options={[
                  { label: 'None / Unassigned', value: '' },
                  ...Array.from(new Set([
                    ...departmentOptions,
                    ...(memberToEdit.department ? [memberToEdit.department] : [])
                  ])).map((name) => ({ label: name, value: name })),
                  { label: 'Other', value: 'Other' },
                ]}
                icon={<Building className="w-4 h-4" />}
                helperText={
                  loadingDepartments
                    ? 'Loading departments...'
                    : 'Assign this user to a workspace department'
                }
              />

              <Input
                label="Job Title / Designation"
                value={editJobTitle}
                onChange={(e) => setEditJobTitle(e.target.value)}
                placeholder="e.g. Senior Software Engineer"
                icon={<Briefcase className="w-4 h-4" />}
                helperText="Employee's functional title or designation"
              />

              <div className="space-y-2">
                <Input
                  label="Employee ID (Punching Machine)"
                  value={editDeviceEmployeeId}
                  onChange={(e) => {
                    setEditDeviceEmployeeId(e.target.value);
                    setConfirmDeviceIdChange(false);
                  }}
                  placeholder="Enter Employee ID from punching machine."
                  maxLength={50}
                  icon={<Hash className="w-4 h-4" />}
                  helperText="Enter the exact Employee ID assigned to this employee in your office punching machine. HROS uses this ID to automatically identify the employee when importing attendance and salary data."
                />
                {Boolean((memberToEdit.deviceEmployeeId || '').trim()) &&
                  (memberToEdit.deviceEmployeeId || '').trim() !== editDeviceEmployeeId.trim() && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2">
                      <div className="flex items-start gap-2 text-amber-300">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                        <p className="leading-relaxed">
                          Changing this Employee ID may affect future attendance imports. Make sure the new ID matches the employee ID registered in your punching machine.
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-2 text-amber-200 font-medium cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={confirmDeviceIdChange}
                          onChange={(e) => setConfirmDeviceIdChange(e.target.checked)}
                          className="rounded border-amber-500/50 bg-slate-900 text-amber-500 focus:ring-amber-500"
                        />
                        <span>I confirm this punching machine Employee ID change</span>
                      </label>
                    </div>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Basic Salary (Monthly)"
                  type="number"
                  min={0}
                  value={editBasicSalary}
                  onChange={(e) => setEditBasicSalary(e.target.value)}
                  placeholder="e.g. 25000"
                  helperText="Auto-synced to Salary Panel"
                />
                <Input
                  label="Hours / Day"
                  type="number"
                  min={0.5}
                  max={24}
                  step="0.5"
                  value={editDailyHours}
                  onChange={(e) => setEditDailyHours(e.target.value)}
                  placeholder="8"
                  helperText="Standard working hours per day"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMemberToEdit(null)}
                disabled={savingEdit}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={savingEdit}
              >
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Team User Code Setup Modal (Prompted when inviting first user) */}
      <TeamUserCodeModal
        isOpen={isTeamCodeModalOpen}
        onClose={() => setIsTeamCodeModalOpen(false)}
        onSuccess={(newPrefix) => {
          setIsTeamCodeModalOpen(false);
          setInviteUserCode(`${newPrefix}-002`);
          setIsInviteModalOpen(true);
        }}
      />

      <ExcelUploadErrorModal
        isOpen={!!excelErrorModal}
        onClose={() => setExcelErrorModal(null)}
        title="Team Excel Upload Issue"
        fileName={excelErrorModal?.fileName}
        message={excelErrorModal?.message || ''}
      />
    </div>
  );
}
