'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Textarea, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';
import {
  FileText,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ExternalLink,
  MessageSquare,
  ArrowRight,
  Filter,
} from 'lucide-react';

export default function ReportsPage() {
  const { user, isAdmin } = useAuth();
  const { success, error: toastError } = useToast();

  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Review Report Modal (Admin only)
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [reviewStatus, setReviewStatus] = useState<'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED'>('APPROVED');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.reports.list({
        status: statusFilter || undefined,
      });
      setReports(res.reports);
    } catch (err: any) {
      toastError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [statusFilter]);

  const handleOpenReview = (report: any) => {
    setSelectedReport(report);
    setReviewStatus('APPROVED');
    setReviewFeedback('');
  };

  const handleExecuteReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;

    try {
      setSubmittingReview(true);
      await api.reports.review(selectedReport.id, {
        status: reviewStatus,
        feedback: reviewFeedback,
      });

      success(`Report decision submitted as ${reviewStatus.replace('_', ' ')}!`);
      setSelectedReport(null);
      fetchReports();
    } catch (err: any) {
      toastError(err.message || 'Failed to review report');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-brand-400" />
            Progress Reports & Review
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {isAdmin
              ? 'Review employee work evidence, approve task completion, and request revisions'
              : 'Track submitted work reports and read administrator feedback'}
          </p>
        </div>

        {/* Filter */}
        <div className="w-full sm:w-72">
          <Select
            size="sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Review Statuses', value: '' },
              { label: 'Submitted / Awaiting Review', value: 'SUBMITTED' },
              { label: 'Approved', value: 'APPROVED' },
              { label: 'Changes Requested', value: 'CHANGES_REQUESTED' },
              { label: 'Rejected', value: 'REJECTED' },
            ]}
          />
        </div>
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <Card className="text-center py-16">
          <FileText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No reports found</h3>
          <p className="text-xs text-slate-400 mt-1">
            {statusFilter
              ? 'No reports match the selected status filter.'
              : 'Reports submitted from assigned tasks will appear here.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <Card key={report.id} hoverEffect className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <h3 className="text-base font-bold text-white break-words">{report.title}</h3>
                    <StatusBadge status={report.status} />
                  </div>
                  <p className="text-xs text-slate-400 break-words">
                    Task: <strong className="text-slate-200">{report.task?.title}</strong>
                    {report.task?.project && ` (Project: ${report.task.project.name})`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Submitted by {report.submitter?.fullName} on {formatDate(report.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link href={`/tasks/${report.task?.id}`}>
                    <Button variant="outline" size="sm">
                      View Task
                    </Button>
                  </Link>

                  {isAdmin && ['SUBMITTED', 'UNDER_REVIEW', 'CHANGES_REQUESTED'].includes(report.status) && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleOpenReview(report)}
                      icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    >
                      Review Decision
                    </Button>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-200 leading-relaxed">
                {report.description}
              </div>

              {/* Evidence attachments */}
              {report.evidence && report.evidence.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-[11px] font-semibold text-slate-400">Attachments:</span>
                  {report.evidence.map((ev: any) => (
                    <a
                      key={ev.id}
                      href={ev.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-xs text-brand-300 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{ev.fileName}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              )}

              {/* Admin feedback if present */}
              {report.feedback && (
                <div className="p-3 rounded-xl bg-brand-950/40 border border-brand-800/50 text-xs text-brand-200">
                  <strong className="text-white">Admin Feedback:</strong> {report.feedback}
                  <span className="text-[10px] text-brand-400 ml-2">
                    (Reviewed by {report.reviewer?.fullName || 'Admin'})
                  </span>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Review Modal (Admin) */}
      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title="Review Progress Report"
        description={`Assess submission for task: "${selectedReport?.task?.title}"`}
      >
        <form onSubmit={handleExecuteReview} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Decision
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setReviewStatus('APPROVED')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition ${
                  reviewStatus === 'APPROVED'
                    ? 'bg-emerald-950/80 border-emerald-500 text-emerald-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                Approve & Complete
              </button>

              <button
                type="button"
                onClick={() => setReviewStatus('CHANGES_REQUESTED')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition ${
                  reviewStatus === 'CHANGES_REQUESTED'
                    ? 'bg-amber-950/80 border-amber-500 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <HelpCircle className="w-5 h-5 text-amber-400" />
                Request Changes
              </button>

              <button
                type="button"
                onClick={() => setReviewStatus('REJECTED')}
                className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition ${
                  reviewStatus === 'REJECTED'
                    ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <XCircle className="w-5 h-5 text-rose-400" />
                Reject Report
              </button>
            </div>
          </div>

          <Textarea
            label="Feedback & Instructions for Employee"
            rows={4}
            value={reviewFeedback}
            onChange={(e) => setReviewFeedback(e.target.value)}
            placeholder="Explain approval notes, requested revisions, or rejection rationale..."
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setSelectedReport(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={submittingReview}>
              Confirm Decision
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
