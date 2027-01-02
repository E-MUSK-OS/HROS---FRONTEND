'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { TimePicker } from '@/components/ui/TimePicker';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { PrioritySelectPill, type TaskPriorityValue } from '@/components/tasks/PrioritySelectPill';
import { useToast } from '@/components/ui/Toast';
import { formatDate, formatDueDate, cn } from '@/lib/utils';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskStageTable } from '@/components/tasks/TaskStageTable';
import { TaskBoardView } from '@/components/task-board/TaskBoardView';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckSquare,
  ClipboardList,
  Plus,
  Search,
  Kanban,
  List,
  Calendar,
  User,
  ArrowRight,
  Filter,
  CheckCircle2,
  Trash2,
  Play,
  RotateCcw,
  Forward,
  History,
  X,
  Settings,
} from 'lucide-react';

export default function TasksPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAdmin, isSupervisor } = useAuth();
  const isDeptSupervisor = !isAdmin && isSupervisor;
  const userDeptLower = (user?.department || '').trim().toLowerCase();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [activeSection, setActiveSection] = useState<'operations' | 'board'>(
    searchParams.get('tab') === 'board' ? 'board' : 'operations'
  );

  useEffect(() => {
    setActiveSection(searchParams.get('tab') === 'board' ? 'board' : 'operations');
  }, [searchParams]);

  const switchSection = (next: 'operations' | 'board') => {
    if (next !== 'operations') {
      const hadSearch = Boolean(search);
      setSearch('');
      setSearchDropdownOpen(false);
      setSearchActiveIndex(-1);
      setStatusFilter('');
      setPriorityFilter('');
      setProjectIdFilter('');
      setDateFilter('');
      setDateFilterType('due');
      if (hadSearch) {
        fetchTasks(true, '');
      }
    }
    setActiveSection(next);
    router.replace(next === 'board' ? '/tasks?tab=board' : '/tasks', { scroll: false });
  };

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const loadTaskBoardBadge = () => {
      api.notifications
        .badges(true)
        .then((res) => {
          if (!cancelled) setUnreadTaskBoardCount(res.unreadTaskBoard ?? 0);
        })
        .catch(() => {});
    };
    loadTaskBoardBadge();
    if (!socket) return () => { cancelled = true; };
    socket.on('notification:new', loadTaskBoardBadge);
    socket.on('notification:unread_count', loadTaskBoardBadge);
    socket.on('taskBoard:updated', loadTaskBoardBadge);
    socket.on('task:updated', loadTaskBoardBadge);
    socket.on('connect', loadTaskBoardBadge);
    return () => {
      cancelled = true;
      socket.off('notification:new', loadTaskBoardBadge);
      socket.off('notification:unread_count', loadTaskBoardBadge);
      socket.off('taskBoard:updated', loadTaskBoardBadge);
      socket.off('task:updated', loadTaskBoardBadge);
      socket.off('connect', loadTaskBoardBadge);
    };
  }, [user?.id, socket, activeSection]);

  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadTaskBoardCount, setUnreadTaskBoardCount] = useState(0);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('kanban');
  const [activeStage, setActiveStage] = useState<'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED'>('TODO');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const isDraggingRef = useRef(false);

  // Filters
  const [search, setSearch] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(-1);
  const [tbItemSuggestions, setTbItemSuggestions] = useState<string[]>([]);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectIdFilter, setProjectIdFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [dateFilterType, setDateFilterType] = useState<'due' | 'assigned'>('due');

  // Dropdown reference data
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [allWorkspaceUsers, setAllWorkspaceUsers] = useState<any[]>([]);

  // Create Task Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [checklists, setChecklists] = useState<string[]>(['']);
  const [creating, setCreating] = useState(false);

  // Forward Task Modal state
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [forwardTaskTarget, setForwardTaskTarget] = useState<any>(null);
  const [forwardToUserId, setForwardToUserId] = useState('');
  const [forwardReason, setForwardReason] = useState('');
  const [forwarding, setForwarding] = useState(false);

  // Delete Task Modal state
  const [taskToDelete, setTaskToDelete] = useState<any>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchTasks = async (silent = false, searchOverride?: string) => {
    try {
      if (!silent) setLoading(true);
      const activeSearch = (searchOverride !== undefined ? searchOverride : search).trim();
      const mapTbStatus = (s: string) => {
        if (s === 'COMPLETED') return 'COMPLETED';
        if (s === 'IN_PROGRESS') return 'IN_PROGRESS';
        if (s === 'REVIEW') return 'IN_REVIEW';
        return 'TODO';
      };

      const tbStatusParam =
        statusFilter === 'TODO'
          ? 'TO_DO'
          : statusFilter === 'IN_REVIEW'
          ? 'REVIEW'
          : statusFilter || undefined;

      const [res, tbAssigned, tbCreated] = await Promise.all([
        api.tasks.list({
          search: activeSearch || undefined,
          status: statusFilter || undefined,
          priority: priorityFilter || undefined,
          projectId: projectIdFilter || undefined,
        }),
        !projectIdFilter
          ? api.taskBoard
              .list({
                tab: isAdmin ? 'all' : 'assigned',
                priority: priorityFilter || undefined,
                q: activeSearch || undefined,
              })
              .catch(() => [])
          : Promise.resolve([]),
        !projectIdFilter && !isAdmin
          ? api.taskBoard
              .list({
                tab: 'created',
                priority: priorityFilter || undefined,
                q: activeSearch || undefined,
              })
              .catch(() => [])
          : Promise.resolve([]),
      ]);

      const tbTaskMap = new Map<string, any>();
      for (const t of [...(Array.isArray(tbAssigned) ? tbAssigned : []), ...(Array.isArray(tbCreated) ? tbCreated : [])]) {
        tbTaskMap.set(t.id, t);
      }

      const tbMappedCards: any[] = [];
      for (const tbTask of tbTaskMap.values()) {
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
            if (rawSt === 'COMPLETED' && !it.approvedAt) {
              return 'REVIEW';
            }
            return rawSt;
          });
          let groupRawStatus = 'TO_DO';
          if (itemStatuses.every((s) => s === 'COMPLETED')) groupRawStatus = 'COMPLETED';
          else if (itemStatuses.every((s) => s === 'REVIEW' || s === 'COMPLETED')) groupRawStatus = 'REVIEW';
          else if (itemStatuses.every((s) => s === 'TO_DO')) groupRawStatus = 'TO_DO';
          else groupRawStatus = 'IN_PROGRESS';

          const allCompleted = groupRawStatus === 'COMPLETED';
          const mappedStatus = mapTbStatus(groupRawStatus);
          if (statusFilter && mappedStatus !== statusFilter) continue;
          if (tbStatusParam && statusFilter && mappedStatus !== statusFilter) continue;

          const completedCnt = groupItems.filter((it) => it.isCompleted).length;
          const firstItem = groupItems[0];
          const groupAssignee = firstItem?.assignee || tbTask.assignee;
          const totalAllottedMinutes = groupItems.reduce(
            (sum, it) => sum + (Number(it.allottedMinutes) || 0),
            0
          );
          const userTimer = Array.isArray(tbTask.userTimers)
            ? tbTask.userTimers.find((tm: any) => tm.userId === groupAssigneeId)
            : null;
          const durationSeconds = Number(userTimer?.elapsedSeconds || 0);
          const isTimerRunning = Boolean(userTimer?.isRunning);
          const timerFetchedAtMs = Date.now();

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
            allottedMinutes: totalAllottedMinutes,
            durationSeconds,
            isTimerRunning,
            timerFetchedAtMs,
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

      setTasks([...filteredTbCards, ...(res.tasks || [])]);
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
      setProjectsList(projRes.projects);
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
    fetchTasks();
  }, [statusFilter, priorityFilter, projectIdFilter]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('create') === 'true') {
      const preProject = params.get('projectId');
      if (preProject) setSelectedProject(preProject);
      loadReferenceData();
      setIsModalOpen(true);
    }
  }, []);

  // Real-time live update for tasks
  useEffect(() => {
    if (!socket) return;

    const handleLiveTasksUpdate = () => {
      fetchTasks(true);
    };

    socket.on('task:created', handleLiveTasksUpdate);
    socket.on('task:updated', handleLiveTasksUpdate);
    socket.on('task:deleted', handleLiveTasksUpdate);
    socket.on('task_board_updated', handleLiveTasksUpdate);

    return () => {
      socket.off('task:created', handleLiveTasksUpdate);
      socket.off('task:updated', handleLiveTasksUpdate);
      socket.off('task:deleted', handleLiveTasksUpdate);
      socket.off('task_board_updated', handleLiveTasksUpdate);
    };
  }, [socket, search, statusFilter, priorityFilter, projectIdFilter]);

  useEffect(() => {
    loadReferenceData();
  }, []);

  // Fetch workspace checklist/title suggestions for search bar
  useEffect(() => {
    const trimmed = search.trim();
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await api.taskBoard.titles(trimmed || undefined);
        if (!cancelled && Array.isArray(res)) {
          setTbItemSuggestions(res.map((r: any) => String(r?.title || '').trim()).filter(Boolean));
        }
      } catch {
        if (!cancelled) setTbItemSuggestions([]);
      }
    }, trimmed ? 120 : 0);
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
    fetchTasks(false, val);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchDropdownOpen && searchActiveIndex >= 0 && searchSuggestions[searchActiveIndex]) {
      applySearchQuery(searchSuggestions[searchActiveIndex].value);
      return;
    }
    setSearchDropdownOpen(false);
    setSearchActiveIndex(-1);
    fetchTasks(false, search);
  };

  const handleAddChecklistField = () => {
    setChecklists([...checklists, '']);
  };

  const handleRemoveChecklistField = (index: number) => {
    setChecklists(checklists.filter((_, i) => i !== index));
  };

  const handleChecklistChange = (index: number, val: string) => {
    const updated = [...checklists];
    updated[index] = val;
    setChecklists(updated);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setCreating(true);
      const cleanChecklists = checklists
        .filter((c) => c.trim().length > 0)
        .map((c) => ({ title: c.trim() }));

      const resolvedDueDate = dueDate
        ? dueTime
          ? `${dueDate}T${dueTime}:00.001+05:30`
          : dueDate
        : null;

      await api.tasks.create({
        title,
        description,
        projectId: selectedProject || null,
        assigneeId: selectedAssignee || null,
        priority,
        dueDate: resolvedDueDate,
        checklists: cleanChecklists,
      });

      success('Task assigned successfully!');
      setIsModalOpen(false);
      setTitle('');
      setDescription('');
      setSelectedProject('');
      setSelectedAssignee('');
      setPriority('MEDIUM');
      setDueDate('');
      setDueTime('');
      setChecklists(['']);
      fetchTasks();
    } catch (err: any) {
      toastError(err.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  // Kanban status change handler
  const handleKanbanStatusChange = async (taskId: string, newStatus: string) => {
    const existingTask = tasks.find((t) => t.id === taskId);
    if (existingTask && existingTask.status === 'TODO' && !existingTask.startedAt && newStatus !== 'TODO') {
      toastError('Task must be started before changing its status.');
      return;
    }
    if (existingTask?.status === 'COMPLETED' && newStatus !== 'COMPLETED') {
      toastError('Completed tasks are locked and cannot be moved back.');
      return;
    }
    try {
      if (existingTask?.isTaskBoardItem) {
        const action =
          newStatus === 'IN_PROGRESS'
            ? 'START'
            : newStatus === 'IN_REVIEW'
            ? 'MARK_COMPLETE'
            : newStatus === 'COMPLETED'
            ? 'APPROVE'
            : null;
        if (action) {
          await api.taskBoard.update(existingTask.taskBoardId, { action });
          await fetchTasks(true);
          success(`Task updated to ${newStatus.replace('_', ' ')}`);
        }
        return;
      }
      await api.tasks.update(taskId, { status: newStatus });
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
      );
      success(`Task updated to ${newStatus.replace('_', ' ')}`);
    } catch (err: any) {
      toastError(err.message || 'Status transition rejected');
      fetchTasks();
    }
  };

  // Quick Start Task handler
  const handleStartTask = async (taskId: string) => {
    const existingTask = tasks.find((t) => t.id === taskId);
    try {
      if (existingTask?.isTaskBoardItem) {
        await api.taskBoard.update(existingTask.taskBoardId, { action: 'START' });
        await fetchTasks(true);
        success('Task started! Work is now officially in progress.');
        return;
      }
      const res = await api.tasks.start(taskId);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, ...res.task, status: 'IN_PROGRESS', startedAt: res.task.startedAt || new Date().toISOString() }
            : t
        )
      );
      success('Task started! Work is now officially in progress.');
    } catch (err: any) {
      toastError(err.message || 'Failed to start task');
    }
  };

  const handlePriorityChange = async (task: any, nextPriority: TaskPriorityValue) => {
    try {
      if (task?.isTaskBoardItem) {
        await api.taskBoard.update(task.taskBoardId, { priority: nextPriority });
      } else {
        await api.tasks.update(task.id, { priority: nextPriority });
      }
      await fetchTasks(true);
      success('Priority updated');
    } catch (err: any) {
      toastError(err?.message || 'Failed to update priority');
    }
  };

  // Undo Start Task handler
  const handleUndoStart = async (taskId: string) => {
    try {
      const res = await api.tasks.undoStart(taskId);
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, ...res.task, status: 'TODO', startedAt: null } : t))
      );
      success('Task start undone! Status reset to To Do.');
    } catch (err: any) {
      toastError(err.message || 'Failed to undo start');
    }
  };

  // Open Forward Modal
  const handleOpenForwardModal = (task: any) => {
    setForwardTaskTarget(task);
    setForwardToUserId('');
    setForwardReason('');
    setIsForwardModalOpen(true);
  };

  // Confirm Forward Task
  const handleConfirmForward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forwardTaskTarget || !forwardToUserId) {
      toastError('Please select a colleague to forward this task to.');
      return;
    }

    try {
      setForwarding(true);
      const res = await api.tasks.forward(forwardTaskTarget.id, {
        toUserId: forwardToUserId,
        reason: forwardReason.trim() || undefined,
      });
      setTasks((prev) =>
        prev.map((t) => (t.id === forwardTaskTarget.id ? res.task : t))
      );
      success('Task successfully forwarded to colleague!');
      setIsForwardModalOpen(false);
      setForwardTaskTarget(null);
      setForwardToUserId('');
      setForwardReason('');
    } catch (err: any) {
      toastError(err.message || 'Failed to forward task');
    } finally {
      setForwarding(false);
    }
  };

  // Delete Task handler (Creator only)
  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    try {
      setDeleting(true);
      if (taskToDelete.isTaskBoardItem) {
        const idsToDelete: string[] = Array.isArray(taskToDelete.taskBoardItemIds)
          ? taskToDelete.taskBoardItemIds
          : [taskToDelete.taskBoardItemId];
        for (const itemId of idsToDelete) {
          await api.taskBoard.update(taskToDelete.taskBoardId, { deleteItemId: itemId });
        }
      } else {
        await api.tasks.delete(taskToDelete.id);
      }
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

  const toLocalDateKey = (raw?: string | null): string => {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const displayedTasks = dateFilter
    ? tasks.filter((t) =>
        dateFilterType === 'assigned'
          ? toLocalDateKey(t.createdAt) === dateFilter
          : toLocalDateKey(t.dueDate) === dateFilter
      )
    : tasks;

  const KANBAN_PREVIEW_LIMIT = 5;

  const KANBAN_COLUMNS = [
    { key: 'TODO', slug: 'todo', label: 'To Do', border: 'border-slate-700' },
    { key: 'IN_PROGRESS', slug: 'in-progress', label: 'In Progress', border: 'border-brand-500/60' },
    { key: 'IN_REVIEW', slug: 'in-review', label: 'In Review', border: 'border-brand-400/60' },
    { key: 'COMPLETED', slug: 'completed', label: 'Completed', border: 'border-emerald-500/60' },
  ];

  return (
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            {activeSection === 'board' ? (
              <ClipboardList className="w-6 h-6 text-brand-400" />
            ) : (
              <CheckSquare className="w-6 h-6 text-brand-400" />
            )}
            {activeSection === 'board' ? 'Task Board' : 'Task Operations'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {activeSection === 'board'
              ? 'Create checklist tasks, assign items to teammates, and track progress'
              : 'Organize workloads, track execution deadlines, and submit milestone evidence'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto">
          {(isAdmin || isSupervisor) && (
            <Button
              variant="primary"
              onClick={() => router.push('/tasks/settings')}
              icon={<Settings className="w-4 h-4" />}
              className="flex-1 sm:flex-none justify-center"
            >
              Settings
            </Button>
          )}
          <Button
            variant="primary"
            onClick={() => router.push('/task-board/create')}
            icon={<Plus className="w-4 h-4" />}
            className="flex-1 sm:flex-none justify-center"
          >
            Create Task
          </Button>
          <div className="view-toggle-container inline-flex items-center justify-center rounded-xl p-1 gap-1 border w-full sm:w-auto">
            <button
              type="button"
              onClick={() => switchSection('operations')}
              className={cn(
                'view-toggle-btn flex-1 sm:flex-none justify-center px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                activeSection === 'operations' ? 'view-toggle-active' : 'view-toggle-inactive'
              )}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Task Operations</span>
            </button>
            <button
              type="button"
              onClick={() => switchSection('board')}
              className={cn(
                'view-toggle-btn flex-1 sm:flex-none justify-center px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                activeSection === 'board' ? 'view-toggle-active' : 'view-toggle-inactive'
              )}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Task Board</span>
              {unreadTaskBoardCount > 0 && (
                <span className="tb-notif-badge ml-0.5 px-1.5 py-0.5 min-w-[18px] text-center rounded-full text-[10px] font-bold bg-rose-600 text-white leading-none shadow-xs">
                  {unreadTaskBoardCount > 99 ? '99+' : unreadTaskBoardCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeSection === 'board' ? (
        <TaskBoardView hideHeader />
      ) : (
        <>

      {/* Filter and Search Bar */}
      <div className="flex flex-col xl:flex-row gap-3">
        <div ref={searchContainerRef} className="flex-1 min-w-0 xl:min-w-[260px] relative">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Input
                placeholder="Search by user name or checklist item..."
                value={search}
                onFocus={() => {
                  setSearchDropdownOpen(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  setSearchActiveIndex(-1);
                  setSearchDropdownOpen(true);
                  if (val === '') {
                    fetchTasks(false, '');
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

          {searchDropdownOpen && searchSuggestions.length > 0 && (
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStatusFilter(val);
              if (val === 'TODO' || val === 'IN_PROGRESS' || val === 'IN_REVIEW' || val === 'COMPLETED') {
                setActiveStage(val);
              }
            }}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'To Do', value: 'TODO' },
              { label: 'In Progress', value: 'IN_PROGRESS' },
              { label: 'In Review', value: 'IN_REVIEW' },
              { label: 'Completed', value: 'COMPLETED' },
            ]}
          />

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
            headerSlot={
              <div className="view-toggle-container grid grid-cols-2 rounded-xl p-1 gap-1 border w-full">
                <button
                  type="button"
                  onClick={() => setDateFilterType('due')}
                  className={cn(
                    'view-toggle-btn px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap text-center transition-all duration-150 cursor-pointer',
                    dateFilterType === 'due' ? 'view-toggle-active' : 'view-toggle-inactive'
                  )}
                >
                  Due Date
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilterType('assigned')}
                  className={cn(
                    'view-toggle-btn px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap text-center transition-all duration-150 cursor-pointer',
                    dateFilterType === 'assigned' ? 'view-toggle-active' : 'view-toggle-inactive'
                  )}
                >
                  Assigned Date
                </button>
              </div>
            }
          />
        </div>
      </div>

      {/* Stage Switcher: To Do, In Progress, In Review, Completed */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full sm:hidden">
          <Select
            value={activeStage}
            onChange={(e) => setActiveStage(e.target.value as 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED')}
            options={KANBAN_COLUMNS.map((col) => ({
              label: `${col.label} (${displayedTasks.filter((t) => t.status === col.key).length})`,
              value: col.key,
            }))}
          />
        </div>

        <div className="view-toggle-container hidden sm:inline-flex items-center rounded-xl p-1 gap-1 border max-w-full">
          {KANBAN_COLUMNS.map((col) => {
            const count = displayedTasks.filter((t) => t.status === col.key).length;
            const isActive = activeStage === col.key;
            return (
              <button
                key={col.key}
                type="button"
                onClick={() => setActiveStage(col.key as 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED')}
                className={cn(
                  'view-toggle-btn px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 transition-all duration-150 cursor-pointer',
                  isActive ? 'view-toggle-active' : 'view-toggle-inactive'
                )}
              >
                <span>{col.label}</span>
                <span className="tb-tab-badge px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tasks View: Kanban or Table */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-48 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : viewMode === 'kanban' ? (
        /* Selected Stage Table View */
        <div className="space-y-4">
          {KANBAN_COLUMNS.filter((col) => col.key === activeStage).map((col) => {
            const rawColTasks = displayedTasks.filter((t) => t.status === col.key);
            const colTasks = [...rawColTasks].sort((a, b) => {
              const aTime = new Date(
                col.key === 'COMPLETED'
                  ? a.completedAt || a.updatedAt || a.createdAt
                  : a.updatedAt || a.createdAt
              ).getTime();
              const bTime = new Date(
                col.key === 'COMPLETED'
                  ? b.completedAt || b.updatedAt || b.createdAt
                  : b.updatedAt || b.createdAt
              ).getTime();
              return bTime - aTime;
            });
            return (
              <div
                key={col.key}
                className="min-w-0 bg-slate-900/60 border border-slate-800 rounded-2xl p-3 sm:p-4 flex flex-col transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)]"
              >
                <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      {col.label}
                    </h3>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                      {colTasks.length}
                    </span>
                  </div>
                </div>

                {colTasks.length === 0 ? (
                  <div className="flex items-center justify-center text-center py-8 text-xs text-slate-600 dark:text-slate-400">
                    No tasks in this stage
                  </div>
                ) : (
                  <TaskStageTable
                    tasks={colTasks}
                    currentUserId={user?.id}
                    isAdmin={isAdmin}
                    onRowClick={(t) => {
                      router.push(t.isTaskBoardItem ? `/task-board/${t.taskBoardId}` : `/tasks/${t.id}`);
                    }}
                    onDetail={() => {}}
                    onStart={handleStartTask}
                    onUndoStart={handleUndoStart}
                    onForward={handleOpenForwardModal}
                    onPriorityChange={handlePriorityChange}
                    onDelete={(task) => {
                      setTaskToDelete(task);
                      setIsDeleteModalOpen(true);
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[850px]">
              <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Title</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Project</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Assignee</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Priority</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">Due Date</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {displayedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      No tasks found
                    </td>
                  </tr>
                ) : (
                  [...displayedTasks]
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt || b.updatedAt).getTime() -
                        new Date(a.createdAt || a.updatedAt).getTime()
                    )
                    .map((task) => {
                    const fwdHistory = Array.isArray(task.forwardHistory)
                      ? task.forwardHistory
                      : typeof task.forwardHistory === 'string'
                      ? JSON.parse(task.forwardHistory || '[]')
                      : [];
                    const isFwded = fwdHistory.length > 0;
                    const isCreator = Boolean(user?.id && (task.creatorId === user.id || task.creator?.id === user.id));
                    const canStart = !isAdmin && user?.id === task.assigneeId && task.status === 'TODO' && !task.startedAt;
                    const canUndoStart =
                      !isAdmin &&
                      user?.id === task.assigneeId &&
                      (task.status === 'IN_PROGRESS' || Boolean(task.startedAt)) &&
                      task.status !== 'COMPLETED' &&
                      task.status !== 'CANCELLED';
                    const canFwd =
                      (isAdmin || user?.id === task.assigneeId) &&
                      task.status === 'TODO' &&
                      !task.startedAt;

                    return (
                      <tr
                        key={task.id}
                        onClick={() =>
                          router.push(task.isTaskBoardItem ? `/task-board/${task.taskBoardId}` : `/tasks/${task.id}`)
                        }
                        className="hover:bg-slate-800/30 cursor-pointer transition"
                      >
                        <td className="py-3.5 px-4 font-bold text-white max-w-[220px] truncate">
                          {task.title}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 max-w-[180px] truncate">{task.project?.name || '—'}</td>
                        <td className="py-3.5 px-4 text-slate-300">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-200">{task.assignee?.fullName || 'Unassigned'}</span>
                            {task.assignee?.userCode && (
                              <span className="text-[10px] font-mono font-bold text-brand-400 bg-brand-500/10 px-1.5 py-0.5 rounded border border-brand-500/20">
                                {task.assignee.userCode}
                              </span>
                            )}
                          </div>
                          {isFwded && (
                            <div className="text-[10px] text-brand-400 font-medium flex items-center gap-1 mt-0.5">
                              <Forward className="w-3 h-3 shrink-0" />
                              <span>From: {task.initialAssignee?.fullName || fwdHistory[0]?.fromUserName || 'Colleague'}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <PrioritySelectPill
                            priority={task.priority}
                            canEdit={Boolean(isAdmin || (user?.id && task.creatorId === user.id))}
                            disabled={task.status !== 'TODO' || Boolean(task.isTimerRunning)}
                            onChange={(next) => handlePriorityChange(task, next)}
                          />
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={task.status} />
                          {task.startedAt ? (
                            <div className="text-[10px] text-emerald-400 font-medium flex items-center gap-1 mt-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                              Started {formatDate(task.startedAt)}
                            </div>
                          ) : task.status === 'TODO' ? (
                            <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                              Not started
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 whitespace-nowrap">{formatDueDate(task.dueDate)}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                            {canStart && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartTask(task.id);
                                }}
                                className="px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] font-bold hover:bg-emerald-900 transition flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="Start Task"
                              >
                                <Play className="w-3 h-3 fill-emerald-300" /> Start
                              </button>
                            )}
                            {canFwd && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenForwardModal(task);
                                }}
                                className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white border border-slate-700 text-[11px] font-medium transition flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="Forward to colleague"
                              >
                                <Forward className="w-3 h-3" /> Forward
                              </button>
                            )}
                            {isCreator && task.status !== 'COMPLETED' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTaskToDelete(task);
                                  setIsDeleteModalOpen(true);
                                }}
                                className="px-2 py-1 rounded bg-rose-950/60 text-rose-300 hover:bg-rose-900/60 border border-rose-800/60 text-[11px] font-semibold transition flex items-center gap-1 whitespace-nowrap shrink-0"
                                title="Delete Task (Creator only)"
                              >
                                <Trash2 className="w-3 h-3 text-rose-400" /> Delete
                              </button>
                            )}
                            <Link
                              href={task.isTaskBoardItem ? `/task-board/${task.taskBoardId}` : `/tasks/${task.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-brand-400 hover:text-brand-300 font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              Details <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Forward Task Modal */}
      <Modal
        isOpen={isForwardModalOpen}
        onClose={() => setIsForwardModalOpen(false)}
        title="Forward Task to Colleague"
        description="Transfer this task to another active team member with an optional handoff reason"
      >
        <form onSubmit={handleConfirmForward} className="flex flex-col">
          <div className="space-y-4 max-h-[68dvh] overflow-y-auto pr-1">
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
              <p className="text-slate-400">
                Task to forward: <strong className="text-white">{forwardTaskTarget?.title}</strong>
              </p>
              <p className="text-slate-400 mt-1">
                Currently assigned to:{' '}
                <strong className="text-brand-300">{forwardTaskTarget?.assignee?.fullName || 'Current user'}</strong>
              </p>
            </div>

            <Select
              label="Select Colleague to Take Over"
              required
              value={forwardToUserId}
              onChange={(e) => setForwardToUserId(e.target.value)}
              options={[
                { label: 'Choose team member...', value: '' },
                ...usersList
                  .filter((u) => u.role !== 'ADMIN' && !u.isSuperAdmin && u.id !== forwardTaskTarget?.assigneeId)
                  .map((u) => ({
                    label: `${u.fullName}${u.userCode ? ` (${u.userCode})` : ''}`,
                    value: u.id,
                  })),
              ]}
            />

            <Textarea
              label="Handoff Reason / Note (Optional)"
              rows={3}
              value={forwardReason}
              onChange={(e) => setForwardReason(e.target.value)}
              placeholder="e.g. Currently occupied with urgent tasks; transferring for quick completion..."
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-4 mt-4 border-t border-slate-800">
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
              Confirm Forward
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Task Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create & Assign Task"
        description="Configure instructions, priority, project association, and assign to a team member"
      >
        <form onSubmit={handleCreateTask} className="flex flex-col">
          <div className="space-y-4 max-h-[68dvh] overflow-y-auto pr-1">
            <Input
            label="Task Title"
            required
            autoComplete="off"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Implement Argon2 password hashing verification"
          />

          <Textarea
            label="Description & Instructions"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed instructions, requirements, and acceptance criteria..."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Associated Project"
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              options={[
                { label: 'None (Standalone Task)', value: '' },
                ...projectsList.map((p) => ({ label: p.name, value: p.id })),
              ]}
            />

            <Select
              label="Assignee"
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              options={[
                { label: 'Unassigned', value: '' },
                ...usersList
                  .filter((u) => !u.isSuperAdmin)
                  .map((u) => ({
                    label: `${u.fullName}${u.userCode ? ` (${u.userCode})` : ''}`,
                    value: u.id,
                    badge:
                      u.role === 'ADMIN' ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/30">
                          Admin
                        </span>
                      ) : u.isSupervisor ? (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                          Supervisor
                        </span>
                      ) : undefined,
                  })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Select
              label="Priority Level"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={[
                { label: 'Low', value: 'LOW' },
                { label: 'Medium', value: 'MEDIUM' },
                { label: 'High', value: 'HIGH' },
                { label: 'Urgent', value: 'URGENT' },
              ]}
            />

            <DatePicker
              label="Due Date"
              value={dueDate}
              onChange={(val) => {
                setDueDate(val);
                if (!val) setDueTime('');
              }}
            />

            <TimePicker
              label="Due Time"
              value={dueTime}
              onChange={setDueTime}
              disabled={!dueDate}
              clearable
              placeholder="Select time..."
            />
          </div>

          {/* Checklist items */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Checklist Items
              </label>
              <button
                type="button"
                onClick={handleAddChecklistField}
                className="px-2.5 py-1 rounded-lg bg-[#EAF4FC] hover:bg-[#D4E8FF] text-[#052659] border border-[#7DA0CA]/50 dark:bg-brand-500/15 dark:hover:bg-brand-500/25 dark:text-brand-300 dark:border-brand-500/30 text-xs font-semibold transition cursor-pointer"
              >
                + Add Item
              </button>
            </div>
            {checklists.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => handleChecklistChange(idx, e.target.value)}
                  placeholder={`Step ${idx + 1}...`}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
                {checklists.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveChecklistField(idx)}
                    className="p-1.5 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-4 mt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              className="w-full sm:w-auto justify-center"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={creating}
              className="w-full sm:w-auto justify-center"
            >
              Create Task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Task Confirmation Modal (Creator only) */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleting && setIsDeleteModalOpen(false)}
        title="Delete Task"
        description="Are you sure you want to permanently delete this task? This action cannot be undone."
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl text-rose-800 dark:text-rose-200 text-xs leading-relaxed flex items-start gap-2.5">
            <Trash2 className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-semibold text-rose-900 dark:text-rose-100">Permanent Action</p>
              <p className="mt-0.5 text-rose-700 dark:text-rose-300/90 break-words">
                Deleting &ldquo;{taskToDelete?.title}&rdquo; will remove all associated checklist items, activities, reports, and comments.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-2 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              disabled={deleting}
              onClick={() => setIsDeleteModalOpen(false)}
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
              className="w-full sm:w-auto justify-center bg-rose-600 hover:bg-rose-500 text-white font-semibold"
            >
              Yes, Delete Task
            </Button>
          </div>
        </div>
      </Modal>

        </>
      )}
    </div>
  );
}
