'use client';

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';

// Predefined department options — consistent across the entire app
const DEPARTMENT_OPTIONS = [
  { label: 'All Departments', value: '' },
  { label: 'Engineering', value: 'Engineering' },
  { label: 'Product', value: 'Product' },
  { label: 'Design', value: 'Design' },
  { label: 'Marketing', value: 'Marketing' },
  { label: 'Sales', value: 'Sales' },
  { label: 'Human Resources', value: 'Human Resources' },
  { label: 'Finance & Accounting', value: 'Finance & Accounting' },
  { label: 'Operations', value: 'Operations' },
  { label: 'Customer Support', value: 'Customer Support' },
  { label: 'Legal & Compliance', value: 'Legal & Compliance' },
  { label: 'Administration', value: 'Administration' },
  { label: 'Business Development', value: 'Business Development' },
  { label: 'Data & Analytics', value: 'Data & Analytics' },
  { label: 'IT & Infrastructure', value: 'IT & Infrastructure' },
  { label: 'Research & Development', value: 'Research & Development' },
  { label: 'Other', value: 'Other' },
];

const INVITE_DEPARTMENT_OPTIONS = [
  { label: 'Select Department *', value: '' },
  ...DEPARTMENT_OPTIONS.slice(1),
];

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

  // Direct Invite Employee modal state
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isTeamCodeModalOpen, setIsTeamCodeModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteUserCode, setInviteUserCode] = useState('');
  const [inviteDepartment, setInviteDepartment] = useState('');
  const [inviteJobTitle, setInviteJobTitle] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);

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

  const handleSendInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    if (!inviteDepartment) {
      toastError('Please select a department before sending the invitation.');
      return;
    }
    if (!inviteJobTitle.trim()) {
      toastError('Please enter a job title before sending the invitation.');
      return;
    }

    try {
      setSendingInvite(true);
      const res = await api.invitations.create({
        email: inviteEmail.trim(),
        userCode: inviteUserCode.trim() || undefined,
        department: inviteDepartment.trim() || undefined,
        jobTitle: inviteJobTitle.trim() || undefined,
      });

      if (res.emailDelivery?.accepted) {
        success(`Invitation dispatched to ${inviteEmail} with code ${res.invitation?.userCode || inviteUserCode}!`);
      } else {
        success(`Invitation created for ${inviteEmail} (Code: ${res.invitation?.userCode || inviteUserCode}).`);
      }

      setIsInviteModalOpen(false);
      setInviteEmail('');
      setInviteUserCode('');
      setInviteDepartment('');
      setInviteJobTitle('');
    } catch (err: any) {
      toastError(err.message || 'Failed to send invitation');
    } finally {
      setSendingInvite(false);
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
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Manage employee access, department roles, and account operational status
          </p>
        </div>

        {isAdmin && (
          <Button
            variant="primary"
            onClick={handleOpenInviteModal}
            icon={<UserPlus className="w-4 h-4" />}
          >
            Invite New Employee
          </Button>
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

      {/* Team Table */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[750px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold">User Code</th>
                <th className="py-3 px-4 font-semibold">Member</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Department</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Assigned Tasks</th>
                <th className="py-3 px-4 font-semibold">Joined Date</th>
                {isAdmin && <th className="py-3 px-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-500">
                    Loading team members...
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-500">
                    No team members found
                  </td>
                </tr>
              ) : (
                members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
                        {m.userCode || '—'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {m.avatarUrl ? (
                          <img src={m.avatarUrl} alt={m.fullName} className="w-8 h-8 rounded-xl object-cover" />
                        ) : (
                          <div className="w-8 h-8 rounded-xl bg-brand-600 text-brand-text flex items-center justify-center font-bold text-xs shadow-sm">
                            {getInitials(m.fullName)}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-white">{m.fullName}</p>
                            {m.id === currentUser?.id && (
                              <span className="text-[10px] text-brand-400 font-semibold">(You)</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">{m.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-medium">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          m.role === 'ADMIN'
                            ? 'bg-brand-950 text-brand-300 border border-brand-800'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {m.role}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-300">
                      {m.department || '—'}
                      {m.jobTitle && <span className="block text-[10px] text-slate-500">{m.jobTitle}</span>}
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusBadge status={m.status} />
                    </td>

                    <td className="py-3.5 px-4 font-semibold text-slate-200">
                      {m._count?.assignedTasks || 0}
                    </td>

                    <td className="py-3.5 px-4 text-slate-400">{formatDate(m.createdAt)}</td>

                    {isAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {m.id === currentUser?.id ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-brand-950/60 text-brand-300 border border-brand-800/60">
                            Current User
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            {m.status !== 'ACTIVE' ? (
                              <button
                                onClick={() => handleToggleStatus(m.id, 'ACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-800 text-emerald-300 text-[11px] font-semibold transition-colors"
                              >
                                Activate
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleStatus(m.id, 'INACTIVE')}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[11px] font-semibold transition-colors"
                              >
                                Deactivate
                              </button>
                            )}
                            <button
                              onClick={() => setMemberToDelete(m)}
                              className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 text-rose-300 hover:text-rose-100 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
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

            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-900/40 text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-rose-200">Warning: This action cannot be undone.</p>
                <p className="text-rose-300/80 mt-0.5 leading-relaxed">
                  All memberships, tasks, reports, and direct communications associated with this account will be cleaned up or reassigned.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMemberToDelete(null)}
                disabled={deleting}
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
      >
        <form onSubmit={handleSendInvitation} className="space-y-4">
          <div className="p-3 rounded-xl bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/20 flex items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold text-brand-600 dark:text-brand-300 uppercase tracking-wider block">
                Assigned User Code (Unique ID)
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sequential identifier generated automatically upon invitation
              </p>
            </div>
            <div className="font-mono font-black text-sm text-brand-600 dark:text-brand-300 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-brand-500/30 shadow-sm select-all">
              {inviteUserCode || '—'}
            </div>
          </div>

          <Input
            label="User Code (Unique Identifier)"
            value={inviteUserCode}
            onChange={(e) => setInviteUserCode(e.target.value.toUpperCase())}
            placeholder="e.g. KAPIL-002"
            helperText="Sequential 3-digit unique ID. Team members begin from 002 (001 is reserved for Admin)."
            icon={<Hash className="w-4 h-4" />}
          />

          <Input
            label="Employee Work Email"
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="colleague@company.com"
            icon={<Mail className="w-4 h-4" />}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Department *"
              required
              value={inviteDepartment}
              onChange={(e) => setInviteDepartment(e.target.value)}
              options={INVITE_DEPARTMENT_OPTIONS}
              icon={<Building className="w-4 h-4" />}
              helperText="Department the employee will join"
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
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 leading-relaxed">
            Invitations grant the <strong className="text-white">USER</strong> role. The recipient will receive an email containing a secure link to register their account with their work email.
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsInviteModalOpen(false)}
              disabled={sendingInvite}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={sendingInvite}
              icon={<Send className="w-3.5 h-3.5" />}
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
          setInviteUserCode(`${newPrefix}-002`);
          setIsInviteModalOpen(true);
        }}
      />
    </div>
  );
}
