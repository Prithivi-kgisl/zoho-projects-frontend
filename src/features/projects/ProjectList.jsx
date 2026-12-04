import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { ClassificationFilterBar } from '../../components/common/ClassificationFilterBar';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { ProjectFormModal } from './ProjectFormModal';
import {
  canManageProject,
  canDeleteProject as canDeleteProjectHelper,
} from '../../utils/projectPermissions';
import {
  FolderKanban,
  Search,
  Plus,
  Download,
  CheckCircle2,
  Bug,
  Archive,
  RotateCcw,
  Trash2,
  Edit2
} from 'lucide-react';

export const ProjectList = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const canEditProject = (proj) => canManageProject(currentUser, proj);
  const canDeleteProj = (proj) => canDeleteProjectHelper(currentUser, proj);

  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 });

  // Filters
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'my', 'archived'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [clsFilters, setClsFilters] = useState({ practiceGroupCode: '', functionCode: '', programCode: '' });

  // Create / Edit Project Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  const fetchProjects = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (priorityFilter) params.append('priority', priorityFilter);
      if (clsFilters.practiceGroupCode) params.append('practiceGroupCode', clsFilters.practiceGroupCode);
      if (clsFilters.functionCode) params.append('functionCode', clsFilters.functionCode);
      if (clsFilters.programCode) params.append('programCode', clsFilters.programCode);
      if (activeTab === 'archived') {
        params.append('archived', 'true');
      } else if (activeTab === 'my') {
        params.append('myProjects', 'true');
      }

      const res = await api.get(`/projects?${params.toString()}`);
      setProjects(res.data || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [activeTab, search, statusFilter, priorityFilter, clsFilters]);

  useEffect(() => {
    fetchProjects();
  }, [activeTab, search, statusFilter, priorityFilter, clsFilters, pagination.page, pagination.limit]);

  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (statusFilter) params.append('status', statusFilter);
      if (priorityFilter) params.append('priority', priorityFilter);
      if (clsFilters.practiceGroupCode) params.append('practiceGroupCode', clsFilters.practiceGroupCode);
      if (clsFilters.functionCode) params.append('functionCode', clsFilters.functionCode);
      if (clsFilters.programCode) params.append('programCode', clsFilters.programCode);
      if (activeTab === 'archived') params.append('archived', 'true');
      const res = await api.get(`/projects/export-excel?${params.toString()}`, { responseType: 'blob' });
      const blob = res instanceof Blob ? res : new Blob([res?.data || res]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ProjectHub_Projects_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export projects.');
    }
  };

  const handleOpenCreate = () => {
    setEditingProject(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (proj, e) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingProject(proj);
    setIsModalOpen(true);
  };

  const handleToggleArchive = async (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const res = await api.patch(`/projects/${id}/archive`);
      toast.success(res.message || 'Project archive status updated.');
      window.dispatchEvent(new CustomEvent('projecthub:project-updated'));
      await fetchProjects();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Action failed');
    }
  };

  const handleDeleteProject = async (id, name, e) => {
    e.preventDefault();
    e.stopPropagation();
    const confirmed = await confirmDialog({
      title: 'Delete Project',
      message: `Are you sure you want to permanently delete project "${name}" and all its tasks?`,
      confirmText: 'Delete Project',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/projects/${id}`);
      notify.success(`Project "${name}" deleted.`);
      window.dispatchEvent(new CustomEvent('projecthub:project-updated'));
      await fetchProjects();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Projects Portfolio</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized hub for monitoring company-wide milestones, tasks, team allocation, and progress.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button icon={Download} variant="secondary" size="sm" onClick={handleExportExcel}>
            Export Excel
          </Button>
          <Button icon={Plus} size="sm" data-testid="new-project-btn" onClick={handleOpenCreate}>
            New Project
          </Button>
        </div>
      </div>

      {/* Tabs & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        {/* Tab Buttons */}
        <div className="inline-flex rounded-md p-1 bg-slate-200/70 border border-slate-200">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
              activeTab === 'all' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Projects
          </button>
          <button
            onClick={() => setActiveTab('my')}
            className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
              activeTab === 'my' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Projects
          </button>
          <button
            onClick={() => setActiveTab('archived')}
            className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
              activeTab === 'archived' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Archived
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search key, name, codes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none w-48 sm:w-52"
            />
          </div>

          <ClassificationFilterBar
            practiceGroupCode={clsFilters.practiceGroupCode}
            functionCode={clsFilters.functionCode}
            programCode={clsFilters.programCode}
            onChange={(next) => setClsFilters(next)}
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none"
          >
            <option value="">Status</option>
            <option value="Active">Active</option>
            <option value="Planning">Planning</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
          </select>
        </div>
      </div>

      {/* Projects List / Grid */}
      {isLoading ? (
        <LoadingSpinner text="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="No projects match your current filters."
          actionLabel="Create First Project"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((proj) => (
            <div
              key={proj._id}
              data-testid={`project-card-${proj.key}`}
              className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm hover:border-brand-400 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {proj.key}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <PriorityBadge priority={proj.priority} />
                    <StatusBadge status={proj.status} />
                  </div>
                </div>

                <Link
                  to={`/projects/${proj._id}`}
                  className="font-bold text-slate-800 text-sm hover:text-brand-600 block transition-colors"
                >
                  {proj.key} · {proj.name}
                </Link>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                  <span className="text-slate-400">Client:</span>
                  <span className="font-medium text-slate-700 truncate">{proj.clientName || '—'}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 mt-1">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-[160px]">
                    {proj.practiceGroup?.code ? `${proj.practiceGroup.code} – ${proj.practiceGroup.name}` : '—'}
                  </span>
                  <span className="text-slate-300">›</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-[180px]">
                    {proj.program?.code ? `${proj.program.code} – ${proj.program.name}` : '—'}
                  </span>
                </div>

                <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px]">
                  {proj.description || 'Enterprise project workspace.'}
                </p>

                {/* Progress Bar */}
                <div className="mt-4 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Task Progress</span>
                    <span className="font-semibold text-slate-700">{proj.progress}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all ${
                        proj.progress === 100 ? 'bg-emerald-500' : 'bg-brand-600'
                      }`}
                      style={{ width: `${proj.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Card Footer */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                    {proj.completedTasks}/{proj.totalTasks}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Bug className="w-3.5 h-3.5 text-rose-500" />
                    {proj.bugCount}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {canEditProject(proj) && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => handleOpenEdit(proj, e)}
                        className="p-1.5 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        title="Edit project"
                        aria-label="Edit project"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleArchive(proj._id, e)}
                        className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        title={proj.isArchived ? 'Restore' : 'Archive'}
                        aria-label={proj.isArchived ? 'Restore' : 'Archive'}
                      >
                        {proj.isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                      </button>
                    </>
                  )}
                  {canDeleteProj(proj) && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteProject(proj._id, proj.name, e)}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete project"
                      aria-label="Delete project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      <Pagination
        page={pagination.page}
        limit={pagination.limit}
        total={pagination.total}
        pages={pagination.pages}
        limitOptions={[9, 12, 18, 24, 48]}
        onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
        onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
        isLoading={isLoading}
      />

      {/* Shared Create / Edit Project Modal */}
      <ProjectFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProject(null);
        }}
        project={editingProject}
        onSuccess={fetchProjects}
      />
    </div>
  );
};
