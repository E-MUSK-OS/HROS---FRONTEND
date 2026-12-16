'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getInitials } from '@/lib/utils';
import { Settings, Search, ShieldCheck, ChevronRight, Users, Lock } from 'lucide-react';

export default function AdminSettingsPage() {
  const router = useRouter();
  const { user: currentUser, isAdmin } = useAuth();
  const { error: toastError } = useToast();

  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    const fetchMembers = async () => {
      try {
        setLoading(true);
        const res = await api.users.list({ limit: 200 });
        const filtered = (res.members || []).filter(
          (m: any) => m.id !== currentUser?.id && !m.isSuperAdmin
        );
        setMembers(filtered);
      } catch (err: any) {
        toastError(err.message || 'Failed to load team members');
      } finally {
        setLoading(false);
      }
    };
    fetchMembers();
  }, [isAdmin, currentUser?.id]);

  const visibleMembers = members.filter((m) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      m.fullName?.toLowerCase().includes(q) ||
      m.userCode?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.department?.toLowerCase().includes(q) ||
      m.role?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-brand-400" />
            Workspace Settings & Access Control
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Select a team member under your administration to manage their feature permissions
          </p>
        </div>
      </div>

      <div className="max-w-md">
        <Input
          placeholder="Search by user code, name, role, or department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
        />
      </div>

      {/* Mobile Member Access Cards */}
      <div className="block md:hidden space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-900/60 animate-pulse border border-slate-800" />
            ))}
          </div>
        ) : visibleMembers.length === 0 ? (
          <Card className="text-center py-8 text-slate-500 text-xs">
            No team members found under your administration
          </Card>
        ) : (
          visibleMembers.map((m) => {
            const grantedCount = Array.isArray(m.permissions) ? m.permissions.length : 0;
            const roleLabel = m.role === 'ADMIN' ? 'ADMIN' : m.isSupervisor ? 'SUPERVISOR' : 'USER';
            return (
              <Card
                key={m.id}
                hoverEffect
                onClick={() => router.push(`/settings/${m.id}`)}
                className="p-4 space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {m.avatarUrl ? (
                      <img src={m.avatarUrl} alt={m.fullName} className="w-9 h-9 rounded-xl object-cover shrink-0" />
                    ) : (
                      <div
                        className="w-9 h-9 rounded-xl bg-brand-600 avatar-badge text-white font-bold text-xs flex items-center justify-center shrink-0"
                        style={{ color: '#FFFFFF' }}
                      >
                        <span className="text-white avatar-badge font-bold" style={{ color: '#FFFFFF' }}>
                          {getInitials(m.fullName)}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#021024] dark:text-white truncate">{m.fullName}</p>
                      <p className="text-[11px] text-slate-400 truncate">{m.email}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-brand-400 shrink-0 mt-1" />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-brand-500/15 text-brand-400 border border-brand-500/30 font-mono font-bold">
                    {m.userCode || '—'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800/60 text-slate-300 border border-slate-700/60 font-bold uppercase">
                    {roleLabel}
                  </span>
                  <span className="text-slate-400 truncate">{m.department || 'Unassigned'}</span>
                  {grantedCount > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                      {grantedCount} extra access
                    </span>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop & Tablet Table */}
      <Card className="hidden md:block overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">User Code</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Member</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Role</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Department</th>
                <th className="py-3 px-4 font-semibold whitespace-nowrap">Granted Access</th>
                <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-500">
                    Loading team members...
                  </td>
                </tr>
              ) : visibleMembers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="w-6 h-6 opacity-50" />
                      <span>No team members found under your administration</span>
                    </div>
                  </td>
                </tr>
              ) : (
                visibleMembers.map((m) => {
                  const grantedCount = Array.isArray(m.permissions) ? m.permissions.length : 0;
                  const roleLabel =
                    m.role === 'ADMIN'
                      ? 'ADMIN'
                      : m.isSupervisor
                      ? 'SUPERVISOR'
                      : 'USER';

                  return (
                    <tr
                      key={m.id}
                      onClick={() => router.push(`/settings/${m.id}`)}
                      className="hover:bg-slate-800/40 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-500/10 dark:bg-brand-500/15 border border-brand-500/25 text-brand-600 dark:text-brand-300 font-mono font-bold text-xs tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" />
                          <span>{m.userCode || '—'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {m.avatarUrl ? (
                            <img
                              src={m.avatarUrl}
                              alt={m.fullName}
                              className="w-8 h-8 rounded-xl object-cover shrink-0"
                            />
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
                            <p className="font-bold text-[#021024] dark:text-white group-hover:text-brand-400 transition">
                              {m.fullName}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{m.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            roleLabel === 'ADMIN'
                              ? 'bg-brand-500/15 text-brand-400 border-brand-500/30'
                              : roleLabel === 'SUPERVISOR'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              : 'bg-slate-800/60 text-slate-300 border-slate-700/60'
                          }`}
                        >
                          {roleLabel}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-medium text-[#021024] dark:text-slate-200">
                          {m.department || 'Unassigned'}
                        </p>
                        {m.jobTitle && (
                          <p className="text-[10px] text-slate-400">{m.jobTitle}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {grantedCount > 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {grantedCount} extra access
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800/60 text-slate-400 border border-slate-700/60">
                            <Lock className="w-3 h-3" />
                            Standard {roleLabel}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 group-hover:translate-x-0.5 transition">
                          Manage Access
                          <ChevronRight className="w-4 h-4" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
