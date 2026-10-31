'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime } from '@/lib/utils';
import { ShieldAlert, Search, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

export default function AuditLogsPage() {
  const { isAdmin } = useAuth();
  const { error: toastError } = useToast();

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionSearch, setActionSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });

  const fetchLogs = async (p = page) => {
    try {
      setLoading(true);
      const res = await api.auditLogs.list({
        page: p,
        limit: 25,
        action: actionSearch || undefined,
        entityType: entityFilter || undefined,
      });
      setLogs(res.logs);
      setPagination(res.pagination);
    } catch (err: any) {
      toastError(err.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(1);
    setPage(1);
  }, [entityFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs(1);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-brand-400" />
            System Audit Logs
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Immutable security and administrative action audit trail
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => fetchLogs()} icon={<RefreshCw className="w-3.5 h-3.5" />}>
          Refresh Trail
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1">
          <Input
            placeholder="Search by action name (e.g. USER_LOGIN, TASK_CREATED)..."
            value={actionSearch}
            onChange={(e) => setActionSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

        <div className="sm:w-56">
          <Select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            options={[
              { label: 'All Entity Types', value: '' },
              { label: 'User Actions', value: 'USER' },
              { label: 'Project Actions', value: 'PROJECT' },
              { label: 'Task Actions', value: 'TASK' },
              { label: 'Report Actions', value: 'REPORT' },
              { label: 'Invitation Actions', value: 'INVITATION' },
              { label: 'Announcement Actions', value: 'ANNOUNCEMENT' },
            ]}
          />
        </div>
      </div>

      {/* Logs Table */}
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
              <tr>
                <th className="py-3 px-4 font-semibold">Timestamp</th>
                <th className="py-3 px-4 font-semibold">Actor</th>
                <th className="py-3 px-4 font-semibold">Action</th>
                <th className="py-3 px-4 font-semibold">Target Entity</th>
                <th className="py-3 px-4 font-semibold">Metadata / IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-slate-500">
                    Loading audit trail...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-10 text-slate-500">
                    No audit records matching criteria
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                      {formatDateTime(log.createdAt)}
                    </td>

                    <td className="py-3.5 px-4">
                      {log.actor ? (
                        <div>
                          <p className="font-semibold text-white">{log.actor.fullName}</p>
                          <p className="text-[10px] text-slate-500">{log.actor.email}</p>
                        </div>
                      ) : (
                        <span className="text-slate-500 italic">System Event</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-bold text-brand-300 font-mono text-[11px]">
                      {log.action}
                    </td>

                    <td className="py-3.5 px-4 text-slate-300 font-medium">
                      {log.entityType} {log.entityId ? <span className="text-[10px] text-slate-500 font-mono">({log.entityId.slice(0, 8)}...)</span> : ''}
                    </td>

                    <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px] max-w-[220px] truncate">
                      {log.metadata ? JSON.stringify(log.metadata) : log.ipAddress || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {pagination.pages > 1 && (
          <div className="p-3 bg-slate-950/40 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>
              Page {page} of {pagination.pages} ({pagination.total} records)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  const newP = page - 1;
                  setPage(newP);
                  fetchLogs(newP);
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.pages}
                onClick={() => {
                  const newP = page + 1;
                  setPage(newP);
                  fetchLogs(newP);
                }}
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
