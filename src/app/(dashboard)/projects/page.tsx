'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/context/SocketContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Textarea, Select } from '@/components/ui/Input';
import { DatePicker } from '@/components/ui/DatePicker';
import { Modal } from '@/components/ui/Modal';
import { StatusBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { formatDate } from '@/lib/utils';
import Link from 'next/link';
import {
  FolderKanban,
  Plus,
  Search,
  Calendar,
  CheckCircle2,
  Users,
  ArrowRight,
  Filter,
} from 'lucide-react';

export default function ProjectsPage() {
  const { isAdmin } = useAuth();
  const { socket } = useSocket();
  const { success, error: toastError } = useToast();

  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Create Project Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('PLANNING');
  const [startDate, setStartDate] = useState('');
  const [targetEndDate, setTargetEndDate] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchProjects = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.projects.list({
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setProjects(res.projects);
    } catch (err: any) {
      toastError(err.message || 'Failed to load projects');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [statusFilter]);

  // Real-time live updates for projects
  useEffect(() => {
    if (!socket) return;

    const handleLiveProjectsUpdate = () => {
      fetchProjects(true);
    };

    socket.on('project:created', handleLiveProjectsUpdate);
    socket.on('project:updated', handleLiveProjectsUpdate);
    socket.on('project:deleted', handleLiveProjectsUpdate);

    return () => {
      socket.off('project:created', handleLiveProjectsUpdate);
      socket.off('project:updated', handleLiveProjectsUpdate);
      socket.off('project:deleted', handleLiveProjectsUpdate);
    };
  }, [socket, search, statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProjects();
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setCreating(true);
      await api.projects.create({
        name,
        description,
        status,
        startDate: startDate || null,
        targetEndDate: targetEndDate || null,
      });
      success('Project created successfully!');
      setIsModalOpen(false);
      setName('');
      setDescription('');
      setStatus('PLANNING');
      setStartDate('');
      setTargetEndDate('');
      fetchProjects();
    } catch (err: any) {
      toastError(err.message || 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-brand-400" />
            Projects & Initiatives
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Track workspace initiatives, progress milestones, and project teams
          </p>
        </div>

        {isAdmin && (
          <Button
            variant="primary"
            onClick={() => setIsModalOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            Create Project
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Input
            placeholder="Search projects by title or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            icon={<Search className="w-4 h-4" />}
          />
        </form>

        <div className="sm:w-48">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { label: 'All Statuses', value: '' },
              { label: 'Planning', value: 'PLANNING' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'On Hold', value: 'ON_HOLD' },
              { label: 'Completed', value: 'COMPLETED' },
              { label: 'Archived', value: 'ARCHIVED' },
            ]}
          />
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 bg-slate-900/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="text-center py-16 bg-slate-900/40 border border-slate-800 rounded-2xl p-8">
          <FolderKanban className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No projects found</h3>
          <p className="text-xs text-slate-400 mt-1">
            {search || statusFilter ? 'Try clearing filters to see more results.' : 'No projects have been initialized yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`} className="block group h-full">
              <Card hoverEffect className="flex flex-col justify-between h-full cursor-pointer">
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <h3 className="text-base font-bold text-white tracking-tight line-clamp-1 group-hover:text-brand-400 transition-colors">{p.name}</h3>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-4">
                    {p.description || 'No description provided.'}
                  </p>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 mb-4">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="text-slate-400">Progress</span>
                      <span className="text-brand-300">{p.progress}%</span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-brand-500 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      {p.assignedTeamCount ?? p.members?.length ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {formatDate(p.targetEndDate)}
                    </span>
                  </div>

                  <span className="text-brand-400 group-hover:text-brand-300 font-semibold inline-flex items-center gap-1 transition-colors">
                    View <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create New Project"
        description="Initialize a new project and configure target timelines"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <Input
            label="Project Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Q4 Infrastructure Modernization"
          />

          <Textarea
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Outline goals, deliverables, and scope..."
          />

          <Select
            label="Initial Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { label: 'Planning', value: 'PLANNING' },
              { label: 'Active', value: 'ACTIVE' },
              { label: 'On Hold', value: 'ON_HOLD' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <DatePicker
              label="Start Date"
              value={startDate}
              onChange={setStartDate}
            />
            <DatePicker
              label="Target Deadline"
              value={targetEndDate}
              min={startDate}
              onChange={setTargetEndDate}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={creating}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
