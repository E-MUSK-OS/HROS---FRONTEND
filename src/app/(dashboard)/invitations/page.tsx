'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime } from '@/lib/utils';
import { TeamUserCodeModal } from '@/components/auth/TeamUserCodeModal';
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
} from 'lucide-react';

// Predefined department options — consistent across the entire app
const DEPARTMENT_OPTIONS = [
  { label: 'Select Department *', value: '' },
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

export default function InvitationsPage() {
  const { user, isAdmin } = useAuth();
  const { success, error: toastError, info } = useToast();

  const [invitations, setInvitations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Send Invitation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTeamCodeModalOpen, setIsTeamCodeModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [userCode, setUserCode] = useState('');
  const [department, setDepartment] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [sending, setSending] = useState(false);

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
    if (!department) {
      toastError('Please select a department before sending the invitation.');
      return;
    }
    if (!jobTitle.trim()) {
      toastError('Please enter a job title before sending the invitation.');
      return;
    }

    try {
      setSending(true);
      const res = await api.invitations.create({
        email,
        userCode: userCode.trim() || undefined,
        department: department || undefined,
        jobTitle: jobTitle || undefined,
      });

      if (res.emailDelivery?.accepted) {
        success(`Invitation dispatched to ${email} (User Code: ${res.invitation?.userCode || userCode})! Provider accepted.`);
      } else {
        info(`Invitation recorded for ${email} (User Code: ${res.invitation?.userCode || userCode}). Note: Email provider status: ${res.emailDelivery?.error || 'logged'}`);
      }

      setIsModalOpen(false);
      setEmail('');
      setUserCode('');
      setDepartment('');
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
    if (!window.confirm(`Are you sure you want to permanently delete the invitation for ${targetEmail}?`)) {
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

        <Button
          variant="primary"
          onClick={handleOpenModal}
          icon={<Send className="w-4 h-4" />}
        >
          Send Workspace Invitation
        </Button>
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

      {/* Invitations Table */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[720px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold">User Code</th>
                <th className="py-3 px-4 font-semibold">Recipient Email</th>
                <th className="py-3 px-4 font-semibold">Department & Title</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Invited By</th>
                <th className="py-3 px-4 font-semibold">Expires At</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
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
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider shadow-sm select-all">
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
                        {inv.userCode || '—'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      {inv.email}
                    </td>

                    <td className="py-3.5 px-4 text-slate-300">
                      {inv.department || '—'}
                      {inv.jobTitle && <span className="block text-[10px] text-slate-500">{inv.jobTitle}</span>}
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusBadge status={inv.status} />
                    </td>

                    <td className="py-3.5 px-4 text-slate-400">{inv.invitedBy?.fullName}</td>

                    <td className="py-3.5 px-4 text-slate-400">{formatDateTime(inv.expiresAt)}</td>

                    <td className="py-3.5 px-4 text-right">
                      {inv.status === 'PENDING' && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleResend(inv.id, inv.email)}
                            title="Resend invitation email"
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold inline-flex items-center gap-1 transition"
                          >
                            <RefreshCw className="w-3 h-3" /> Resend
                          </button>
                          <button
                            onClick={() => handleCancel(inv.id)}
                            title="Cancel pending invitation"
                            className="px-2 py-1 rounded bg-amber-950/60 hover:bg-amber-900 border border-amber-800/60 text-amber-300 text-[10px] font-semibold transition"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id, inv.email)}
                            title="Delete invitation permanently"
                            disabled={deletingId === inv.id}
                            className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-[10px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50"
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
                            className="p-1 rounded bg-slate-800 hover:bg-rose-900 border border-slate-700 hover:border-rose-800 text-slate-400 hover:text-rose-300 text-[10px] transition disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      {['EXPIRED', 'CANCELLED'].includes(inv.status) && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleResend(inv.id, inv.email)}
                            title="Renew invitation email"
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold"
                          >
                            Renew
                          </button>
                          <button
                            onClick={() => handleDelete(inv.id, inv.email)}
                            title="Delete invitation permanently"
                            disabled={deletingId === inv.id}
                            className="px-2 py-1 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 text-rose-300 text-[10px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50"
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
              {userCode || '—'}
            </div>
          </div>

          <Input
            label="User Code (Unique Identifier)"
            value={userCode}
            onChange={(e) => setUserCode(e.target.value.toUpperCase())}
            placeholder="e.g. KAPIL-002"
            helperText="Sequential 3-digit unique ID. Team members begin from 002 (001 is reserved for Admin)."
            icon={<Hash className="w-4 h-4" />}
          />

          <Input
            label="Employee Work Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="colleague@company.com"
            icon={<Mail className="w-4 h-4" />}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Department *"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              options={DEPARTMENT_OPTIONS}
              icon={<Building className="w-4 h-4" />}
              helperText="Department the employee will join"
            />

            <Input
              label="Job Title *"
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Full-Stack Developer"
              icon={<Briefcase className="w-4 h-4" />}
              helperText="Employee's role or designation"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 leading-relaxed">
            Invitations grant the <strong className="text-white">USER</strong> role. The recipient will be guided through a verified registration page and can only register using this designated email.
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={sending} icon={<Send className="w-3.5 h-3.5" />}>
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
    </div>
  );
}
