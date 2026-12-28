'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge, PriorityBadge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { CreateTaskBoardModal } from '@/components/task-board/CreateTaskBoardModal';
import { useToast } from '@/components/ui/Toast';
import { formatDate, getInitials } from '@/lib/utils';
import Link from 'next/link';
import {
  FolderKanban,
  Calendar,
  CheckSquare,
  Users,
  ArrowLeft,
  Plus,
  UserCheck,
  UserPlus,
} from 'lucide-react';

export default function ProjectDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { user, isAdmin, isSupervisor } = useAuth();
  const isDeptSupervisor = !isAdmin && isSupervisor;
  const userDeptLower = (user?.department || '').trim().toLowerCase();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Manage Members modal
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [isAssignTaskOpen, setIsAssignTaskOpen] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [savingMembers, setSavingMembers] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchProjectDetails = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.projects.get(id);
      setProject(res.project);
      setSelectedUserIds((res.project.members || []).map((m: any) => m.userId));
    } catch (err: any) {
      toastError(err.message || 'Failed to load project details');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProjectDetails();
    }
  }, [id]);

  // Real-time live update for this project
  useEffect(() => {
    if (!socket || !id) return;

    const handleProjectUpdated = (data: any) => {
      if (!data || data.id === id) {
        fetchProjectDetails(true);
      }
    };

    socket.on('project:updated', handleProjectUpdated);

    return () => {
      socket.off('project:updated', handleProjectUpdated);
    };
  }, [socket, id]);

  const openMemberModal = async () => {
    try {
      const usersRes = await api.users.selectList();
      const filteredUsers = isDeptSupervisor
        ? (usersRes.users || []).filter(
            (u: any) => (u.department || '').trim().toLowerCase() === userDeptLower
          )
        : (usersRes.users || []);
      setAllUsers(filteredUsers);
      setIsMemberModalOpen(true);
    } catch {
      toastError('Failed to load user list');
    }
  };

  const handleToggleMember = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((u) => u !== userId) : [...prev, userId]
    );
  };

  const handleSaveMembers = async () => {
    try {
      setSavingMembers(true);
      await api.projects.updateMembers(id, selectedUserIds);
      success('Project members updated successfully');
      setIsMemberModalOpen(false);
      fetchProjectDetails();
    } catch (err: any) {
      toastError(err.message || 'Failed to update members');
    } finally {
      setSavingMembers(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!newStatus || newStatus === project?.status) return;
    try {
      setUpdatingStatus(true);
      await api.projects.update(id, { status: newStatus });
      setProject((prev: any) => (prev ? { ...prev, status: newStatus } : prev));
      success(`Project status updated to ${newStatus.replace('_', ' ')}`);
    } catch (err: any) {
      toastError(err.message || 'Failed to update project status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 bg-slate-900 rounded-xl animate-pulse" />
        <div className="h-48 bg-slate-900 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-16">
        <h3 className="text-lg font-bold text-white">Project not found</h3>
        <Link href="/projects" className="text-sm text-brand-400 hover:underline mt-2 inline-block">
          Return to Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2">
        {(isAdmin || (isSupervisor && (project.creatorId === user?.id || project.ownerId === user?.id))) && (
          <div className="w-full sm:w-44">
            <Select
              size="sm"
              value={project.status}
              disabled={updatingStatus}
              onChange={(e) => handleStatusChange(e.target.value)}
              options={[
                { label: 'Active', value: 'ACTIVE' },
                { label: 'On Hold', value: 'ON_HOLD' },
                { label: 'Completed', value: 'COMPLETED' },
              ]}
            />
          </div>
        )}
        {(isAdmin || (isSupervisor && (project.creatorId === user?.id || project.ownerId === user?.id))) && (
          <Button
            variant="secondary"
            size="sm"
            onClick={openMemberModal}
            icon={<Users className="w-4 h-4" />}
            className="w-full sm:w-auto justify-center"
          >
            Manage Team
          </Button>
        )}
      </div>

      {/* Overview Card */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0">
              <Link
                href="/projects"
                title="Back to Projects"
                aria-label="Back to Projects"
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 bg-[#EAF4FC]/70 dark:bg-slate-850 border border-[#7DA0CA]/40 dark:border-slate-700/70 text-[#052659] dark:text-[#C1E8FF] hover:border-[#2563EB]/60 hover:bg-[#EAF4FC] dark:hover:bg-slate-800 transition-all group"
              >
                <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              </Link>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight break-words min-w-0">
                {project.name}
              </h2>
              <div className="shrink-0">
                <StatusBadge status={project.status} />
              </div>
            </div>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-3xl break-words">
              {project.description || 'No description provided.'}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-x-4 gap-y-1.5 text-xs text-[#1E4D7B] dark:text-slate-400 shrink-0">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#5483B3] dark:text-slate-500 shrink-0" />
              <span>Deadline:</span>
              <strong className="text-[#021024] dark:text-white font-bold">
                {project.targetEndDate ? formatDate(project.targetEndDate) : 'Not set'}
              </strong>
            </span>
            <span>Started: {formatDate(project.startDate)}</span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Project Tasks */}
        <div className="xl:col-span-2 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-brand-400 shrink-0" />
              Project Tasks ({project.tasks?.length || 0})
            </h3>
            {(isAdmin || (isSupervisor && (project.creatorId === user?.id || project.ownerId === user?.id))) && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => router.push(`/task-board/create?projectId=${id}`)}
                icon={<Plus className="w-3.5 h-3.5" />}
                className="w-full sm:w-auto justify-center"
              >
                Assign Task
              </Button>
            )}
          </div>

          {(!project.tasks || project.tasks.length === 0) ? (
            <Card className="text-center py-10">
              <p className="text-sm text-slate-400">No tasks created under this project yet.</p>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {project.tasks.map((task: any) => (
                <Card
                  key={task.id}
                  hoverEffect
                  onClick={() => router.push(task.isTaskBoard ? `/task-board/${task.id}` : `/tasks/${task.id}`)}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:border-brand-500/50 transition min-w-0"
                >
                  <div className="flex-1 min-w-0">
                    <Link
                      href={task.isTaskBoard ? `/task-board/${task.id}` : `/tasks/${task.id}`}
                      onClick={(e) => e.stopPropagation()}
                      title={task.title}
                      className="text-sm font-semibold text-[#021024] dark:text-white hover:text-brand-500 dark:hover:text-brand-300 transition truncate block"
                    >
                      {task.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-xs text-[#1E4D7B] dark:text-slate-400">
                      <span className="whitespace-nowrap">Due: {formatDate(task.dueDate)}</span>
                      <span className="hidden sm:inline">•</span>
                      <span className="truncate max-w-full">
                        Assignee: {task.assignee?.fullName || 'Unassigned'}
                        {task.assignee?.userCode ? ` (${task.assignee.userCode})` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Project Members Column */}
        {(() => {
          const workingMembersMap = new Map<string, { id: string; fullName: string; avatarUrl?: string; roleLabel: string }>();

          (project.members || []).forEach((m: any) => {
            const isOwnerOrCreator =
              m.userId === project.creatorId ||
              m.userId === project.ownerId ||
              m.role === 'OWNER';
            if (!isOwnerOrCreator && m.user) {
              workingMembersMap.set(m.user.id, {
                id: m.user.id,
                fullName: m.user.fullName,
                avatarUrl: m.user.avatarUrl,
                roleLabel: m.user.jobTitle || m.role || 'Team Member',
              });
            }
          });

          (project.tasks || []).forEach((t: any) => {
            if (t.assignee && t.assignee.id && !workingMembersMap.has(t.assignee.id)) {
              workingMembersMap.set(t.assignee.id, {
                id: t.assignee.id,
                fullName: t.assignee.fullName,
                avatarUrl: t.assignee.avatarUrl,
                roleLabel: t.assignee.jobTitle || 'Task Assignee',
              });
            }
          });

          const assignedTeam = Array.from(workingMembersMap.values());

          return (
            <div className="xl:col-span-1 space-y-4 min-w-0">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand-400 shrink-0" />
                  Assigned Team ({assignedTeam.length})
                </h3>
              </div>

              <Card className="space-y-3">
                {assignedTeam.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">
                    No team members working on this project yet.
                  </p>
                ) : (
                  assignedTeam.map((member) => (
                    <div key={member.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-950/40 border border-slate-800/60 min-w-0">
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt={member.fullName} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-brand-600 text-brand-text flex items-center justify-center text-xs font-bold shadow-sm shrink-0">
                          {getInitials(member.fullName || 'HR')}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate">{member.fullName}</p>
                        <p className="text-[10px] text-slate-400 truncate">{member.roleLabel}</p>
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          );
        })()}
      </div>

      {/* Manage Members Modal */}
      <Modal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        title="Project Team Members"
        description="Select employees permitted to access and work on this project"
      >
        <div className="space-y-4">
          <div className="max-h-[55dvh] overflow-y-auto space-y-2 pr-1">
            {allUsers.map((u) => {
              const isSelected = selectedUserIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  onClick={() => handleToggleMember(u.id)}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition min-w-0 ${
                    isSelected
                      ? 'bg-[#EAF4FC] dark:bg-brand-950/50 border-[#2563EB]/60 dark:border-brand-500/50 text-[#021024] dark:text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                      {getInitials(u.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate">{u.fullName}</p>
                      <p className="text-[10px] text-slate-400 truncate">{u.jobTitle || u.department || u.email}</p>
                    </div>
                  </div>
                  {isSelected && <UserCheck className="w-4 h-4 text-[#2563EB] dark:text-brand-400 shrink-0" />}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsMemberModalOpen(false)}
              className="w-full sm:w-auto justify-center"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSaveMembers}
              isLoading={savingMembers}
              className="w-full sm:w-auto justify-center"
            >
              Save Team Changes
            </Button>
          </div>
        </div>
      </Modal>
      <CreateTaskBoardModal
        isOpen={isAssignTaskOpen}
        onClose={() => setIsAssignTaskOpen(false)}
        defaultProjectId={id}
        onCreated={fetchProjectDetails}
      />
    </div>
  );
}
