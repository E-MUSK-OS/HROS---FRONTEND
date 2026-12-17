'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { getInitials, cn } from '@/lib/utils';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Save,
  PlusCircle,
  MinusCircle,
} from 'lucide-react';

interface PermissionItem {
  key: string;
  label: string;
  description: string;
  category: string;
}

const STANDARD_USER_ACCESS = [
  { label: 'Workspace Dashboard', description: 'View personal tasks, upcoming deadlines, and company announcements.' },
  { label: 'Tasks & Reports', description: 'View assigned tasks, update progress checklists, and submit reports.' },
  { label: 'Apply Leave & View Holidays', description: 'Submit leave requests, request partial cancellations, and view company calendar.' },
  { label: 'View Own Salary', description: 'View personal monthly salary slips once finalized and paid.' },
  { label: 'Team Chat & Notifications', description: 'Participate in direct and group chats and receive real-time notifications.' },
];

export default function UserAccessSettingsPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const { success, error: toastError } = useToast();

  const [member, setMember] = useState<any | null>(null);
  const [catalog, setCatalog] = useState<PermissionItem[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [initialPermissions, setInitialPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchPermissions = async () => {
      try {
        setLoading(true);
        const res = await api.users.getPermissions(id);
        setMember(res.member);
        setCatalog(res.catalog || []);
        const perms = Array.isArray(res.member?.permissions) ? res.member.permissions : [];
        setSelectedPermissions(perms);
        setInitialPermissions(perms);
      } catch (err: any) {
        toastError(err.message || 'Failed to load user access settings');
      } finally {
        setLoading(false);
      }
    };
    fetchPermissions();
  }, [id]);

  const togglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const hasChanges =
    selectedPermissions.length !== initialPermissions.length ||
    selectedPermissions.some((k) => !initialPermissions.includes(k));

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await api.users.updatePermissions(id, selectedPermissions);
      const updated = res.permissions || [];
      setSelectedPermissions(updated);
      setInitialPermissions(updated);
      success(
        res.newlyGranted?.length
          ? `Access updated & notification sent to ${member?.fullName}!`
          : `Access permissions saved for ${member?.fullName}.`
      );
    } catch (err: any) {
      toastError(err.message || 'Failed to save access permissions');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-2xl bg-slate-900/60 animate-pulse border border-slate-800" />
        <div className="h-64 rounded-2xl bg-slate-900/60 animate-pulse border border-slate-800" />
      </div>
    );
  }

  if (!member) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm text-slate-400">Team member not found.</p>
        <Link href="/settings" className="text-xs font-semibold text-brand-400 hover:underline">
          ← Back to Settings
        </Link>
      </Card>
    );
  }

const SUPERVISOR_DEFAULT_KEYS = new Set([
  'manage_projects',
  'assign_tasks',
  'review_reports',
  'manage_invitations',
  'create_group_chats',
]);

  const isMemberSupervisor = Boolean(member.isSupervisor) && member.role !== 'ADMIN';
  const supervisorDefaultItems = isMemberSupervisor
    ? catalog.filter((item) => SUPERVISOR_DEFAULT_KEYS.has(item.key))
    : [];
  const grantedItems = catalog.filter(
    (item) =>
      selectedPermissions.includes(item.key) &&
      (!isMemberSupervisor || !SUPERVISOR_DEFAULT_KEYS.has(item.key))
  );
  const unaccessedItems = catalog.filter(
    (item) =>
      !selectedPermissions.includes(item.key) &&
      (!isMemberSupervisor || !SUPERVISOR_DEFAULT_KEYS.has(item.key))
  );
  const roleLabel =
    member.role === 'ADMIN' ? 'ADMIN' : member.isSupervisor ? 'SUPERVISOR' : 'USER';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/settings"
            aria-label="Back to Settings"
            className="manage-access-back-btn w-9 h-9 rounded-xl border flex items-center justify-center transition shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Manage User Access
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Grant or revoke feature permissions for {member.fullName}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={handleSave}
          isLoading={saving}
          disabled={!hasChanges}
          icon={<Save className="w-4 h-4" />}
        >
          Save Access Changes
        </Button>
      </div>

      {/* Member Summary Card */}
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {member.avatarUrl ? (
            <img
              src={member.avatarUrl}
              alt={member.fullName}
              className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-slate-700"
            />
          ) : (
            <div
              className="w-12 h-12 rounded-2xl bg-brand-600 avatar-badge text-white font-bold text-sm shadow-sm flex items-center justify-center shrink-0"
              style={{ color: '#FFFFFF' }}
            >
              <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                {getInitials(member.fullName)}
              </span>
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-white">{member.fullName}</h3>
              {member.userCode && (
                <span className="px-2 py-0.5 rounded bg-brand-500/15 text-brand-400 border border-brand-500/30 font-mono text-[11px] font-bold">
                  {member.userCode}
                </span>
              )}
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold uppercase">
                {roleLabel}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {member.email} • {member.department || 'Unassigned'}
              {member.jobTitle ? ` • ${member.jobTitle}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
            {grantedItems.length} Extra Access Granted
          </span>
        </div>
      </Card>

      {/* Current Access Section */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Current Access ({STANDARD_USER_ACCESS.length + supervisorDefaultItems.length + grantedItems.length})
              </h3>
              <p className="text-xs text-slate-400">
                Features {member.fullName} currently has access to
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {STANDARD_USER_ACCESS.map((item) => (
            <div
              key={item.label}
              className="p-3.5 rounded-xl border border-slate-800/80 bg-slate-950/40 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-white">{item.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{item.description}</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                Default
              </span>
            </div>
          ))}

          {supervisorDefaultItems.map((item) => (
            <div
              key={item.key}
              className="p-3.5 rounded-xl border border-slate-800/80 bg-slate-950/40 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-bold text-white">{item.label}</p>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-400">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{item.description}</p>
                </div>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                Supervisor
              </span>
            </div>
          ))}

          {grantedItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => togglePermission(item.key)}
              className={cn(
                'p-3.5 rounded-xl border-2 text-left transition cursor-pointer flex items-start justify-between gap-3 group',
                'border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/15'
              )}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-bold text-white">{item.label}</p>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">{item.description}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 shrink-0">
                <MinusCircle className="w-3.5 h-3.5" />
                Remove
              </span>
            </button>
          ))}
        </div>
      </Card>

      {/* Unaccessed / Restricted Features Section */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/70">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Restricted / Unaccessed Features ({unaccessedItems.length})
              </h3>
              <p className="text-xs text-slate-400">
                Select any feature below to grant access to {member.fullName}
              </p>
            </div>
          </div>
        </div>

        {unaccessedItems.length === 0 ? (
          <p className="text-xs text-emerald-400 py-4 text-center font-medium">
            All available admin features have been granted to {member.fullName}.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unaccessedItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => togglePermission(item.key)}
                className={cn(
                  'p-3.5 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-3 group',
                  'border-slate-700/80 bg-slate-950/30 hover:border-brand-500/60 hover:bg-brand-500/10'
                )}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 text-slate-400 group-hover:text-brand-400 shrink-0 mt-0.5 transition" />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-bold text-white">{item.label}</p>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">{item.description}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-400 shrink-0">
                  <PlusCircle className="w-3.5 h-3.5" />
                  Grant
                </span>
              </button>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
