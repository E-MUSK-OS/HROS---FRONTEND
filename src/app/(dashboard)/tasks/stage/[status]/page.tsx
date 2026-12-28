'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { TaskCard } from '@/components/tasks/TaskCard';
import { ArrowLeft, CheckSquare, Search, Forward, Trash2 } from 'lucide-react';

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
  const [priorityFilter, setPriorityFilter] = useState('');
  const [projectIdFilter, setProjectIdFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Reference data
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);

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

  const fetchStageTasks = async (silent = false) => {
    if (!stageMeta) {
      setLoading(false);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const mapTbStatus = (s: string): string => {
        if (s === 'COMPLETED') return 'COMPLETED';
        if (s === 'REVIEW') return 'IN_REVIEW';
        if (s === 'IN_PROGRESS' || s === 'REASSIGNED') return 'IN_PROGRESS';
        return 'TODO';
      };

      const [res, tbList] = await Promise.all([
        api.tasks.list({
          status: stageMeta.apiStatus,
          search: search || undefined,
          priority: priorityFilter || undefined,
          projectId: projectIdFilter || undefined,
        }),
        isAdmin
          ? api.taskBoard.list({ tab: 'all', priority: priorityFilter || undefined, q: search || undefined }).catch(() => [])
          : Promise.all([
              api.taskBoard.list({ tab: 'assigned', priority: priorityFilter || undefined, q: search || undefined }).catch(() => []),
              api.taskBoard.list({ tab: 'created', priority: priorityFilter || undefined, q: search || undefined }).catch(() => []),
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
          const isSelfAssignedGroup = tbTask.assignerId === groupAssigneeId;
          const itemStatuses = groupItems.map((it) => {
            const rawSt = it.status || (it.isCompleted ? 'COMPLETED' : 'TO_DO');
            if (rawSt === 'COMPLETED' && !isSelfAssignedGroup && !it.approvedAt) return 'REVIEW';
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

      const combined = [...tbMappedCards, ...(res.tasks || [])];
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
    fetchStageTasks();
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
            <Link
              href="/tasks"
              aria-label="Back to Task Operations"
              title="Back to Task Operations"
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-[#7DA0CA]/50 dark:border-slate-700 bg-white/90 dark:bg-slate-800/80 !text-[#052659] dark:!text-slate-200 hover:bg-[#EAF4FC] dark:hover:bg-slate-700 hover:!text-[#021024] dark:hover:!text-white hover:border-[#052659]/50 dark:hover:border-slate-500 transition shadow-xs shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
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
        <form onSubmit={handleSearch} className="flex-1 min-w-0 relative">
          <Input
            placeholder={`Search ${stageMeta.label.toLowerCase()} tasks...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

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
            size="sm"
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
          <div className="max-h-[580px] overflow-y-auto px-0.5 py-1 pb-2 pr-1.5">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-fr items-stretch">
              {tasks
                .filter((t) => {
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
                })
                .map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  currentUserId={user?.id}
                  isAdmin={isAdmin}
                  className="h-full"
                  onClick={() =>
                    router.push(t.isTaskBoardItem ? `/task-board/${t.taskBoardId}` : `/tasks/${t.id}`)
                  }
                  onStart={handleStartTask}
                  onUndoStart={handleUndoStart}
                  onForward={handleOpenForwardModal}
                  onDelete={(task) => {
                    setTaskToDelete(task);
                    setIsDeleteModalOpen(true);
                  }}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          </div>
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

