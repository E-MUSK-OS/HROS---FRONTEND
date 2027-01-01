'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { AttendanceImportPreviewModal } from '@/components/salary/AttendanceImportPreviewModal';
import { ExcelUploadErrorModal } from '@/components/ui/ExcelUploadErrorModal';
import { getInitials } from '@/lib/utils';
import { useLockBackgroundScroll } from '@/hooks/useLockBackgroundScroll';
import {
  Wallet,
  Search,
  Save,
  CheckCircle2,
  Clock,
  Users,
  TrendingUp,
  MinusCircle,
  PlusCircle,
  Eye,
  Lock,
  Calendar,
  Upload,
  Download,
  ChevronDown,
  Check,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

interface SalaryDraft {
  basicSalary: string | number;
  dailyHours: string | number;
  monthlyHours?: number | null;
  workedHours: string | number;
  overtimeHours: string | number;
  fullLeaveDays: string | number;
  halfDays: string | number;
  lessHours: string | number;
  otherDeduction: string | number;
  bonus: string | number;
  status: 'PENDING' | 'PAID';
  remarks: string;
  isDirty?: boolean;
  isSaved?: boolean;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function computeSalary(draft: SalaryDraft, month: number, year: number) {
  const daysInMonth = new Date(year, month, 0).getDate() || 30;
  const basicSalary = Math.max(0, Number(draft.basicSalary) || 0);
  const dailyHours = Math.max(0.5, Number(draft.dailyHours) || 8);
  const baseMonthlyHours = round2(dailyHours * daysInMonth);
  const monthlyHours =
    draft.monthlyHours !== undefined && draft.monthlyHours !== null
      ? round2(Math.max(0, Number(draft.monthlyHours) || 0))
      : baseMonthlyHours;
  const hasWorkedHours =
    draft.workedHours !== '' && draft.workedHours !== undefined && draft.workedHours !== null;
  const workedHours = hasWorkedHours ? Math.max(0, Number(draft.workedHours) || 0) : monthlyHours;
  const overtimeHours = Math.max(0, Number(draft.overtimeHours) || 0);
  const fullLeaveDays = hasWorkedHours ? 0 : Math.max(0, Number(draft.fullLeaveDays) || 0);
  const halfDays = hasWorkedHours ? 0 : Math.max(0, Number(draft.halfDays) || 0);
  const shortHours = hasWorkedHours
    ? round2(Math.max(0, monthlyHours - workedHours))
    : Math.max(0, Number(draft.lessHours) || 0);
  const extraHours = hasWorkedHours ? round2(Math.max(0, workedHours - monthlyHours)) : 0;
  const otherDeduction = Math.max(0, Number(draft.otherDeduction) || 0);
  const bonus = Math.max(0, Number(draft.bonus) || 0);

  const perHourRate = round2(basicSalary / baseMonthlyHours);
  const overtimePay = round2(overtimeHours * perHourRate);
  const leaveDeduction = round2(fullLeaveDays * dailyHours * perHourRate);
  const halfDayDeduction = round2(halfDays * (dailyHours / 2) * perHourRate);
  const lessHoursDeduction = round2(shortHours * perHourRate);
  const totalDeduction = round2(leaveDeduction + halfDayDeduction + lessHoursDeduction + otherDeduction);
  const netSalary = round2(Math.max(0, basicSalary + overtimePay + bonus - totalDeduction));

  return {
    dailyHours,
    monthlyHours,
    workedHours: round2(workedHours),
    hasWorkedHours,
    shortHours,
    extraHours,
    perHourRate,
    overtimePay,
    leaveDeduction,
    halfDayDeduction,
    lessHoursDeduction,
    totalDeduction,
    netSalary,
  };
}

function formatCurrency(val: number | string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parsePunchingSheetCsv(rawText: string) {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const headers = splitCsvLine(lines[0], delimiter).map((h) =>
    h.toLowerCase().replace(/[^a-z0-9]/g, '')
  );

  const findCol = (candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idIdx = findCol(['usercode', 'empcode', 'empid', 'code', 'email', 'fullname', 'employeename', 'employee', 'name']);
  const workedIdx = findCol(['totalworkedhours', 'workedhours', 'totalworked', 'hoursworked', 'totalhours', 'workedhrs', 'worked']);
  const otIdx = findCol(['overtimehours', 'overtime', 'othours', 'othrs', 'ot']);
  const leaveIdx = findCol(['fullleavedays', 'leavedays', 'leaves', 'leave', 'absent']);
  const halfIdx = findCol(['halfdays', 'halfday', 'half']);
  const lessIdx = findCol(['lesshours', 'lesshour', 'lesshrs', 'shorthours', 'short']);
  const bonusIdx = findCol(['bonus', 'allowance']);
  const dedIdx = findCol(['otherdeduction', 'deduction', 'penalty', 'fine']);
  const remIdx = findCol(['remarks', 'remark', 'notes', 'note']);

  if (idIdx === -1) return [];

  const rows: Array<{
    identifier: string;
    workedHours?: number;
    overtimeHours?: number;
    fullLeaveDays?: number;
    halfDays?: number;
    lessHours?: number;
    bonus?: number;
    otherDeduction?: number;
    remarks?: string;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const identifier = cols[idIdx]?.trim();
    if (!identifier) continue;

    const numOrUndef = (idx: number) => {
      if (idx === -1 || cols[idx] === undefined || cols[idx] === '') return undefined;
      const n = Number(cols[idx].replace(/[^0-9.-]/g, ''));
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    };

    rows.push({
      identifier,
      workedHours: numOrUndef(workedIdx),
      overtimeHours: numOrUndef(otIdx),
      fullLeaveDays: numOrUndef(leaveIdx),
      halfDays: numOrUndef(halfIdx),
      lessHours: numOrUndef(lessIdx),
      bonus: numOrUndef(bonusIdx),
      otherDeduction: numOrUndef(dedIdx),
      remarks: remIdx !== -1 && cols[remIdx] ? cols[remIdx] : undefined,
    });
  }

  return rows;
}

interface CustomSelectOption<T extends string | number> {
  label: string;
  shortLabel?: string;
  value: T;
}

function CustomSelect<T extends string | number>({
  value,
  options,
  onChange,
  icon,
  headerLabel,
  columns = 1,
  minWidthClass = 'min-w-[130px]',
  className = '',
  align = 'left',
  variant = 'standalone',
}: {
  value: T;
  options: CustomSelectOption<T>[];
  onChange: (val: T) => void;
  icon?: React.ReactNode;
  headerLabel?: string;
  columns?: 1 | 3;
  minWidthClass?: string;
  className?: string;
  align?: 'left' | 'right';
  variant?: 'standalone' | 'segmented';
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxListHeight: number;
  } | null>(null);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const desiredWidth = columns === 3 ? Math.min(260, window.innerWidth - 16) : Math.max(rect.width, 175);
    const clampedWidth = Math.min(desiredWidth, window.innerWidth - 16);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;
    const available = openUp ? spaceAbove : spaceBelow;
    const rawLeft = align === 'right' ? rect.right - clampedWidth : rect.left;
    const left = Math.max(8, Math.min(rawLeft, window.innerWidth - clampedWidth - 8));

    setCoords({
      top: openUp ? undefined : rect.bottom + 8,
      bottom: openUp ? window.innerHeight - rect.top + 8 : undefined,
      left,
      width: clampedWidth,
      maxListHeight: Math.max(140, Math.min(420, available - (headerLabel ? 44 : 12))),
    });
  }, [align, columns, headerLabel]);

  useEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updateCoords();
    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) return;
      updateCoords();
    };
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, { capture: true });
    };
  }, [open, updateCoords]);

  useLockBackgroundScroll(open, containerRef, menuRef);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const selected = options.find((o) => o.value === value) || options[0];

  return (
    <div ref={containerRef} className={`relative ${minWidthClass} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold text-[#021024] dark:text-white transition-all cursor-pointer ${
          variant === 'segmented'
            ? open
              ? 'bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] ring-1 ring-[#2563EB]/40'
              : 'bg-transparent hover:bg-[#EAF4FC] dark:hover:bg-slate-850'
            : open
            ? 'bg-white dark:bg-slate-900 border border-[#2563EB]/80 ring-4 ring-[#2563EB]/15 shadow-lg'
            : 'bg-white dark:bg-slate-900 border border-[#7DA0CA]/50 dark:border-slate-800 hover:border-[#2563EB]/60 dark:hover:border-slate-700 hover:bg-[#F0F8FF] dark:hover:bg-slate-850'
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {icon && (
            <span className="w-6 h-6 rounded-lg bg-[#2563EB]/15 border border-[#2563EB]/25 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
              {icon}
            </span>
          )}
          <span className="truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#1E4D7B] dark:text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#2563EB] dark:text-[#60A5FA]' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' &&
        open &&
        coords &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className={`rounded-2xl bg-white/98 dark:bg-[#061229]/95 backdrop-blur-xl border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/20 shadow-2xl overflow-hidden ${
              columns === 3 ? 'p-2.5' : 'p-1.5'
            }`}
          >
            {headerLabel && (
              <div className="px-2.5 pt-1 pb-2 mb-1.5 border-b border-[#C1E8FF]/50 dark:border-white/10 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA]">
                  {headerLabel}
                </span>
                <span className="text-[10px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  {selected?.shortLabel || selected?.label}
                </span>
              </div>
            )}

            <div
              style={columns === 3 ? undefined : { maxHeight: `${coords.maxListHeight}px` }}
              className={
                columns === 3
                  ? 'grid grid-cols-3 gap-1.5'
                  : 'space-y-0.5 overflow-y-auto custom-scrollbar'
              }
            >
              {options.map((opt) => {
                const isSelected = opt.value === value;
                if (columns === 3) {
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`px-2 py-2 rounded-xl text-xs font-semibold transition-all text-center cursor-pointer ${
                        isSelected
                          ? 'bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] border border-[#2563EB]/50 font-bold shadow-sm'
                          : 'text-[#052659] dark:text-slate-200 hover:bg-[#DBEAFE] hover:border-[#93C5FD] hover:text-[#1D4ED8] dark:hover:bg-white/10 dark:hover:border-white/15 dark:hover:text-white border border-transparent'
                      }`}
                    >
                      {opt.shortLabel || opt.label}
                    </button>
                  );
                }

                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA] font-bold border border-[#2563EB]/30'
                        : 'text-[#052659] dark:text-slate-200 hover:bg-[#DBEAFE] hover:border-[#93C5FD] hover:text-[#1D4ED8] dark:hover:bg-white/10 dark:hover:border-white/15 dark:hover:text-white border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSelected ? 'bg-[#2563EB] dark:bg-[#60A5FA]' : 'bg-[#7DA0CA] dark:bg-slate-600'
                        }`}
                      />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function SalaryPage() {
  const { isAdmin: rawIsAdmin, isSuperAdmin, hasPermission } = useAuth();
  const isAdmin = rawIsAdmin || hasPermission('manage_salary');
  const { success, error: toastError } = useToast();
  const canEdit = isAdmin || isSuperAdmin;

  const now = new Date();
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [departments, setDepartments] = useState<string[]>([]);

  const [items, setItems] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<Record<string, SalaryDraft>>({});
  const [loading, setLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [uploadingSheet, setUploadingSheet] = useState(false);
  const [excelErrorModal, setExcelErrorModal] = useState<{ fileName?: string; message: string } | null>(null);
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [committingImport, setCommittingImport] = useState(false);
  const [isRemoveSheetModalOpen, setIsRemoveSheetModalOpen] = useState(false);
  const [removingSheet, setRemovingSheet] = useState(false);
  const [importBatches, setImportBatches] = useState<any[]>([]);
  const autoSelectedUserPeriodRef = useRef(false);
  const [detailItem, setDetailItem] = useState<any | null>(null);
  const [modalDraft, setModalDraft] = useState<SalaryDraft | null>(null);
  const sheetInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (detailItem?.user?.id && drafts[detailItem.user.id]) {
      setModalDraft({ ...drafts[detailItem.user.id] });
    } else {
      setModalDraft(null);
    }
  }, [detailItem]);

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return [current - 1, current, current + 1];
  }, []);

  const fetchSalaries = useCallback(async () => {
    try {
      setLoading(true);
      const [res, batchRes] = await Promise.all([
        api.salaries.list({
          month,
          year,
          search: search.trim() || undefined,
          department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
        }),
        isAdmin
          ? api.attendanceImport.batches().catch(() => ({ batches: [] }))
          : Promise.resolve({ batches: [] }),
      ]);
      setImportBatches(batchRes?.batches || []);
      const fetchedItems = res.items || [];
      setItems(fetchedItems);
      setHistory(res.history || []);
      if (departmentFilter === 'ALL' && !search.trim() && Array.isArray(res.departments)) {
        setDepartments(res.departments);
      }

      const nextDrafts: Record<string, SalaryDraft> = {};
      for (const it of fetchedItems) {
        const s = it.salary || {};
        const dHours = Number(s.dailyHours) > 0 ? Number(s.dailyHours) : 8;

        nextDrafts[it.user.id] = {
          basicSalary: Number(s.basicSalary) > 0 ? Number(s.basicSalary) : '',
          dailyHours: dHours,
          monthlyHours:
            s.monthlyHours !== undefined && s.monthlyHours !== null
              ? Number(s.monthlyHours)
              : null,
          workedHours:
            s.workedHours !== undefined && s.workedHours !== null ? Number(s.workedHours) : '',
          overtimeHours: Number(s.overtimeHours) > 0 ? Number(s.overtimeHours) : '',
          fullLeaveDays: Number(s.fullLeaveDays) > 0 ? Number(s.fullLeaveDays) : '',
          halfDays: Number(s.halfDays) > 0 ? Number(s.halfDays) : '',
          lessHours: Number(s.lessHours) > 0 ? Number(s.lessHours) : '',
          otherDeduction: Number(s.otherDeduction) > 0 ? Number(s.otherDeduction) : '',
          bonus: Number(s.bonus) > 0 ? Number(s.bonus) : '',
          status: s.status === 'PAID' ? 'PAID' : 'PENDING',
          remarks: s.remarks || '',
          isDirty: false,
          isSaved: Boolean(s.isSaved),
        };
      }
      setDrafts(nextDrafts);
    } catch (err: any) {
      toastError(err.message || 'Failed to load salary records');
    } finally {
      setLoading(false);
    }
  }, [month, year, search, departmentFilter, isAdmin, toastError]);

  useEffect(() => {
    if (!search.trim()) {
      fetchSalaries();
      return;
    }
    const timer = setTimeout(() => {
      fetchSalaries();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchSalaries, search]);

  const updateDraftField = <K extends keyof SalaryDraft>(
    userId: string,
    field: K,
    value: SalaryDraft[K]
  ) => {
    setDrafts((prev) => {
      const current = prev[userId];
      if (!current) return prev;
      return {
        ...prev,
        [userId]: {
          ...current,
          [field]: value,
          isDirty: true,
        },
      };
    });
  };

  const handleSaveRow = async (userId: string, userName: string, overrideDraft?: SalaryDraft) => {
    const draft = overrideDraft || drafts[userId];
    if (!draft) return;

    const targetItem = items.find((it) => it.user.id === userId);
    if (targetItem?.salary?.isSaved && targetItem?.salary?.status === 'PAID') {
      toastError('Salary has already been marked as PAID and cannot be changed.');
      return;
    }
    if (draft.status === 'PAID' && !targetItem?.salary?.sheetUploaded) {
      toastError('Please upload the punching sheet before marking salary as PAID.');
      return;
    }

    try {
      setSavingUserId(userId);
      const calc = computeSalary(draft, month, year);
      const res = await api.salaries.upsert(userId, {
        month,
        year,
        basicSalary: Number(draft.basicSalary) || 0,
        dailyHours: Math.max(0.5, Number(draft.dailyHours) || 8),
        workedHours:
          draft.workedHours !== '' && draft.workedHours !== undefined && draft.workedHours !== null
            ? Math.max(0, Number(draft.workedHours) || 0)
            : null,
        overtimeHours: Math.max(0, Number(draft.overtimeHours) || 0),
        fullLeaveDays: 0,
        halfDays: 0,
        lessHours: calc.shortHours,
        otherDeduction: Math.max(0, Number(draft.otherDeduction) || 0),
        bonus: Math.max(0, Number(draft.bonus) || 0),
        status: draft.status,
        remarks: draft.remarks || null,
      });

      setDrafts((prev) => ({
        ...prev,
        [userId]: {
          ...draft,
          isDirty: false,
          isSaved: true,
        },
      }));
      setItems((prev) =>
        prev.map((it) => (it.user.id === userId ? { ...it, salary: res.salary } : it))
      );
      success(`Salary saved for ${userName} (${MONTHS[month - 1]} ${year})`);
    } catch (err: any) {
      toastError(err.message || 'Failed to save salary');
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDownloadSampleSheet = () => {
    const header = 'UserCode,Name,Email,TotalWorkedHours,OvertimeHours,Bonus,OtherDeduction,Remarks';
    const dataRows = items.map((it) => {
      const u = it.user;
      const d = drafts[u.id];
      const calc = d ? computeSalary(d, month, year) : null;
      return [
        u.userCode || '',
        `"${(u.fullName || '').replace(/"/g, '""')}"`,
        u.email || '',
        d?.workedHours !== '' && d?.workedHours !== undefined ? Number(d.workedHours) : calc?.monthlyHours || 240,
        Number(d?.overtimeHours) || 0,
        Number(d?.bonus) || 0,
        Number(d?.otherDeduction) || 0,
        `"${(d?.remarks || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [header, ...dataRows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `punching-sheet-${MONTHS[month - 1].toLowerCase()}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadPunchingSheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isExcel = lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx');

    try {
      setUploadingSheet(true);

      if (isExcel) {
        const preview = await api.attendanceImport.preview(file, month, year);
        setPreviewFile(file);
        setPreviewData(preview);
        return;
      }

      const text = await file.text();
      const parsedRows = parsePunchingSheetCsv(text);
      if (parsedRows.length === 0) {
        setExcelErrorModal({
          fileName: file.name,
          message: 'Could not read punching rows. Please upload a biometric .xls/.xlsx sheet or CSV.',
        });
        return;
      }

      const res = await api.salaries.importSheet({
        month,
        year,
        rows: parsedRows,
      });

      await fetchSalaries();
      if (res.unmatchedIdentifiers?.length > 0) {
        success(
          `Updated ${res.matchedCount} employee(s). Unmatched: ${res.unmatchedIdentifiers.slice(0, 3).join(', ')}`
        );
      } else {
        success(`Punching sheet imported! Updated ${res.matchedCount} employee(s) for ${MONTHS[month - 1]} ${year}.`);
      }
    } catch (err: any) {
      setExcelErrorModal({
        fileName: file.name,
        message: err.message || 'Failed to import punching sheet',
      });
    } finally {
      setUploadingSheet(false);
      if (sheetInputRef.current) {
        sheetInputRef.current.value = '';
      }
    }
  };

  const handleChangePreviewPeriod = async (nextMonth: number, nextYear: number) => {
    if (!previewFile) return;
    try {
      setUploadingSheet(true);
      const preview = await api.attendanceImport.preview(previewFile, nextMonth, nextYear);
      setPreviewData(preview);
    } catch (err: any) {
      toastError(err.message || 'Failed to switch month preview');
    } finally {
      setUploadingSheet(false);
    }
  };

  const handleConfirmAttendanceImport = async (options: {
    allowOverwrite: boolean;
    skipUnmatched: boolean;
    manualMappings: Record<string, string>;
  }) => {
    if (!previewFile || !previewData) return;
    try {
      setCommittingImport(true);
      const targetMonth = previewData.month || month;
      const targetYear = previewData.year || year;
      const res = await api.attendanceImport.commit({
        file: previewFile,
        month: targetMonth,
        year: targetYear,
        allowOverwrite: options.allowOverwrite,
        skipUnmatched: options.skipUnmatched,
        manualMappings: options.manualMappings,
      });

      setPreviewData(null);
      setPreviewFile(null);
      if (targetMonth !== month) setMonth(targetMonth);
      if (targetYear !== year) setYear(targetYear);
      await fetchSalaries();
      success(
        `Imported ${res.committedRecordsCount} attendance record(s) for ${MONTHS[targetMonth - 1]} ${targetYear} (${res.matchedCount} employee(s)). Total OS Hrs: ${res.totalOvertimeFormatted}.`
      );
    } catch (err: any) {
      toastError(err.message || 'Failed to commit attendance import');
    } finally {
      setCommittingImport(false);
    }
  };

  const activeMonthBatches = useMemo(
    () => importBatches.filter((b) => Number(b.month) === month && Number(b.year) === year),
    [importBatches, month, year]
  );

  const hasUploadedSheetForPeriod = useMemo(
    () => activeMonthBatches.length > 0 || items.some((item) => Boolean(item?.salary?.sheetUploaded)),
    [activeMonthBatches, items]
  );

  const handleRemovePunchingSheet = async () => {
    try {
      setRemovingSheet(true);
      const res = await api.attendanceImport.removePeriod(month, year);
      setIsRemoveSheetModalOpen(false);
      await fetchSalaries();
      success(
        `Removed punching sheet for ${MONTHS[month - 1]} ${year} (${res.deletedRecordsCount} attendance record(s) deleted, ${res.resetSalaryCount} unpaid salary record(s) reset).`
      );
    } catch (err: any) {
      toastError(err.message || 'Failed to remove punching sheet');
    } finally {
      setRemovingSheet(false);
    }
  };

  // Summary metrics for Admin
  const adminTotals = useMemo(() => {
    let totalBasic = 0;
    let totalOvertime = 0;
    let totalDeductions = 0;
    let totalNet = 0;

    for (const it of items) {
      const d = drafts[it.user.id];
      if (!d) continue;
      const calc = computeSalary(d, month, year);
      totalBasic += Number(d.basicSalary) || 0;
      totalOvertime += calc.overtimePay;
      totalDeductions += calc.totalDeduction;
      totalNet += calc.netSalary;
    }

    return {
      totalBasic: round2(totalBasic),
      totalOvertime: round2(totalOvertime),
      totalDeductions: round2(totalDeductions),
      totalNet: round2(totalNet),
    };
  }, [items, drafts]);

  // Regular User Read-Only View
  if (!canEdit) {
    const myItem = items[0];
    const s = myItem?.salary;
    const calc = s
      ? computeSalary(
          {
            basicSalary: s.basicSalary,
            dailyHours: s.dailyHours || 8,
            workedHours: s.workedHours ?? '',
            overtimeHours: s.overtimeHours,
            fullLeaveDays: s.fullLeaveDays,
            halfDays: s.halfDays,
            lessHours: s.lessHours,
            otherDeduction: s.otherDeduction,
            bonus: s.bonus,
            status: s.status,
            remarks: s.remarks || '',
          },
          month,
          year
        )
      : null;

    return (
      <div className="w-full space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-600/10 border border-brand-500/20 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-brand-500" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                My Salary &amp; Payslip
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Read-only view managed by your administrator.</span>
              </p>
            </div>
          </div>

          <div className="flex sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm">
            <CustomSelect
              value={month}
              onChange={(val) => setMonth(Number(val))}
              options={MONTHS.map((m, idx) => ({
                label: m,
                shortLabel: m.slice(0, 3),
                value: idx + 1,
              }))}
              icon={<Calendar className="w-3.5 h-3.5" />}
              headerLabel="Select Month"
              columns={3}
              variant="segmented"
              minWidthClass="flex-1 sm:flex-none sm:min-w-[145px]"
            />
            <div className="w-px h-5 bg-slate-800 shrink-0" />
            <CustomSelect
              value={year}
              onChange={(val) => setYear(Number(val))}
              options={yearOptions.map((y) => ({ label: String(y), value: y }))}
              headerLabel="Select Year"
              variant="segmented"
              minWidthClass="flex-1 sm:flex-none sm:min-w-[92px]"
              align="right"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : !s || !calc ? (
          <Card className="py-12 text-center">
            <Wallet className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-bold text-white">No salary record available yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Your administrator has not published salary details for {MONTHS[month - 1]} {year}.
            </p>
          </Card>
        ) : (
          <>
            {/* User KPI Cards (values hidden as — until status is PAID) */}
            {(() => {
              const isPaid = s.status === 'PAID';
              return (
                <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <Card className="p-4 sm:p-5">
                <p className="text-xs font-bold text-slate-400">Basic Salary</p>
                <p className="text-xl sm:text-2xl font-black text-white mt-1.5 tabular-nums">
                  {isPaid ? formatCurrency(s.basicSalary) : '—'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {isPaid
                    ? `${calc.dailyHours} hrs/day • ${calc.monthlyHours} hrs/mo (${formatCurrency(calc.perHourRate)}/hr)`
                    : 'Pending admin payment'}
                </p>
              </Card>

              <Card className="p-4 sm:p-5">
                <p className="text-xs font-bold text-emerald-500">Overtime Pay</p>
                <p className="text-xl sm:text-2xl font-black text-emerald-500 mt-1.5 tabular-nums">
                  {isPaid ? `+${formatCurrency(calc.overtimePay)}` : '—'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {isPaid ? `${s.overtimeHours} overtime hrs` : '—'}
                </p>
              </Card>

              <Card className="p-4 sm:p-5">
                <p className="text-xs font-bold text-rose-500">Total Cutoff</p>
                <p className="text-xl sm:text-2xl font-black text-rose-500 mt-1.5 tabular-nums">
                  {isPaid ? `-${formatCurrency(calc.totalDeduction)}` : '—'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {isPaid ? 'Short hours & other deductions' : '—'}
                </p>
              </Card>

              <Card className="p-4 sm:p-5 border-brand-500/30">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-xs font-bold text-brand-400 whitespace-nowrap">Net Payable</p>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${
                      isPaid
                        ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <p className="text-xl sm:text-2xl font-black text-white mt-1.5 tabular-nums">
                  {isPaid ? formatCurrency(calc.netSalary) : '—'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {MONTHS[month - 1]} {year}
                </p>
              </Card>
            </div>

            {/* Detailed Read-Only Breakdown */}
            <Card className="p-5 sm:p-6 space-y-4">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Salary &amp; Worked Hours Breakdown — {MONTHS[month - 1]} {year}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Total Worked Hours</span>
                  <span className="font-bold text-white tabular-nums">
                    {isPaid
                      ? calc.hasWorkedHours
                        ? `${calc.workedHours}h / ${calc.monthlyHours}h`
                        : `— / ${calc.monthlyHours}h`
                      : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">
                    {isPaid ? `Short Hours (${calc.shortHours}h)` : 'Short Hours'}
                  </span>
                  <span className="font-bold text-rose-500">
                    {isPaid ? `-${formatCurrency(calc.lessHoursDeduction)}` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Other Deduction</span>
                  <span className="font-bold text-rose-500">
                    {isPaid ? `-${formatCurrency(s.otherDeduction)}` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Bonus / Allowance</span>
                  <span className="font-bold text-emerald-500">
                    {isPaid ? `+${formatCurrency(s.bonus)}` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Per Hour Rate</span>
                  <span className="font-bold text-white">
                    {isPaid ? `${formatCurrency(calc.perHourRate)} / hr` : '—'}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Overtime Hours (OS Hrs)</span>
                  <span className="font-bold text-emerald-500 tabular-nums">
                    {isPaid ? `${s.overtimeHours || 0}h (+${formatCurrency(calc.overtimePay)})` : '—'}
                  </span>
                </div>
              </div>
              {isPaid && s.remarks && (
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 text-xs">
                  <span className="text-slate-400 font-semibold block mb-1">Admin Remarks:</span>
                  <p className="text-white">{s.remarks}</p>
                </div>
              )}
            </Card>
                </>
              );
            })()}

            {/* Salary History */}
            {history.length > 0 && (
              <Card className="p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2">
                  <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-brand-500 shrink-0" />
                    <span>Monthly Salary History</span>
                  </h2>
                  <span className="text-[11px] text-slate-400"></span>
                </div>

                {/* Mobile Card View */}
                <div className="md:hidden space-y-3">
                  {history.map((h: any) => (
                    <div
                      key={h.id}
                      onClick={() => {
                        setMonth(Number(h.month));
                        setYear(Number(h.year));
                      }}
                      className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800/80 hover:border-brand-500/40 cursor-pointer transition space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-white">
                          {MONTHS[(h.month || 1) - 1]} {h.year}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                            h.status === 'PAID'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-amber-500/15 text-amber-500'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-800/60 text-xs">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Basic
                          </p>
                          <p className="font-semibold text-slate-200 mt-0.5">
                            {h.status === 'PAID' ? formatCurrency(h.basicSalary) : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Overtime
                          </p>
                          <p className="font-semibold text-emerald-500 mt-0.5">
                            {h.status === 'PAID' ? `+${formatCurrency(h.overtimePay)}` : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Cutoff
                          </p>
                          <p className="font-semibold text-rose-500 mt-0.5">
                            {h.status === 'PAID' ? `-${formatCurrency(h.totalDeduction)}` : '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Net Salary
                          </p>
                          <p className="font-extrabold text-white mt-0.5">
                            {h.status === 'PAID' ? formatCurrency(h.netSalary) : '—'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[650px]">
                    <thead className="border-b border-slate-800 text-slate-400 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Month</th>
                        <th className="py-2.5 px-3">Basic</th>
                        <th className="py-2.5 px-3">Overtime</th>
                        <th className="py-2.5 px-3">Cutoff</th>
                        <th className="py-2.5 px-3">Net Salary</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {history.map((h: any) => (
                        <tr
                          key={h.id}
                          onClick={() => {
                            setMonth(Number(h.month));
                            setYear(Number(h.year));
                          }}
                          className="cursor-pointer hover:bg-slate-800/40 transition"
                        >
                          <td className="py-3 px-3 font-bold text-white">
                            {MONTHS[(h.month || 1) - 1]} {h.year}
                          </td>
                          <td className="py-3 px-3 text-slate-300">
                            {h.status === 'PAID' ? formatCurrency(h.basicSalary) : '—'}
                          </td>
                          <td className="py-3 px-3 text-emerald-500">
                            {h.status === 'PAID' ? `+${formatCurrency(h.overtimePay)}` : '—'}
                          </td>
                          <td className="py-3 px-3 text-rose-500">
                            {h.status === 'PAID' ? `-${formatCurrency(h.totalDeduction)}` : '—'}
                          </td>
                          <td className="py-3 px-3 font-extrabold text-white">
                            {h.status === 'PAID' ? formatCurrency(h.netSalary) : '—'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                h.status === 'PAID'
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-amber-500/15 text-amber-500'
                              }`}
                            >
                              {h.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    );
  }

  // Sub Admin (Company Admin) Editable Payroll Panel
  const isSelectedMonthOver = (() => {
    const now = new Date();
    return year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  })();
  const isMonthPaidLocked =
    isSelectedMonthOver &&
    items.length > 0 &&
    items.every((it) => Boolean(it.salary?.isSaved && it.salary?.status === 'PAID'));

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-brand-600/10 border border-brand-500/20 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-brand-500" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Salary &amp; Payroll Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Basic salary &amp; hours/day are synced from Team Member Edit. Upload punching sheet or adjust overtime &amp; cutoffs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
          <input
            ref={sheetInputRef}
            type="file"
            accept=".xls,.xlsx,.csv,.tsv,.txt"
            onChange={handleUploadPunchingSheet}
            className="hidden"
          />
          <Button
            variant="primary"
            size="sm"
            isLoading={uploadingSheet}
            disabled={isMonthPaidLocked}
            title={isMonthPaidLocked ? 'This month is over and all salaries are PAID' : undefined}
            onClick={() => sheetInputRef.current?.click()}
            icon={<Upload className="w-3.5 h-3.5" />}
            className="shrink-0 whitespace-nowrap"
          >
            Upload Punching Sheet
          </Button>
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm shrink-0">
            <CustomSelect
              value={month}
              onChange={(val) => setMonth(Number(val))}
              options={MONTHS.map((m, idx) => ({
                label: m,
                shortLabel: m.slice(0, 3),
                value: idx + 1,
              }))}
              icon={<Calendar className="w-3.5 h-3.5" />}
              headerLabel="Select Month"
              columns={3}
              variant="segmented"
              minWidthClass="min-w-[145px]"
            />
            <div className="w-px h-5 bg-slate-800 shrink-0" />
            <CustomSelect
              value={year}
              onChange={(val) => setYear(Number(val))}
              options={yearOptions.map((y) => ({ label: String(y), value: y }))}
              headerLabel="Select Year"
              variant="segmented"
              minWidthClass="min-w-[92px]"
              align="right"
            />
          </div>
        </div>
      </div>

      {/* Uploaded Sheets Bar (only shown for the currently selected month/year) */}
      {hasUploadedSheetForPeriod && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-900/70 border border-slate-800 text-xs">
          <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
            <span className="text-slate-400 font-semibold">Uploaded Sheet:</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold border bg-emerald-500/15 text-emerald-400 border-emerald-500/40">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>
                {MONTHS[month - 1]?.slice(0, 3)} {year}
              </span>
            </span>
          </div>

          {!isMonthPaidLocked && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsRemoveSheetModalOpen(true)}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              className="w-full sm:w-auto sm:ml-auto justify-center"
            >
              Remove Sheet
            </Button>
          )}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <Users className="w-4 h-4 text-blue-500" />
            <span>Joined Users</span>
          </div>
          <p className="text-2xl font-black text-white mt-2 tabular-nums">{items.length}</p>
          <p className="text-[11px] text-slate-400 mt-1">
            {MONTHS[month - 1]} {year}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
            <TrendingUp className="w-4 h-4 text-indigo-500" />
            <span>Total Basic</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-white mt-2 tabular-nums">
            {formatCurrency(adminTotals.totalBasic)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Base monthly payroll</p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
            <PlusCircle className="w-4 h-4" />
            <span>Total Overtime</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-500 mt-2 tabular-nums">
            +{formatCurrency(adminTotals.totalOvertime)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Cutoff: -{formatCurrency(adminTotals.totalDeductions)}
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-brand-400">
            <Wallet className="w-4 h-4" />
            <span>Net Payable</span>
          </div>
          <p className="text-xl sm:text-2xl font-black text-white mt-2 tabular-nums">
            {formatCurrency(adminTotals.totalNet)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">After overtime &amp; cutoffs</p>
        </Card>
      </div>

      {/* Search & Department Filter */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee by name, code, email, or department..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>

        <div className="sm:w-56">
          <CustomSelect
            value={departmentFilter}
            onChange={(val) => setDepartmentFilter(String(val))}
            options={[
              { label: 'All Departments', value: 'ALL' },
              ...departments.map((dept) => ({ label: dept, value: dept })),
            ]}
            headerLabel="Department"
            minWidthClass="w-full"
            align="right"
          />
        </div>
      </div>

      {/* Employee Salary Table (Responsive across Mobile, Tablet & Desktop) */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Card className="py-12 text-center">
            <Users className="w-10 h-10 text-slate-500 mx-auto mb-2" />
            <p className="text-sm font-bold text-white">No joined users found</p>
            <p className="text-xs text-slate-400 mt-1">
              Send an invitation and once the user joins, they will appear here.
            </p>
          </Card>
        ) : (
          <Card className="p-0 overflow-hidden border border-slate-800">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-850/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-3.5 px-4 whitespace-nowrap">Employee</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Basic &amp; Hrs/Day</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Overtime</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Total Worked Hours</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Total Cutoff</th>
                      <th className="py-3.5 px-3 whitespace-nowrap">Net Salary</th>
                      <th className="py-3.5 px-4 text-center whitespace-nowrap">Status &amp; Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {items.map((it) => {
                      const u = it.user;
                      const d = drafts[u.id];
                      if (!d) return null;
                      const calc = computeSalary(d, month, year);
                      const tableInputCls =
                        'w-16 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-semibold text-white text-center focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none';

                      return (
                        <tr key={u.id} className="hover:bg-slate-850/40 transition-colors">
                          {/* Employee */}
                          <td className="py-3.5 px-4 align-middle">
                            <div className="flex items-center gap-3 min-w-[190px]">
                              {u.avatarUrl ? (
                                <img
                                  src={u.avatarUrl}
                                  alt={u.fullName}
                                  className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-700"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-brand-600/15 border border-brand-500/20 text-brand-500 flex items-center justify-center text-xs font-bold shrink-0">
                                  {getInitials(u.fullName)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-sm font-bold text-white truncate max-w-[140px]">
                                    {u.fullName}
                                  </span>
                                  {u.userCode && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-850 border border-slate-800 text-slate-300 shrink-0">
                                      {u.userCode}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 truncate max-w-[200px] mt-0.5">
                                  {u.department || 'No department'} • {u.jobTitle || 'Team Member'}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Basic & Hrs/Day */}
                          <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                            <div className="text-sm font-bold text-white tabular-nums">
                              {formatCurrency(d.basicSalary)}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {calc.dailyHours} hrs/day •{' '}
                              <span className="text-brand-400 font-semibold">
                                {formatCurrency(calc.perHourRate)}/hr
                              </span>
                            </div>
                            {Number(d.basicSalary) === 0 && (
                              <Link
                                href="/team"
                                className="inline-block text-[10px] font-semibold text-brand-400 hover:underline mt-0.5"
                              >
                                Set in Team Edit →
                              </Link>
                            )}
                          </td>

                          {/* Overtime */}
                          <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div>
                                <span className="block text-[10px] text-slate-400 mb-0.5">OT Hrs</span>
                                <span
                                  title="Detected from uploaded punching sheet"
                                  className="inline-block min-w-[3.5rem] px-2.5 py-1.5 rounded-lg bg-[#F0F8FF] dark:bg-slate-950/70 border border-[#7DA0CA]/60 dark:border-slate-800 text-xs font-semibold !text-[#021024] dark:!text-white text-center tabular-nums select-none"
                                >
                                  {d.overtimeHours !== '' && d.overtimeHours !== undefined ? d.overtimeHours : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[10px] text-slate-400 mb-0.5">OT Pay</span>
                                <span className="inline-block px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-500 tabular-nums">
                                  {calc.overtimePay > 0 ? `+${formatCurrency(calc.overtimePay)}` : '—'}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Total Worked Hours (from Punching Sheet) */}
                          <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span
                                title="Detected from uploaded punching sheet"
                                className="inline-block w-20 px-2.5 py-1.5 rounded-lg bg-[#F0F8FF] dark:bg-slate-950/70 border border-[#7DA0CA]/60 dark:border-slate-800 text-xs font-semibold !text-[#021024] dark:!text-white text-center tabular-nums select-none"
                              >
                                {d.workedHours !== '' && d.workedHours !== undefined ? d.workedHours : '—'}
                              </span>
                              <span className="text-[11px] text-slate-400 tabular-nums">
                                / {calc.monthlyHours}h
                              </span>
                            </div>
                            {!calc.hasWorkedHours ? (
                              <div className="text-[10px] text-slate-500 mt-1">Upload sheet</div>
                            ) : calc.shortHours > 0 ? (
                              <div className="text-[10px] font-semibold text-rose-400 mt-1 tabular-nums">
                                Short: {calc.shortHours} hrs
                              </div>
                            ) : calc.extraHours > 0 ? (
                              <div className="text-[10px] font-semibold text-emerald-400 mt-1 tabular-nums">
                                Extra: +{calc.extraHours} hrs
                              </div>
                            ) : (
                              <div className="text-[10px] text-slate-500 mt-1">Full hours</div>
                            )}
                          </td>

                          {/* Total Cutoff */}
                          <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs font-bold text-rose-500 tabular-nums">
                              <MinusCircle className="w-3.5 h-3.5 shrink-0" />
                              -{formatCurrency(calc.totalDeduction)}
                            </span>
                          </td>

                          {/* Net Salary */}
                          <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                            <span className="text-base font-black text-white tabular-nums">
                              {formatCurrency(calc.netSalary)}
                            </span>
                          </td>

                          {/* Status & Actions */}
                          <td className="py-3.5 px-4 align-middle whitespace-nowrap text-center">
                            {(() => {
                              const isLockedPaid = Boolean(it.salary?.isSaved && it.salary?.status === 'PAID');
                              return (
                                <div className="inline-flex items-center justify-center gap-1.5">
                                  <div
                                    className="w-28"
                                    title={
                                      isLockedPaid
                                        ? 'Salary is PAID and locked'
                                        : !it.salary?.sheetUploaded && d.status !== 'PAID'
                                        ? 'Upload punching sheet first to mark as PAID'
                                        : undefined
                                    }
                                  >
                                    <Select
                                      size="sm"
                                      disabled={isLockedPaid || (!it.salary?.sheetUploaded && d.status !== 'PAID')}
                                      value={d.status}
                                      onChange={(e) =>
                                        updateDraftField(u.id, 'status', e.target.value as 'PENDING' | 'PAID')
                                      }
                                      options={
                                        it.salary?.sheetUploaded || d.status === 'PAID'
                                          ? [
                                              { label: 'PENDING', value: 'PENDING' },
                                              { label: 'PAID', value: 'PAID' },
                                            ]
                                          : [{ label: 'PENDING', value: 'PENDING' }]
                                      }
                                    />
                                  </div>

                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 px-3 !text-xs"
                                    onClick={() => setDetailItem(it)}
                                    icon={<Eye className="w-3.5 h-3.5" />}
                                  >
                                    Details
                                  </Button>

                                  {isLockedPaid ? (
                                    <span
                                      title="Paid salary cannot be changed"
                                      className="inline-flex items-center gap-1 h-8 px-3 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 select-none"
                                    >
                                      <Lock className="w-3.5 h-3.5" />
                                      Locked
                                    </span>
                                  ) : (
                                    <Button
                                      variant={d.isDirty ? 'primary' : 'outline'}
                                      size="sm"
                                      className="h-8 px-3 !text-xs"
                                      isLoading={savingUserId === u.id}
                                      onClick={() => handleSaveRow(u.id, u.fullName)}
                                      icon={<Save className="w-3.5 h-3.5" />}
                                    >
                                      {d.isDirty ? 'Save' : d.isSaved ? 'Saved' : 'Save'}
                                    </Button>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
        )}
      </div>

      {/* Extra Details Modal (Bonus, Other Deduction, Remarks & Full Breakdown) */}
      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => {
          setDetailItem(null);
          setModalDraft(null);
        }}
        title={detailItem ? `Salary Breakdown — ${detailItem.user.fullName}` : 'Salary Breakdown'}
        description={`${MONTHS[month - 1]} ${year}`}
      >
        {detailItem && modalDraft && (() => {
          const u = detailItem.user;
          const d = modalDraft;
          const calc = computeSalary(d, month, year);
          const isLockedPaid = Boolean(detailItem.salary?.isSaved && detailItem.salary?.status === 'PAID');

          return (
            <div className="space-y-4">
              {isLockedPaid && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 flex items-center gap-2 font-semibold">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>This salary is marked as PAID and cannot be modified.</span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-400 font-semibold block mb-1">Bonus / Allowance</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLockedPaid}
                    placeholder="0"
                    value={d.bonus}
                    onChange={(e) => setModalDraft((prev) => (prev ? { ...prev, bonus: e.target.value } : prev))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-60 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div>
                  <label className="text-slate-400 font-semibold block mb-1">Other Deduction</label>
                  <input
                    type="number"
                    min={0}
                    disabled={isLockedPaid}
                    placeholder="0"
                    value={d.otherDeduction}
                    onChange={(e) => setModalDraft((prev) => (prev ? { ...prev, otherDeduction: e.target.value } : prev))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-60 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 font-semibold block mb-1">Remarks / Notes</label>
                <textarea
                  rows={2}
                  disabled={isLockedPaid}
                  value={d.remarks}
                  onChange={(e) => setModalDraft((prev) => (prev ? { ...prev, remarks: e.target.value } : prev))}
                  placeholder="Optional note for employee..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white disabled:opacity-60"
                />
              </div>

              <div className="rounded-xl bg-slate-850 border border-slate-800 p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Basic Salary ({calc.dailyHours}h/day • {calc.monthlyHours}h/mo @ {formatCurrency(calc.perHourRate)}/hr)</span>
                  <span className="font-bold text-white">{formatCurrency(d.basicSalary)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Overtime ({d.overtimeHours || 0} hrs)</span>
                  <span className="font-bold text-emerald-500">+{formatCurrency(calc.overtimePay)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Bonus</span>
                  <span className="font-bold text-emerald-500">+{formatCurrency(d.bonus)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Worked Hours</span>
                  <span className="font-bold text-white tabular-nums">
                    {calc.hasWorkedHours ? `${calc.workedHours}h / ${calc.monthlyHours}h` : `— / ${calc.monthlyHours}h`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Short Hours Deduction ({calc.shortHours}h)</span>
                  <span className="font-bold text-rose-500">-{formatCurrency(calc.lessHoursDeduction)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Other Deduction</span>
                  <span className="font-bold text-rose-500">-{formatCurrency(d.otherDeduction)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800 text-sm">
                  <span className="font-bold text-white">Net Payable Salary</span>
                  <span className="font-black text-brand-400">{formatCurrency(calc.netSalary)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setDetailItem(null);
                    setModalDraft(null);
                  }}
                >
                  Close
                </Button>
                {!isLockedPaid && (
                  <Button
                    variant="primary"
                    isLoading={savingUserId === u.id}
                    onClick={async () => {
                      await handleSaveRow(u.id, u.fullName, d);
                      setDetailItem(null);
                      setModalDraft(null);
                    }}
                    icon={<Save className="w-4 h-4" />}
                  >
                    Save Salary
                  </Button>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <AttendanceImportPreviewModal
        isOpen={!!previewData}
        onClose={() => {
          setPreviewData(null);
          setPreviewFile(null);
        }}
        preview={previewData}
        file={previewFile}
        committing={committingImport}
        onChangePeriod={handleChangePreviewPeriod}
        onConfirmImport={handleConfirmAttendanceImport}
      />

      <Modal
        isOpen={isRemoveSheetModalOpen}
        onClose={() => !removingSheet && setIsRemoveSheetModalOpen(false)}
        title="Remove Uploaded Punching Sheet"
        description={`Delete imported biometric attendance & sheet calculations for ${MONTHS[month - 1]} ${year}`}
      >
        <div className="space-y-4 pt-2">
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold text-rose-200">
                Are you sure you want to remove the punching sheet for {MONTHS[month - 1]} {year}?
              </p>
              <p className="leading-relaxed text-rose-300/80">
                This will delete all imported daily biometric attendance records for {MONTHS[month - 1]} {year} and reset worked hours &amp; overtime hours on unpaid (PENDING) salary records. Already PAID salary records will remain untouched.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRemoveSheetModalOpen(false)}
              disabled={removingSheet}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={removingSheet}
              onClick={handleRemovePunchingSheet}
              icon={<Trash2 className="w-4 h-4" />}
            >
              Yes, Remove Sheet
            </Button>
          </div>
        </div>
      </Modal>

      <ExcelUploadErrorModal
        isOpen={!!excelErrorModal}
        onClose={() => setExcelErrorModal(null)}
        title="Attendance Excel Upload Issue"
        fileName={excelErrorModal?.fileName}
        message={excelErrorModal?.message || ''}
      />
    </div>
  );
}

