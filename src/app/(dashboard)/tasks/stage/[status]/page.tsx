'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Button } from '@/components/ui/Button';
import { BackButton } from '@/components/ui/BackButton';
import { Input, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { TaskStageTable } from '@/components/tasks/TaskStageTable';
import { cn } from '@/lib/utils';
import { ArrowLeft, CheckSquare, Search, Forward, Trash2, User, X } from 'lucide-react';

const STAGE_META: Record<string, { apiStatus: string; label: string; dotClass: string }> = {
  todo: { apiStatus: 'TODO', label: 'To Do', dotClass: 'bg-slate-400' },
  'in-progress': { apiStatus: 'IN_PROGRESS', label: 'In Progress', dotClass: 'bg-brand-400' },
  'in-review': { apiStatus: 'IN_REVIEW', label: 'In Review', dotClass: 'bg-amber-400' },
  completed: { apiStatus: 'COMPLETED', label: 'Completed', dotClass: 'bg-emerald-400' },
};

export default function StageTasksPage() {
  const params = useParams<{ status: string }>();
  const router = useRouter();
  const { user, isAdmin } = useAuth();
  const userDeptLower = (user?.department || '').trim().toLowerCase();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const rawSlug = (params?.status || '').toLowerCase();
  const stageMeta = STAGE_META[rawSlug];

  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(-1);
  const [tbItemSuggestions, setTbItemSuggestions] = useState<string[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectIdFilter, setProjectIdFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Reference data
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [allWorkspaceUsers, setAllWorkspaceUsers] = useState<any[]>([]);

  // Forward modal
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [forwardTaskTarget, setForwardTaskTarget] = useState<any>(null);
  const [forwardToUserId, setForwardToUserId] = useState('');
  const [forwardReason, setForwardReason] = useState('');
  const [forwarding, setForwarding] = useState(false);

  // Delete modal
  const [taskToDelete, setTaskToDelete] = useState<any>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchStageTasks = async (silent = false, searchOverride?: string) => {
    if (!stageMeta) {
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const activeSearch = (searchOverride !== undefined ? searchOverride : search).trim();
      const mapTbStatus = (s: string): string => {
        if (s === 'COMPLETED') return 'COMPLETED';
        if (s === 'REVIEW') return 'IN_REVIEW';
        if (s === 'IN_PROGRESS' || s === 'REASSIGNED') return 'IN_PROGRESS';
        return 'TODO';
      };

      const [res, tbList] = await Promise.all([
        api.tasks.list({
          status: stageMeta.apiStatus,
          search: activeSearch || undefined,
          priority: priorityFilter || undefined,
          projectId: projectIdFilter || undefined,
        }),
        isAdmin
          ? api.taskBoard.list({ tab: 'all', priority: priorityFilter || undefined, q: activeSearch || undefined }).catch(() => [])
          : Promise.all([
              api.taskBoard.list({ tab: 'assigned', priority: priorityFilter || undefined, q: activeSearch || undefined }).catch(() => []),
              api.taskBoard.list({ tab: 'created', priority: priorityFilter || undefined, q: activeSearch || undefined }).catch(() => []),
            ]).then(([a, c]) => [...(a || []), ...(c || [])]),
      ]);

      const tbTaskMap = new Map<string, any>();
      for (const t of Array.isArray(tbList) ? tbList : []) {
        tbTaskMap.set(t.id, t);
      }

      const tbMappedCards: any[] = [];
      for (const tbTask of tbTaskMap.values()) {
        if (projectIdFilter && tbTask.project?.id !== projectIdFilter) continue;
        const isCreator = tbTask.assignerId === user?.id;
        const groupedByAssignee = new Map<string, any[]>();
        for (const item of tbTask.items || []) {
          const itemAssigneeId = item.assigneeId || tbTask.assigneeId || '';
          const isItemAssignee = itemAssigneeId === user?.id;
          if (!isAdmin && !isCreator && !isItemAssignee) continue;
          const groupKey = itemAssigneeId || 'unassigned';
          const list = groupedByAssignee.get(groupKey) || [];
          list.push(item);
          groupedByAssignee.set(groupKey, list);
        }

        for (const [groupAssigneeId, groupItems] of groupedByAssignee.entries()) {
          const itemStatuses = groupItems.map((it) => {
            const rawSt = it.status || (it.isCompleted ? 'COMPLETED' : 'TO_DO');
            if (rawSt === 'COMPLETED' && !it.approvedAt) return 'REVIEW';
            return rawSt;
          });
          let groupRawStatus = 'TO_DO';
          if (itemStatuses.every((s) => s === 'COMPLETED')) groupRawStatus = 'COMPLETED';
          else if (itemStatuses.every((s) => s === 'REVIEW' || s === 'COMPLETED')) groupRawStatus = 'REVIEW';
          else if (itemStatuses.every((s) => s === 'TO_DO')) groupRawStatus = 'TO_DO';
          else groupRawStatus = 'IN_PROGRESS';

          const mappedStatus = mapTbStatus(groupRawStatus);
          if (mappedStatus !== stageMeta.apiStatus) continue;

          const allCompleted = groupRawStatus === 'COMPLETED';
          const completedCnt = groupItems.filter((it) => it.isCompleted).length;
          const firstItem = groupItems[0];
          const groupAssignee = firstItem?.assignee || tbTask.assignee;

          tbMappedCards.push({
            id: `tb:${tbTask.id}:${groupAssigneeId}`,
            isTaskBoardItem: true,
            taskBoardId: tbTask.id,
            taskBoardItemIds: groupItems.map((it) => it.id),
            taskBoardItemId: firstItem?.id,
            title: tbTask.title,
            description: groupItems.map((it) => it.remark || it.description).filter(Boolean).join(' • '),
            status: mappedStatus,
            priority: tbTask.priority,
            progress: groupItems.length > 0 ? Math.round((completedCnt / groupItems.length) * 100) : 0,
            startedAt: groupRawStatus !== 'TO_DO' ? firstItem?.updatedAt || tbTask.createdAt : null,
            dueDate: tbTask.dueAt,
            completedAt: allCompleted ? firstItem?.completedAt || null : null,
            createdAt: tbTask.createdAt,
            updatedAt: tbTask.updatedAt,
            creatorId: tbTask.assignerId,
            creator: tbTask.assigner,
            assigneeId: groupAssigneeId,
            assignee: groupAssignee,
            project: tbTask.project || null,
            checklists: groupItems.map((it) => ({
              id: it.id,
              title: it.text,
              isCompleted: it.isCompleted,
            })),
          });
        }
      }

      const activeQueryLower = activeSearch.toLowerCase();
      const filteredTbCards = activeQueryLower
        ? tbMappedCards.filter((card) => {
            const titleMatch = (card.title || '').toLowerCase().includes(activeQueryLower);
            const descMatch = (card.description || '').toLowerCase().includes(activeQueryLower);
            const assigneeMatch = (card.assignee?.fullName || '').toLowerCase().includes(activeQueryLower);
            const creatorMatch = (card.creator?.fullName || '').toLowerCase().includes(activeQueryLower);
            const checklistMatch = (card.checklists || []).some((c: any) =>
              (c.title || '').toLowerCase().includes(activeQueryLower)
            );
            return titleMatch || descMatch || assigneeMatch || creatorMatch || checklistMatch;
          })
        : tbMappedCards;

      const combined = [...filteredTbCards, ...(res.tasks || [])];
      const sorted = combined.sort((a, b) => {
        const aTime = new Date(
          stageMeta.apiStatus === 'COMPLETED'
            ? a.completedAt || a.updatedAt || a.createdAt
            : a.updatedAt || a.createdAt
        ).getTime();
        const bTime = new Date(
          stageMeta.apiStatus === 'COMPLETED'
            ? b.completedAt || b.updatedAt || b.createdAt
            : b.updatedAt || b.createdAt
        ).getTime();
        return bTime - aTime;
      });
      setTasks(sorted);
    } catch (err: any) {
      toastError(err.message || 'Failed to load tasks');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const loadReferenceData = async () => {
    try {
      const [projRes, usersRes] = await Promise.all([
        api.projects.list(),
        api.users.selectList(),
      ]);
      setProjectsList(projRes.projects || []);
      const rawUsers = usersRes.users || [];
      setAllWorkspaceUsers(rawUsers);
      setUsersList(
        !isAdmin
          ? rawUsers.filter((u: any) => {
              if (u.id === user?.id) return false;
              const sameDept =
                Boolean(userDeptLower) &&
                (u.department || '').trim().toLowerCase() === userDeptLower;
              return sameDept || u.role === 'ADMIN' || Boolean(u.isSupervisor);
            })
          : rawUsers
      );
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchStageTasks();
  }, [rawSlug, priorityFilter, projectIdFilter]);

  useEffect(() => {
    loadReferenceData();
  }, []);

  // Fetch workspace checklist/title suggestions when typing in search bar
  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed) {
      setTbItemSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.taskBoard.titles(trimmed);
        if (!cancelled && Array.isArray(res)) {
          setTbItemSuggestions(res.map((r: any) => String(r?.title || '').trim()).filter(Boolean));
        }
      } catch {
        if (!cancelled) setTbItemSuggestions([]);
      }
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  // Close search suggestion dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
        setSearchActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchSuggestions = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];

    const userMatches = allWorkspaceUsers
      .filter((u) => (u.fullName || '').toLowerCase().includes(q))
      .sort((a, b) => {
        const aStarts = (a.fullName || '').toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = (b.fullName || '').toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || (a.fullName || '').localeCompare(b.fullName || '');
      })
      .slice(0, 6)
      .map((u) => ({
        type: 'user' as const,
        label: u.fullName as string,
        sublabel: (u.userCode || u.role || 'Member') as string,
        value: u.fullName as string,
      }));

    const itemDedup = new Map<string, string>();
    for (const s of tbItemSuggestions) {
      const clean = s.trim();
      if (clean && clean.toLowerCase().includes(q) && !itemDedup.has(clean.toLowerCase())) {
        itemDedup.set(clean.toLowerCase(), clean);
      }
    }
    for (const t of tasks) {
      const tTitle = (t.title || '').trim();
      if (tTitle && tTitle.toLowerCase().includes(q) && !itemDedup.has(tTitle.toLowerCase())) {
        itemDedup.set(tTitle.toLowerCase(), tTitle);
      }
      for (const c of t.checklists || []) {
        const cTitle = (c.title || '').trim();
        if (cTitle && cTitle.toLowerCase().includes(q) && !itemDedup.has(cTitle.toLowerCase())) {
          itemDedup.set(cTitle.toLowerCase(), cTitle);
        }
      }
    }

    const itemMatches = Array.from(itemDedup.values())
      .sort((a, b) => {
        const aStarts = a.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.localeCompare(b);
      })
      .slice(0, 8)
      .map((txt) => ({
        type: 'item' as const,
        label: txt,
        sublabel: 'Checklist item',
        value: txt,
      }));

    return [...userMatches, ...itemMatches];
  }, [search, allWorkspaceUsers, tbItemSuggestions, tasks]);

  const applySearchQuery = (val: string) => {
    setSearch(val);
    setSearchDropdownOpen(false);
    setSearchActiveIndex(-1);
    fetchStageTasks(false, val);
  };

  useEffect(() => {
    if (!socket) return;
    const handleLiveUpdate = () => fetchStageTasks(true);
    socket.on('task:created', handleLiveUpdate);
    socket.on('task:updated', handleLiveUpdate);
    socket.on('task:deleted', handleLiveUpdate);
    socket.on('task_board_updated', handleLiveUpdate);
    return () => {
      socket.off('task:created', handleLiveUpdate);
      socket.off('task:updated', handleLiveUpdate);
      socket.off('task:deleted', handleLiveUpdate);
      socket.off('task_board_updated', handleLiveUpdate);
    };
  }, [socket, rawSlug, search, priorityFilter, projectIdFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchDropdownOpen && searchActiveIndex >= 0 && searchSuggestions[searchActiveIndex]) {
      applySearchQuery(searchSuggestions[searchActiveIndex].value);
      return;
    }
    setSearchDropdownOpen(false);
    setSearchActiveIndex(-1);
    fetchStageTasks(false, search);
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      await api.tasks.update(taskId, { status: newStatus });
      success(`Task moved to ${newStatus.replace('_', ' ')}`);
      fetchStageTasks(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to update task');
    }
  };

  const handleStartTask = async (taskId: string) => {
    try {
      await api.tasks.start(taskId);
      success('Task started! Work is now officially in progress.');
      fetchStageTasks(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to start task');
    }
  };

  const handleUndoStart = async (taskId: string) => {
    try {
      await api.tasks.undoStart(taskId);
      success('Task start undone! Status reset to To Do.');
      fetchStageTasks(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to undo start');
    }
  };

  const handleOpenForwardModal = (task: any) => {
    setForwardTaskTarget(task);
    setForwardToUserId('');
    setForwardReason('');
    setIsForwardModalOpen(true);
  };

  const handleConfirmForward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardTaskTarget || !forwardToUserId) {
      toastError('Please select a colleague to forward this task to.');
      return;
    }
    try {
      setForwarding(true);
      await api.tasks.forward(forwardTaskTarget.id, {
        toUserId: forwardToUserId,
        reason: forwardReason.trim() || undefined,
      });
      success('Task successfully forwarded to colleague!');
      setIsForwardModalOpen(false);
      setForwardTaskTarget(null);
      setForwardToUserId('');
      setForwardReason('');
      fetchStageTasks(true);
    } catch (err: any) {
      toastError(err.message || 'Failed to forward task');
    } finally {
      setForwarding(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    try {
      setDeleting(true);
      await api.tasks.delete(taskToDelete.id);
      success('Task deleted successfully');
      setTasks((prev) => prev.filter((t) => t.id !== taskToDelete.id));
      setIsDeleteModalOpen(false);
      setTaskToDelete(null);
    } catch (err: any) {
      toastError(err.message || 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  if (!stageMeta) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm text-slate-400">Unknown task stage.</p>
        <Link href="/tasks">
          <Button variant="secondary" icon={<ArrowLeft className="w-4 h-4" />}>
            Back to Tasks
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <BackButton
              href="/tasks"
              ariaLabel="Back to Task Operations"
              title="Back to Task Operations"
              iconOnly
            />
            <h2 className="text-xl sm:text-2xl font-black text-[#021024] dark:text-white tracking-tight flex flex-wrap items-center gap-2 min-w-0">
              <CheckSquare className="w-6 h-6 text-brand-500 dark:text-brand-400 shrink-0" />
              <span className="truncate">{stageMeta.label} Tasks</span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-brand-500/10 dark:bg-slate-800 text-[#052659] dark:text-slate-300 border border-[#7DA0CA]/40 dark:border-slate-700 shrink-0">
                {tasks.length}
              </span>
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#1E4D7B] dark:text-slate-400 pl-0 sm:pl-11">
            Showing all tasks in {stageMeta.label.toLowerCase()} stage
          </p>
        </div>
      </div>

      {/* Filter Bar (Search, Priority, Project) */}
      <div className="flex flex-col lg:flex-row gap-3">
        <div ref={searchContainerRef} className="flex-1 min-w-0 relative">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Input
                placeholder={`Search ${stageMeta.label.toLowerCase()} by user or checklist item...`}
                value={search}
                onFocus={() => {
                  if (search.trim()) setSearchDropdownOpen(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  setSearchActiveIndex(-1);
                  setSearchDropdownOpen(Boolean(val.trim()));
                  if (val === '') {
                    fetchStageTasks(false, '');
                  }
                }}
                onKeyDown={(e) => {
                  if (!searchDropdownOpen || searchSuggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSearchActiveIndex((prev) => {
                      const next = (prev + 1) % searchSuggestions.length;
                      searchContainerRef.current
                        ?.querySelectorAll('[role="option"]')
                        [next]?.scrollIntoView({ block: 'nearest' });
                      return next;
                    });
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSearchActiveIndex((prev) => {
                      const next = prev <= 0 ? searchSuggestions.length - 1 : prev - 1;
                      searchContainerRef.current
                        ?.querySelectorAll('[role="option"]')
                        [next]?.scrollIntoView({ block: 'nearest' });
                      return next;
                    });
                  } else if (e.key === 'Escape') {
                    setSearchDropdownOpen(false);
                    setSearchActiveIndex(-1);
                  }
                }}
                icon={<Search className="w-4 h-4" />}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => applySearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#4F759B] hover:text-[#021024] dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <Button type="submit" variant="primary" size="md" className="shrink-0">
              Search
            </Button>
          </form>

          {searchDropdownOpen && search.trim() && searchSuggestions.length > 0 && (
            <div
              role="listbox"
              className={cn(
                'absolute left-0 right-0 top-full mt-1.5 z-40 p-1.5 rounded-2xl overscroll-contain',
                'bg-white/98 dark:bg-[#061229]/95 backdrop-blur-2xl',
                'border border-[#7DA0CA]/50 dark:border-[#C1E8FF]/20',
                'shadow-[0_20px_50px_-12px_rgba(2,16,36,0.18)] dark:shadow-[0_25px_55px_-12px_rgba(0,0,0,0.75)]',
                'animate-in fade-in-0 zoom-in-95 duration-150 ease-out'
              )}
            >
              <div className="max-h-72 overflow-y-auto overscroll-contain space-y-1 px-0.5 py-0.5 custom-scrollbar">
                {searchSuggestions.some((s) => s.type === 'user') && (
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5483B3] dark:text-[#7DA0CA]">
                    Workspace Users
                  </div>
                )}
                {searchSuggestions.map((item, idx) => {
                  const isFirstItemGroup =
                    item.type === 'item' && (idx === 0 || searchSuggestions[idx - 1].type !== 'item');
                  return (
                    <React.Fragment key={`${item.type}-${item.value}`}>
                      {isFirstItemGroup && (
                        <div className="px-2.5 py-1 mt-1 border-t border-[#7DA0CA]/25 dark:border-[#C1E8FF]/10 text-[10px] font-bold uppercase tracking-wider text-[#5483B3] dark:text-[#7DA0CA]">
                          Checklist Items &amp; Tasks
                        </div>
                      )}
                      <button
                        type="button"
                        role="option"
                        aria-selected={idx === searchActiveIndex}
                        onMouseEnter={() => setSearchActiveIndex(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applySearchQuery(item.value);
                        }}
                        className={cn(
                          'w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer',
                          idx === searchActiveIndex
                            ? 'bg-[#D8EAFF] text-[#021024] font-bold dark:bg-[#2563EB]/30 dark:text-white'
                            : 'text-[#052659] dark:text-slate-200 hover:bg-[#EAF4FC] hover:text-[#021024] dark:hover:bg-[#1E3A5F]/50 dark:hover:text-white'
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {item.type === 'user' ? (
                            <User className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                          ) : (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                          <span className="font-semibold truncate">{item.label}</span>
                        </span>
                        {item.sublabel && (
                          <span className="text-[10px] text-[#5483B3] dark:text-[#7DA0CA] shrink-0">
                            {item.sublabel}
                          </span>
                        )}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-[32rem] xl:w-[36rem] shrink-0">
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            options={[
              { label: 'All Priorities', value: '' },
              { label: 'Urgent', value: 'URGENT' },
              { label: 'High', value: 'HIGH' },
              { label: 'Medium', value: 'MEDIUM' },
              { label: 'Low', value: 'LOW' },
            ]}
          />

          <Select
            value={projectIdFilter}
            onChange={(e) => setProjectIdFilter(e.target.value)}
            options={[
              { label: 'All Projects', value: '' },
              ...projectsList.map((p) => ({ label: p.name, value: p.id })),
            ]}
          />

          <DatePicker
            clearable
            placeholder="Filter by date..."
            value={dateFilter}
            onChange={setDateFilter}
          />
        </div>
      </div>

      {/* Scrollable 3x2 Grid */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            {stageMeta.label}
          </h3>
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-44 bg-slate-800/60 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="text-center py-16 text-sm text-slate-500">
            No {stageMeta.label.toLowerCase()} tasks match your current filters.
          </div>
        ) : (
          (() => {
            const visibleStageTasks = tasks.filter((t) => {
              if (!dateFilter) return true;
              const toKey = (raw?: string | null) => {
                if (!raw) return '';
                const dt = new Date(raw);
                if (Number.isNaN(dt.getTime())) return '';
                return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
              };
              return (
                toKey(t.dueDate) === dateFilter ||
                toKey(t.startedAt) === dateFilter ||
                toKey(t.createdAt) === dateFilter
              );
            });
            if (visibleStageTasks.length === 0) {
              return (
                <div className="text-center py-16 text-sm text-slate-600 dark:text-slate-400">
                  No {stageMeta.label.toLowerCase()} tasks match your current filters.
                </div>
              );
            }
            return (
              <div className="max-h-[580px] overflow-y-auto">
                <TaskStageTable
                  tasks={visibleStageTasks}
                  currentUserId={user?.id}
                  isAdmin={isAdmin}
                  onRowClick={(t) =>
                    router.push(t.isTaskBoardItem ? `/task-board/${t.taskBoardId}` : `/tasks/${t.id}`)
                  }
                  onStart={handleStartTask}
                  onUndoStart={handleUndoStart}
                  onForward={handleOpenForwardModal}
                  onDelete={(task) => {
                    setTaskToDelete(task);
                    setIsDeleteModalOpen(true);
                  }}
                />
              </div>
            );
          })()
        )}
      </div>

      {/* Forward Task Modal */}
      <Modal
        isOpen={isForwardModalOpen}
        onClose={() => setIsForwardModalOpen(false)}
        title="Forward Task to Colleague"
      >
        <form onSubmit={handleConfirmForward} className="flex flex-col">
          <div className="space-y-4 max-h-[68dvh] overflow-y-auto pr-1">
            {forwardTaskTarget && (
              <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs">
                <p className="text-slate-400 font-medium">Forwarding Task:</p>
                <p className="text-white font-bold mt-0.5 break-words">{forwardTaskTarget.title}</p>
              </div>
            )}

            <Select
              label="Select Colleague to Forward To"
              required
              value={forwardToUserId}
              onChange={(e) => setForwardToUserId(e.target.value)}
              options={[
                { label: 'Choose a team member...', value: '' },
                ...usersList
                  .filter((u) => u.id !== forwardTaskTarget?.assigneeId)
                  .map((u) => ({
                    label: `${u.fullName}${u.userCode ? ` (${u.userCode})` : ''}`,
                    value: u.id,
                  })),
              ]}
            />

            <Input
              label="Forwarding Note / Reason (Optional)"
              placeholder="e.g. Passing over for review or workload balance..."
              value={forwardReason}
              onChange={(e) => setForwardReason(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-2 pt-4 mt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsForwardModalOpen(false)}
              className="w-full sm:w-auto justify-center"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={forwarding}
              icon={<Forward className="w-4 h-4" />}
              className="w-full sm:w-auto justify-center"
            >
              Forward Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Task Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setTaskToDelete(null);
        }}
        title="Confirm Task Deletion"
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 rounded-xl text-xs text-rose-800 dark:text-rose-200 leading-relaxed break-words">
            Are you sure you want to permanently delete the task{' '}
            <strong className="text-rose-950 dark:text-white">"{taskToDelete?.title}"</strong>? All checklists and
            comments inside this task will also be deleted. This action cannot be undone.
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-2 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsDeleteModalOpen(false);
                setTaskToDelete(null);
              }}
              className="w-full sm:w-auto justify-center"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleting}
              onClick={handleDeleteTask}
              icon={<Trash2 className="w-4 h-4" />}
              className="w-full sm:w-auto justify-center"
            >
              Delete Task
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

