'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  Search,
  ChevronDown,
  AlertTriangle,
  ClipboardList,
} from 'lucide-react';

function normalizeTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function getRoleLabel(member: { role: string; isSupervisor?: boolean }): string {
  if (member.role === 'ADMIN') return 'Admin';
  if (member.isSupervisor) return 'Supervisor';
  return 'User';
}

export default function NewTaskBoardPage() {
  const router = useRouter();
  const { isSuperAdmin } = useAuth();
  const { toast: addToast } = useToast();

  const [existingTitles, setExistingTitles] = useState<Array<{ id: string; title: string; normalizedTitle: string }>>([]);
  const [assignees, setAssignees] = useState<Array<any>>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const [titleInput, setTitleInput] = useState('');
  const [titleDropdownOpen, setTitleDropdownOpen] = useState(false);
  const titleContainerRef = useRef<HTMLDivElement>(null);

  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');

  const [assigneeId, setAssigneeId] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [assigneeDropdownOpen, setAssigneeDropdownOpen] = useState(false);
  const assigneeContainerRef = useRef<HTMLDivElement>(null);

  const [items, setItems] = useState<string[]>([]);
  const [newItemText, setNewItemText] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isSuperAdmin) return;
    (async () => {
      setLoadingMeta(true);
      try {
        const [titlesRes, assigneesRes] = await Promise.all([
          api.taskBoard.titles(),
          api.taskBoard.assignees(),
        ]);
        setExistingTitles(Array.isArray(titlesRes) ? titlesRes : []);
        setAssignees(Array.isArray(assigneesRes) ? assigneesRes : []);
      } catch (err: any) {
        addToast(err?.message || 'Failed to load form options', 'error');
      } finally {
        setLoadingMeta(false);
      }
    })();
  }, [isSuperAdmin, addToast]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (titleContainerRef.current && !titleContainerRef.current.contains(e.target as Node)) {
        setTitleDropdownOpen(false);
      }
      if (assigneeContainerRef.current && !assigneeContainerRef.current.contains(e.target as Node)) {
        setAssigneeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const filteredTitles = useMemo(() => {
    const norm = normalizeTitle(titleInput);
    if (!norm) return existingTitles;
    return existingTitles.filter((t) => t.normalizedTitle.includes(norm));
  }, [existingTitles, titleInput]);

  const exactTitleMatch = useMemo(() => {
    const norm = normalizeTitle(titleInput);
    if (!norm) return null;
    return existingTitles.find((t) => t.normalizedTitle === norm) || null;
  }, [existingTitles, titleInput]);

  const filteredAssignees = useMemo(() => {
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return assignees;
    return assignees.filter(
      (u) =>
        (u.name || u.fullName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        getRoleLabel(u).toLowerCase().includes(q)
    );
  }, [assignees, assigneeSearch]);

  const selectedAssignee = useMemo(
    () => assignees.find((a) => a.id === assigneeId) || null,
    [assignees, assigneeId]
  );

  const handleAddItem = () => {
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    setItems((prev) => [...prev, trimmed]);
    setNewItemText('');
  };

  const handleSaveEditItem = (idx: number) => {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    setItems((prev) => prev.map((it, i) => (i === idx ? trimmed : it)));
    setEditingIndex(null);
    setEditingText('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const finalTitle = exactTitleMatch ? exactTitleMatch.title : titleInput.trim().replace(/\s+/g, ' ');
    if (!finalTitle) {
      setError('Please enter or select a task title.');
      return;
    }
    if (!dueDate || !dueTime) {
      setError('Please select both due date and due time.');
      return;
    }
    const localDue = new Date(`${dueDate}T${dueTime}`);
    if (isNaN(localDue.getTime()) || localDue.getTime() <= Date.now()) {
      setError('Due date and time must be in the future.');
      return;
    }
    if (!assigneeId) {
      setError('Please select an assignee.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.taskBoard.create({
        title: finalTitle,
        priority,
        dueAt: localDue.toISOString(),
        assigneeId,
        items: (items.length ? items : [finalTitle]).map((txt) => ({
          text: txt,
          assigneeId,
        })),
      });
      addToast('Task created successfully', 'success');
      router.push(`/task-board/${created.id}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  if (isSuperAdmin) {
    return (
      <div className="space-y-6">
        <Card className="p-8 text-center">
          <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
          <h2 className="text-lg font-bold text-white">Access Restricted</h2>
          <p className="text-sm text-slate-400 mt-1">
            Master Admin cannot create Task Board tasks.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header matching Tasks page */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => router.push('/task-board')}
            icon={<ArrowLeft className="w-4 h-4" />}
          >
            Back
          </Button>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-brand-400" />
              Create Task
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Assign a new Task Board item to any member of your workspace
            </p>
          </div>
        </div>
      </div>

      {loadingMeta ? (
        <div className="h-80 bg-slate-900/60 rounded-2xl animate-pulse" />
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-400">
                {error}
              </div>
            )}

            {/* Task Title Searchable Creatable Dropdown */}
            <div ref={titleContainerRef} className="relative space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Task Title <span className="text-rose-400">*</span>
              </label>
              <div className="relative">
                <Input
                  value={titleInput}
                  onFocus={() => setTitleDropdownOpen(true)}
                  onChange={(e) => {
                    setTitleInput(e.target.value);
                    setTitleDropdownOpen(true);
                  }}
                  placeholder="Type to search existing titles or enter a new title..."
                />
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {exactTitleMatch && titleInput.trim() !== exactTitleMatch.title && (
                <p className="text-xs text-brand-400">
                  Matches existing workspace title: <strong>{exactTitleMatch.title}</strong> (original casing preserved)
                </p>
              )}

              {titleDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-xl p-1.5 space-y-0.5">
                  {filteredTitles.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTitleInput(t.title);
                        setTitleDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm text-slate-200 hover:bg-slate-800 flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{t.title}</span>
                      {normalizeTitle(titleInput) === t.normalizedTitle && (
                        <Check className="w-4 h-4 text-brand-400 shrink-0" />
                      )}
                    </button>
                  ))}
                  {titleInput.trim() && !exactTitleMatch && (
                    <button
                      type="button"
                      onClick={() => {
                        setTitleInput(titleInput.trim().replace(/\s+/g, ' '));
                        setTitleDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-brand-400 hover:bg-slate-800 flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>Create new title &ldquo;{titleInput.trim().replace(/\s+/g, ' ')}&rdquo;</span>
                    </button>
                  )}
                  {filteredTitles.length === 0 && !titleInput.trim() && (
                    <div className="px-3 py-2 text-xs text-slate-400">No titles yet. Type to create one.</div>
                  )}
                </div>
              )}
            </div>

            {/* Priority & Due Date/Time matching Tasks modal */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Priority <span className="text-rose-400">*</span>
                </label>
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  options={[
                    { label: 'Low', value: 'LOW' },
                    { label: 'Medium', value: 'MEDIUM' },
                    { label: 'High', value: 'HIGH' },
                    { label: 'Urgent', value: 'URGENT' },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Due Date <span className="text-rose-400">*</span>
                </label>
                <DatePicker
                  placeholder="Select due date..."
                  value={dueDate}
                  onChange={setDueDate}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Due Time <span className="text-rose-400">*</span>
                </label>
                <TimePicker
                  placeholder="Select due time..."
                  value={dueTime}
                  onChange={setDueTime}
                />
              </div>
            </div>

            {/* Assign To Searchable Dropdown */}
            <div ref={assigneeContainerRef} className="relative space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Assign To <span className="text-rose-400">*</span>
              </label>
              <button
                type="button"
                onClick={() => setAssigneeDropdownOpen((o) => !o)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700/80 bg-slate-900/60 text-left text-sm flex items-center justify-between gap-2 hover:border-slate-600 transition-colors"
              >
                <span className={selectedAssignee ? 'text-white font-medium truncate' : 'text-slate-400'}>
                  {selectedAssignee
                    ? `${selectedAssignee.name || selectedAssignee.fullName} (${getRoleLabel(selectedAssignee)})`
                    : 'Select an Admin, Supervisor, or User...'}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {assigneeDropdownOpen && (
                <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl border border-slate-700 bg-slate-900 shadow-xl p-2 space-y-1.5">
                  <Input
                    value={assigneeSearch}
                    onChange={(e) => setAssigneeSearch(e.target.value)}
                    placeholder="Search teammate by name or role..."
                    icon={<Search className="w-4 h-4" />}
                  />
                  <div className="max-h-52 overflow-y-auto space-y-0.5">
                    {filteredAssignees.map((member) => {
                      const selected = member.id === assigneeId;
                      const displayName = member.name || member.fullName;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            setAssigneeId(member.id);
                            setAssigneeDropdownOpen(false);
                          }}
                          className={cn(
                            'w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2 transition-colors',
                            selected ? 'bg-brand-500/20 text-brand-300 font-semibold' : 'text-slate-200 hover:bg-slate-800'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="truncate">{displayName}</div>
                            <div className="text-xs text-slate-400 truncate">{member.email}</div>
                          </div>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border border-slate-700 bg-slate-800 text-slate-300 shrink-0">
                            {getRoleLabel(member)}
                          </span>
                        </button>
                      );
                    })}
                    {filteredAssignees.length === 0 && (
                      <div className="px-3 py-3 text-xs text-slate-400 text-center">
                        No matching workspace members.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Task List (Checklist Items) */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                Task Checklist Items
              </label>
              <div className="flex gap-2">
                <div className="flex-1 min-w-0">
                  <Input
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddItem();
                      }
                    }}
                    placeholder="e.g. Login page design"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAddItem}
                  icon={<Plus className="w-4 h-4" />}
                >
                  Add
                </Button>
              </div>

              {items.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-800 bg-slate-900/50"
                    >
                      {editingIndex === idx ? (
                        <div className="flex-1 flex items-center gap-2">
                          <Input
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                          />
                          <Button type="button" variant="primary" size="sm" onClick={() => handleSaveEditItem(idx)}>
                            Save
                          </Button>
                        </div>
                      ) : (
                        <span
                          onClick={() => {
                            setEditingIndex(idx);
                            setEditingText(item);
                          }}
                          className="flex-1 text-sm text-slate-200 break-words cursor-pointer hover:text-brand-400"
                          title="Click to edit"
                        >
                          {idx + 1}. {item}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <Button type="button" variant="secondary" onClick={() => router.push('/task-board')}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={submitting}>
                Create Task
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
