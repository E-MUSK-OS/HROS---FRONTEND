'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { BackButton } from '@/components/ui/BackButton';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { formatDateTime } from '@/lib/utils';
import { Settings, Clock, ShieldAlert, Save, CheckCircle2, AlertTriangle } from 'lucide-react';

type RuleUnit = 'DAYS' | 'HOURS';

function toMinutes(valStr: string, unit: RuleUnit): number | null {
  const trimmed = valStr.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1) return NaN;
  return unit === 'DAYS' ? num * 1440 : num * 60;
}

function parseOptionalInt(valStr: string): number | null {
  const trimmed = valStr.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return num;
}

export default function TaskSettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAdmin, isSupervisor } = useAuth();
  const { toast: addToast } = useToast();

  const canAccess = Boolean(isAdmin || isSupervisor);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [lowToMediumValue, setLowToMediumValue] = useState('');
  const [mediumToHighValue, setMediumToHighValue] = useState('');
  const [highToUrgentValue, setHighToUrgentValue] = useState('');

  const [lowToMediumDaysValue, setLowToMediumDaysValue] = useState('');
  const [mediumToHighDaysValue, setMediumToHighDaysValue] = useState('');
  const [highToUrgentDaysValue, setHighToUrgentDaysValue] = useState('');

  const [limitLow, setLimitLow] = useState('');
  const [limitMedium, setLimitMedium] = useState('');
  const [limitHigh, setLimitHigh] = useState('');
  const [limitUrgent, setLimitUrgent] = useState('');

  const [updatedByName, setUpdatedByName] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return;
    if (!canAccess) {
      router.replace('/tasks');
      return;
    }

    let active = true;
    setLoading(true);
    api.taskBoard
      .getSettings()
      .then((res) => {
        if (!active || !res) return;
        setLowToMediumValue(res.lowToMediumValue != null ? String(res.lowToMediumValue) : '');
        setMediumToHighValue(res.mediumToHighValue != null ? String(res.mediumToHighValue) : '');
        setHighToUrgentValue(res.highToUrgentValue != null ? String(res.highToUrgentValue) : '');
        setLowToMediumDaysValue(res.lowToMediumDaysValue != null ? String(res.lowToMediumDaysValue) : '');
        setMediumToHighDaysValue(res.mediumToHighDaysValue != null ? String(res.mediumToHighDaysValue) : '');
        setHighToUrgentDaysValue(res.highToUrgentDaysValue != null ? String(res.highToUrgentDaysValue) : '');
        setLimitLow(res.limitLow != null ? String(res.limitLow) : '');
        setLimitMedium(res.limitMedium != null ? String(res.limitMedium) : '');
        setLimitHigh(res.limitHigh != null ? String(res.limitHigh) : '');
        setLimitUrgent(res.limitUrgent != null ? String(res.limitUrgent) : '');
        setUpdatedByName(res.updatedByName || null);
        setUpdatedAt(res.updatedAt || null);
      })
      .catch((err: any) => {
        if (!active) return;
        setErrorMsg(err?.message || 'Failed to load task settings');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authLoading, user, canAccess, router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const l2mHrs = parseOptionalInt(lowToMediumValue);
    const m2hHrs = parseOptionalInt(mediumToHighValue);
    const h2uHrs = parseOptionalInt(highToUrgentValue);
    const l2mDays = parseOptionalInt(lowToMediumDaysValue);
    const m2hDays = parseOptionalInt(mediumToHighDaysValue);
    const h2uDays = parseOptionalInt(highToUrgentDaysValue);

    for (const [label, val] of [
      ['Hours Low → Medium', l2mHrs],
      ['Hours Medium → High', m2hHrs],
      ['Hours High → Urgent', h2uHrs],
      ['Days Low → Medium', l2mDays],
      ['Days Medium → High', m2hDays],
      ['Days High → Urgent', h2uDays],
    ] as const) {
      if (val !== null && (!Number.isInteger(val) || val < 1)) {
        setErrorMsg(`${label} must be a whole number of at least 1 (or blank for off).`);
        return;
      }
    }

    if (l2mHrs !== null && m2hHrs !== null && m2hHrs >= l2mHrs) {
      setErrorMsg('Hours rule: Medium → High must be closer to the due date than Low → Medium.');
      return;
    }
    if (m2hHrs !== null && h2uHrs !== null && h2uHrs >= m2hHrs) {
      setErrorMsg('Hours rule: High → Urgent must be closer to the due date than Medium → High.');
      return;
    }
    if (l2mHrs !== null && h2uHrs !== null && h2uHrs >= l2mHrs) {
      setErrorMsg('Hours rule: High → Urgent must be closer to the due date than Low → Medium.');
      return;
    }

    if (l2mDays !== null && m2hDays !== null && m2hDays >= l2mDays) {
      setErrorMsg('Days rule: Medium → High must be closer to the due date than Low → Medium.');
      return;
    }
    if (m2hDays !== null && h2uDays !== null && h2uDays >= m2hDays) {
      setErrorMsg('Days rule: High → Urgent must be closer to the due date than Medium → High.');
      return;
    }
    if (l2mDays !== null && h2uDays !== null && h2uDays >= l2mDays) {
      setErrorMsg('Days rule: High → Urgent must be closer to the due date than Low → Medium.');
      return;
    }

    const limLow = parseOptionalInt(limitLow);
    const limMed = parseOptionalInt(limitMedium);
    const limHigh = parseOptionalInt(limitHigh);
    const limUrg = parseOptionalInt(limitUrgent);

    for (const [label, val] of [
      ['Low limit', limLow],
      ['Medium limit', limMed],
      ['High limit', limHigh],
      ['Urgent limit', limUrg],
    ] as const) {
      if (val !== null && (!Number.isInteger(val) || val < 1)) {
        setErrorMsg(`${label} must be a whole number of at least 1 (or blank for no limit).`);
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await api.taskBoard.updateSettings({
        lowToMediumValue: l2mHrs,
        lowToMediumUnit: 'HOURS',
        mediumToHighValue: m2hHrs,
        mediumToHighUnit: 'HOURS',
        highToUrgentValue: h2uHrs,
        highToUrgentUnit: 'HOURS',
        lowToMediumDaysValue: l2mDays,
        mediumToHighDaysValue: m2hDays,
        highToUrgentDaysValue: h2uDays,
        limitLow: limLow,
        limitMedium: limMed,
        limitHigh: limHigh,
        limitUrgent: limUrg,
      });
      setUpdatedByName(saved?.updatedByName || user?.fullName || null);
      setUpdatedAt(saved?.updatedAt || new Date().toISOString());
      setSuccessMsg('Task settings saved successfully.');
      addToast('Task settings saved successfully.', 'success');
    } catch (err: any) {
      const msg = err?.message || 'Failed to save task settings';
      setErrorMsg(msg);
      addToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user || !canAccess) {
    return null;
  }

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <BackButton onClick={() => router.push('/tasks')} />
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-2">
              <Settings className="w-6 h-6 text-brand-500" />
              Task Settings
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
              Configure workspace-wide automatic priority escalation and per-person task limits
            </p>
            {updatedByName && updatedAt && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Last changed by <span className="font-semibold text-[var(--text-primary)]">{updatedByName}</span> on{' '}
                {formatDateTime(updatedAt)}
              </p>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-56 rounded-2xl bg-slate-900/10 dark:bg-slate-800/40 animate-pulse" />
          <div className="h-56 rounded-2xl bg-slate-900/10 dark:bg-slate-800/40 animate-pulse" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Section 1: Automatic priority change */}
          <Card className="p-4 sm:p-6 space-y-4 rounded-2xl border border-[var(--border)]">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-500" />
                Automatic priority change
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Automatically escalate unstarted tasks as their due date approaches. Leave a rule blank to turn it off. Each higher step must be closer to the due date than the step before it.
              </p>
            </div>

            <div className="space-y-4">
              {/* Hours Rules */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Hours before due (for Hours tasks)
                </p>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {[
                    { step: 'Step 1', label: 'Low → Medium', val: lowToMediumValue, setVal: setLowToMediumValue },
                    { step: 'Step 2', label: 'Medium → High', val: mediumToHighValue, setVal: setMediumToHighValue },
                    { step: 'Step 3', label: 'High → Urgent', val: highToUrgentValue, setVal: setHighToUrgentValue },
                  ].map((rule) => (
                    <div
                      key={`hr-${rule.label}`}
                      className="p-3.5 sm:p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--text-primary)]">{rule.label}</span>
                        <span className="text-[11px] font-semibold text-[var(--text-muted)]">{rule.step}</span>
                      </div>
                      <div className="flex items-center h-[42px] rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-colors overflow-hidden">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Hours"
                          value={rule.val}
                          onKeyDown={(e) => {
                            if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                          }}
                          onChange={(e) => rule.setVal(e.target.value.replace(/\D/g, ''))}
                          className="flex-1 min-w-0 h-full px-3 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--placeholder)]"
                        />
                        <span className="px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] border-l border-[var(--border)] shrink-0">
                          Hours before
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Days Rules */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Days before due (for Days tasks)
                </p>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {[
                    { step: 'Step 1', label: 'Low → Medium', val: lowToMediumDaysValue, setVal: setLowToMediumDaysValue },
                    { step: 'Step 2', label: 'Medium → High', val: mediumToHighDaysValue, setVal: setMediumToHighDaysValue },
                    { step: 'Step 3', label: 'High → Urgent', val: highToUrgentDaysValue, setVal: setHighToUrgentDaysValue },
                  ].map((rule) => (
                    <div
                      key={`day-${rule.label}`}
                      className="p-3.5 sm:p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--text-primary)]">{rule.label}</span>
                        <span className="text-[11px] font-semibold text-[var(--text-muted)]">{rule.step}</span>
                      </div>
                      <div className="flex items-center h-[42px] rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-500/20 transition-colors overflow-hidden">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Days"
                          value={rule.val}
                          onKeyDown={(e) => {
                            if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                          }}
                          onChange={(e) => rule.setVal(e.target.value.replace(/\D/g, ''))}
                          className="flex-1 min-w-0 h-full px-3 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--placeholder)]"
                        />
                        <span className="px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold text-[var(--text-muted)] border-l border-[var(--border)] shrink-0">
                          Days before
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Section 2: Task limits per person */}
          <Card className="p-4 sm:p-6 space-y-4 rounded-2xl border border-[var(--border)]">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                Task limits per person
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Maximum unfinished tasks (To Do, In Progress, In Review) allowed per person for each priority in this workspace. Leave blank for no limit.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Input
                label="Low Limit"
                type="text"
                inputMode="numeric"
                placeholder="No limit"
                value={limitLow}
                onKeyDown={(e) => {
                  if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                }}
                onChange={(e) => setLimitLow(e.target.value.replace(/\D/g, ''))}
              />
              <Input
                label="Medium Limit"
                type="text"
                inputMode="numeric"
                placeholder="No limit"
                value={limitMedium}
                onKeyDown={(e) => {
                  if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                }}
                onChange={(e) => setLimitMedium(e.target.value.replace(/\D/g, ''))}
              />
              <Input
                label="High Limit"
                type="text"
                inputMode="numeric"
                placeholder="No limit"
                value={limitHigh}
                onKeyDown={(e) => {
                  if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                }}
                onChange={(e) => setLimitHigh(e.target.value.replace(/\D/g, ''))}
              />
              <Input
                label="Urgent Limit"
                type="text"
                inputMode="numeric"
                placeholder="No limit"
                value={limitUrgent}
                onKeyDown={(e) => {
                  if (['.', ',', '-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
                }}
                onChange={(e) => setLimitUrgent(e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              isLoading={saving}
              icon={<Save className="w-4 h-4" />}
              className="w-full sm:w-auto"
            >
              Save Settings
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
