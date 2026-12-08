'use client';

import React, { useState, useMemo } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  FileSpreadsheet,
  Users,
  ChevronDown,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface AttendanceImportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  preview: any | null;
  file: File | null;
  committing: boolean;
  onChangePeriod?: (month: number, year: number) => Promise<void>;
  onConfirmImport: (options: {
    allowOverwrite: boolean;
    skipUnmatched: boolean;
    manualMappings: Record<string, string>;
  }) => Promise<void>;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const STATUS_BADGE_MAP: Record<string, string> = {
  PRESENT: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  ABSENT: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
  HALF_DAY: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  HALF_CASUAL_LEAVE: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  WEEKLY_OFF: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
  HOLIDAY: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  PUBLIC_HOLIDAY: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  LEAVE_HOLIDAY: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  CASUAL_LEAVE: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
  PRESENT_WEEKLY_OFF: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  PUBLIC_HOLIDAY_WORKED: 'bg-teal-500/15 text-teal-400 border-teal-500/30',
  UNMAPPED_STATUS: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};

export function AttendanceImportPreviewModal({
  isOpen,
  onClose,
  preview,
  file,
  committing,
  onChangePeriod,
  onConfirmImport,
}: AttendanceImportPreviewModalProps) {
  const [activeTab, setActiveTab] = useState<'matched' | 'unmatched' | 'flagged'>('matched');
  const [expandedEmployeeIds, setExpandedEmployeeIds] = useState<Record<string, boolean>>({});
  const [manualMappings, setManualMappings] = useState<Record<string, string>>({});
  const [skipUnmatched, setSkipUnmatched] = useState(true);
  const [allowOverwrite, setAllowOverwrite] = useState(false);

  const flaggedRows = useMemo(() => {
    if (!preview?.matchedEmployees) return [];
    const items: Array<{ employeeName: string; deviceEmployeeId: string; userCode: string | null; record: any }> = [];
    for (const emp of preview.matchedEmployees) {
      for (const rec of emp.records || []) {
        if (rec.isManualPunch || rec.needsReview) {
          items.push({
            employeeName: emp.matchedUser?.fullName || emp.sheetEmployeeName,
            deviceEmployeeId: emp.deviceEmployeeId,
            userCode: emp.matchedUser?.userCode || null,
            record: rec,
          });
        }
      }
    }
    return items;
  }, [preview]);

  if (!preview) return null;

  const totals = preview.totals || {};
  const matchedEmployees: any[] = preview.matchedEmployees || [];
  const unmatchedEmployees: any[] = preview.unmatchedEmployees || [];
  const unmappedCompanyEmployees: any[] = preview.unmappedCompanyEmployees || [];

  const remainingUnmatchedCount = unmatchedEmployees.filter(
    (u) => !manualMappings[u.deviceEmployeeId]
  ).length;

  const canCommit =
    matchedEmployees.length + Object.keys(manualMappings).length > 0 &&
    (remainingUnmatchedCount === 0 || skipUnmatched) &&
    (!preview.duplicateFileWarning || allowOverwrite);

  const toggleExpand = (deviceId: string) => {
    setExpandedEmployeeIds((prev) => ({ ...prev, [deviceId]: !prev[deviceId] }));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !committing && onClose()}
      title="Biometric Attendance Import Preview"
      description={`${preview.fileName || file?.name || 'Punching Sheet'} • Sheet: ${preview.sheetName} • Period: ${preview.month}/${preview.year}`}
      maxWidth="4xl"
    >
      <div className="space-y-4 pt-1">
        {/* Multi-month filter notice & period switcher */}
        {(preview.availablePeriods?.length > 1 || preview.filteredOutRecordsCount > 0) && (
          <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-brand-200">
              <p className="font-semibold">
                Multi-month sheet detected — collecting{' '}
                <span className="text-white font-bold">
                  {MONTH_SHORT[(preview.month || 1) - 1]} {preview.year}
                </span>{' '}
                data only
              </p>
              <p className="text-brand-300/80 mt-0.5">
                {preview.filteredOutRecordsCount} record(s) from other months in this file were automatically excluded.
              </p>
            </div>
            {onChangePeriod && preview.availablePeriods?.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {preview.availablePeriods.map((p: { month: number; year: number; recordCount: number }) => {
                  const active = p.month === preview.month && p.year === preview.year;
                  return (
                    <button
                      key={`${p.year}-${p.month}`}
                      type="button"
                      disabled={committing}
                      onClick={() => onChangePeriod(p.month, p.year)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-brand-600 text-white border-brand-500'
                          : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-brand-500/50'
                      }`}
                    >
                      {MONTH_SHORT[p.month - 1]} {p.year} ({p.recordCount})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Duplicate File Warning */}
        {preview.duplicateFileWarning && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-start gap-2 text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">This exact file was already imported for {preview.month}/{preview.year}.</p>
                <p className="text-amber-300/80">
                  Enable overwrite below if you want to re-process and update existing daily attendance records.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-amber-200 font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={allowOverwrite}
                onChange={(e) => setAllowOverwrite(e.target.checked)}
                className="rounded border-amber-500/50 bg-slate-900 text-amber-500"
              />
              <span>Overwrite existing</span>
            </label>
          </div>
        )}

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-brand-400" /> Matched
            </p>
            <p className="text-lg font-extrabold text-emerald-400 mt-0.5">
              {totals.matchedEmployeesCount || 0}{' '}
              <span className="text-xs font-normal text-slate-500">/ {totals.totalEmployeesInSheet || 0}</span>
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5 text-rose-400" /> Unmatched
            </p>
            <p className={`text-lg font-extrabold mt-0.5 ${remainingUnmatchedCount > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {remainingUnmatchedCount}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <FileSpreadsheet className="w-3.5 h-3.5 text-sky-400" /> Daily Rows
            </p>
            <p className="text-lg font-extrabold text-white mt-0.5">{totals.totalRecordsCount || 0}</p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Manual Punches
            </p>
            <p className="text-lg font-extrabold text-amber-400 mt-0.5">{totals.manualPunchCount || 0}</p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-indigo-400" /> Total Worked
            </p>
            <p className="text-lg font-extrabold text-white font-mono mt-0.5">
              {totals.totalWorkedFormatted || '00:00'}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <p className="text-[11px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-emerald-400" /> OS Hrs (OT)
            </p>
            <p className="text-lg font-extrabold text-emerald-400 font-mono mt-0.5">
              {totals.totalOvertimeFormatted || '00:00'}
            </p>
            <p className="text-[10px] text-slate-500">{totals.totalOvertimeMinutes || 0} mins</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('matched')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'matched'
                ? 'bg-brand-600/20 text-brand-300 border border-brand-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Matched Employees ({matchedEmployees.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unmatched')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'unmatched'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Unmatched IDs ({unmatchedEmployees.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flagged')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              activeTab === 'flagged'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Manual Punches &amp; Review ({flaggedRows.length})
          </button>
        </div>

        {/* Tab Body */}
        <div className="max-h-[45vh] overflow-y-auto pr-1 space-y-2.5">
          {activeTab === 'matched' && (
            matchedEmployees.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
                No employees in this sheet matched an HROS Employee ID. Check the &quot;Unmatched IDs&quot; tab to map them.
              </div>
            ) : (
              matchedEmployees.map((emp) => {
                const expanded = Boolean(expandedEmployeeIds[emp.deviceEmployeeId]);
                const sum = emp.summary || {};
                return (
                  <div
                    key={emp.deviceEmployeeId}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleExpand(emp.deviceEmployeeId)}
                      className="w-full p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-slate-900/60 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {expanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-white truncate">
                              {emp.matchedUser?.fullName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-brand-500/15 text-brand-300 border border-brand-500/30 text-[10px] font-mono">
                              EmpID: {emp.deviceEmployeeId}
                            </span>
                            {emp.matchedUser?.userCode && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                                {emp.matchedUser.userCode}
                              </span>
                            )}
                            {emp.nameMismatchWarning && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                                Sheet name: &quot;{emp.sheetEmployeeName}&quot;
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            W: {sum.presentDays || 0} • A: {sum.absentDays || 0} • HD: {sum.halfDays || 0} • CL: {sum.casualLeaveDays || 0} • XX: {sum.weeklyOffDays || 0} • H/PH: {sum.holidayDays || 0}
                            {sum.manualPunchCount > 0 && (
                              <span className="text-amber-400 ml-2">• {sum.manualPunchCount} Manual</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0 pl-6 sm:pl-0">
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400">Worked</p>
                          <p className="text-xs font-bold font-mono text-white">{sum.totalWorkedFormatted || '00:00'}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] text-slate-400">OS Hrs (OT)</p>
                          <p className="text-xs font-bold font-mono text-emerald-400">
                            {sum.totalOvertimeFormatted || '00:00'} ({sum.totalOvertimeMinutes || 0}m)
                          </p>
                        </div>
                      </div>
                    </button>

                    {expanded && (
                      <div className="border-t border-slate-800 overflow-x-auto">
                        <table className="w-full text-[11px] text-left">
                          <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2">Date</th>
                              <th className="px-2 py-2">Shift</th>
                              <th className="px-2 py-2">In Time</th>
                              <th className="px-2 py-2">Out Time</th>
                              <th className="px-2 py-2">Total Hrs</th>
                              <th className="px-2 py-2">OS Hrs</th>
                              <th className="px-2 py-2">Status</th>
                              <th className="px-2 py-2">Flags</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {(emp.records || []).map((rec: any) => (
                              <tr key={rec.attendanceDate} className="hover:bg-slate-900/40">
                                <td className="px-3 py-1.5 font-mono text-slate-200 whitespace-nowrap">
                                  {rec.attendanceDate}
                                </td>
                                <td className="px-2 py-1.5 text-slate-400">{rec.shift || '—'}</td>
                                <td className="px-2 py-1.5 font-mono whitespace-nowrap">
                                  <span
                                    className={
                                      rec.manualPunchFields?.includes('inTime')
                                        ? 'px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold border border-amber-400/40'
                                        : 'text-slate-200'
                                    }
                                  >
                                    {rec.inTime || (rec.missingInPunch ? 'MISSING' : '—')}
                                  </span>
                                </td>
                                <td className="px-2 py-1.5 font-mono whitespace-nowrap">
                                  <span
                                    className={
                                      rec.manualPunchFields?.includes('outTime')
                                        ? 'px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-bold border border-amber-400/40'
                                        : 'text-slate-200'
                                    }
                                  >
                                    {rec.outTime || (rec.missingOutPunch ? 'MISSING' : '—')}
                                  </span>
                                </td>
                                <td className="px-2 py-1.5 font-mono text-slate-200">{rec.totalHrsFormatted}</td>
                                <td className="px-2 py-1.5 font-mono text-emerald-400">{rec.overtimeHrsFormatted}</td>
                                <td className="px-2 py-1.5">
                                  <span
                                    className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                                      STATUS_BADGE_MAP[rec.normalizedStatus] || 'bg-slate-800 text-slate-300 border-slate-700'
                                    }`}
                                  >
                                    {rec.rawStatus}
                                  </span>
                                </td>
                                <td className="px-2 py-1.5 text-amber-300">
                                  {rec.isManualPunch && <span className="mr-1.5 font-semibold">Manual Punch</span>}
                                  {rec.reviewReason && <span className="text-rose-300">{rec.reviewReason}</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )
          )}

          {activeTab === 'unmatched' && (
            unmatchedEmployees.length === 0 ? (
              <div className="p-6 text-center text-sm text-emerald-400 border border-emerald-500/20 bg-emerald-500/5 rounded-xl flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Every Employee ID in this sheet matched an HROS employee!
              </div>
            ) : (
              <div className="space-y-2.5">
                {unmatchedEmployees.map((u) => (
                  <div
                    key={u.deviceEmployeeId}
                    className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono text-xs font-bold">
                          EmpID: {u.deviceEmployeeId}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {u.sheetEmployeeName || 'Unknown Name in Sheet'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {u.summary?.totalDays || 0} day(s) • Worked: {u.summary?.totalWorkedFormatted || '00:00'} • OS Hrs: {u.summary?.totalOvertimeFormatted || '00:00'}
                      </p>
                    </div>

                    <div className="sm:w-64">
                      <Select
                        size="sm"
                        searchable
                        value={manualMappings[u.deviceEmployeeId] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setManualMappings((prev) => {
                            const next = { ...prev };
                            if (val) next[u.deviceEmployeeId] = val;
                            else delete next[u.deviceEmployeeId];
                            return next;
                          });
                        }}
                        placeholder="-- Skip or Assign to Employee --"
                        options={[
                          { label: '-- Skip or Assign to Employee --', value: '' },
                          ...unmappedCompanyEmployees.map((ce) => ({
                            label: `${ce.fullName} (${ce.userCode || ce.email})`,
                            value: ce.id,
                          })),
                        ]}
                      />
                    </div>
                  </div>
                ))}

                {remainingUnmatchedCount > 0 && (
                  <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipUnmatched}
                      onChange={(e) => setSkipUnmatched(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-brand-500"
                    />
                    <span>
                      Skip remaining {remainingUnmatchedCount} unmatched Employee ID(s) and import matched employees only
                    </span>
                  </label>
                )}
              </div>
            )
          )}

          {activeTab === 'flagged' && (
            flaggedRows.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400 border border-dashed border-slate-800 rounded-xl">
                No manual punches or flagged rows detected in matched employees.
              </div>
            ) : (
              <div className="border border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-900 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-2 py-2">EmpID</th>
                      <th className="px-2 py-2">Date</th>
                      <th className="px-2 py-2">In / Out</th>
                      <th className="px-2 py-2">Status</th>
                      <th className="px-3 py-2">Detection / Review Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {flaggedRows.map((item, idx) => (
                      <tr key={`${item.deviceEmployeeId}-${item.record.attendanceDate}-${idx}`}>
                        <td className="px-3 py-2 font-semibold text-white">{item.employeeName}</td>
                        <td className="px-2 py-2 font-mono text-brand-300">{item.deviceEmployeeId}</td>
                        <td className="px-2 py-2 font-mono text-slate-300">{item.record.attendanceDate}</td>
                        <td className="px-2 py-2 font-mono text-slate-200">
                          {item.record.inTime || '—'} / {item.record.outTime || '—'}
                        </td>
                        <td className="px-2 py-2">{item.record.rawStatus}</td>
                        <td className="px-3 py-2 text-amber-300">
                          {item.record.isManualPunch && (
                            <span className="inline-block mr-2 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-[10px] font-bold">
                              Manual Punch ({item.record.manualPunchFields?.join(', ')})
                            </span>
                          )}
                          {item.record.reviewReason && (
                            <span className="text-rose-300">{item.record.reviewReason}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
          <p className="text-xs text-slate-400">
            Matched records will be saved transactionally and synced to Salary &amp; Payroll ({preview.month}/{preview.year}).
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={committing}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={committing}
              disabled={!canCommit || committing}
              onClick={() =>
                onConfirmImport({
                  allowOverwrite,
                  skipUnmatched,
                  manualMappings,
                })
              }
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Confirm &amp; Import Attendance
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
