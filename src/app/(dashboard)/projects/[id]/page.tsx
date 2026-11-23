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
import { useToast } from '@/components/ui/Toast';
import { formatDate, getInitials } from '@/lib/utils';
import Link from 'next/link';
import {
  FolderKanban,
  Calendar,
  CheckSquare,
  Users,
  MessageSquare,
  ArrowLeft,
  Plus,
  UserCheck,
  UserPlus,
} from 'lucide-react';

export default function ProjectDetailsPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Manage Members modal
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [savingMembers, setSavingMembers] = useState(false);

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
      setAllUsers(usersRes.users);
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
      {/* Top back navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/80 transition-all group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5 text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white" />
          <span>Back to Projects</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/chat">
            <Button variant="outline" size="sm" icon={<MessageSquare className="w-4 h-4" />}>
              Open Project Chat
            </Button>
          </Link>
          {isAdmin && (
            <Button variant="secondary" size="sm" onClick={openMemberModal} icon={<Users className="w-4 h-4" />}>
              Manage Team
            </Button>
          )}
        </div>
      </div>

      {/* Overview Card */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-black text-white tracking-tight">{project.name}</h2>
              <StatusBadge status={project.status} />
            </div>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-3xl">
              {project.description || 'No description provided.'}
            </p>
          </div>

          <div className="flex sm:flex-col items-end gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-500" />
              Deadline: <strong className="text-white">{formatDate(project.targetEndDate)}</strong>
            </span>
            <span>Started: {formatDate(project.startDate)}</span>
          </div>
        </div>

        {/* Progress calculation */}
        <div className="pt-4 border-t border-slate-800 space-y-2">
          <div className="flex justify-between text-xs font-semibold">
            <span className="text-slate-400">Overall Milestone Progress</span>
            <span className="text-brand-300">
              {project.progress}% ({project.completedTasks} / {project.totalTasks} tasks completed)
            </span>
          </div>
          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-brand-500 h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${project.progress}%` }}
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project Tasks */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-brand-400" />
              Project Tasks ({project.tasks?.length || 0})
            </h3>
            {isAdmin && (
              <Link href="/tasks">
                <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />}>
                  Assign Task
                </Button>
              </Link>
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
                  onClick={() => router.push(`/tasks/${task.id}`)}
                  className="p-4 flex items-center justify-between gap-4 cursor-pointer hover:border-brand-500/50 transition"
                >
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/tasks/${task.id}`}
                      className="text-sm font-semibold text-white hover:text-brand-300 transition truncate block"
                    >
                      {task.title}
                    </Link>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                      <span>Due {formatDate(task.dueDate)}</span>
                      <span>•</span>
                      <span>
                        Assignee: {task.assignee?.fullName || 'Unassigned'}
                        {task.assignee?.userCode ? ` (${task.assignee.userCode})` : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Project Members Column */}
        <div className="lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-brand-400" />
              Assigned Team ({project.members?.length || 0})
            </h3>
          </div>

          <Card className="space-y-3">
            {project.members?.map((m: any) => (
              <div key={m.id} className="flex items-center gap-3 p-2 rounded-xl bg-slate-950/40">
                {m.user?.avatarUrl ? (
                  <img src={m.user.avatarUrl} alt={m.user.fullName} className="w-8 h-8 rounded-lg object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-brand-600 text-brand-text flex items-center justify-center text-xs font-bold shadow-sm">
                    {getInitials(m.user?.fullName || 'HR')}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate">{m.user?.fullName}</p>
                  <p className="text-[10px] text-slate-400 truncate">{m.user?.jobTitle || m.role}</p>
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>

      {/* Manage Members Modal */}
      <Modal
        isOpen={isMemberModalOpen}
        onClose={() => setIsMemberModalOpen(false)}
        title="Project Team Members"
        description="Select employees permitted to access and work on this project"
      >
        <div className="space-y-4">
          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {allUsers.map((u) => {
              const isSelected = selectedUserIds.includes(u.id);
              return (
                <div
                  key={u.id}
                  onClick={() => handleToggleMember(u.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                    isSelected
                      ? 'bg-brand-950/50 border-brand-500/50 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-200">
                      {getInitials(u.fullName)}
                    </div>
                    <div>
                      <p className="text-xs font-semibold">{u.fullName}</p>
                      <p className="text-[10px] text-slate-400">{u.jobTitle || u.department || u.email}</p>
                    </div>
                  </div>
                  {isSelected && <UserCheck className="w-4 h-4 text-brand-400" />}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveMembers} isLoading={savingMembers}>
              Save Team Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
