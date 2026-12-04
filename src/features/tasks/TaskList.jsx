import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Drawer } from '../../components/common/Drawer';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { ClassificationFilterBar } from '../../components/common/ClassificationFilterBar';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { canManageTask } from '../../utils/projectPermissions';
import {
  CheckSquare,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  Clock,
  User,
  ListTodo,
  Calendar,
  Trash2,
  Edit2,
  Eye,
  ChevronRight,
  ChevronDown,
  Lock,
  Link as LinkIcon,
} from 'lucide-react';

export const TaskList = ({ initialProjectId = '' }) => {
  const currentUser = useSelector((state) => state.auth.user);
  const [searchParams] = useSearchParams();
  const canManageTasks = canManageTask(currentUser);

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [modalSubprojects, setModalSubprojects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Filters
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [clsFilters, setClsFilters] = useState({ practiceGroupCode: '', functionCode: '', programCode: '', subprojectId: '' });
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [myTasksOnly, setMyTasksOnly] = useState(false);

  // Sync URL ?search= from global navbar search
  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null && q !== search) {
      setSearch(q);
    }
  }, [searchParams]);

  // Subtasks expanded state set (persists across refreshes)
  const [expandedTaskIds, setExpandedTaskIds] = useState(new Set());
  const [inlineSubtaskInputs, setInlineSubtaskInputs] = useState({});
  const [savingSubtaskId, setSavingSubtaskId] = useState(null);
  const [inlineSubtaskErrors, setInlineSubtaskErrors] = useState({});

  // Modals / Drawers
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);

  // Subtask Edit Modal
  const [editingSubtask, setEditingSubtask] = useState(null); // { parentTaskId, subtask }
  const [subtaskForm, setSubtaskForm] = useState({ title: '', assigneeId: '', priority: 'Medium', status: 'Open', dueDate: '' });
  const [subtaskSaving, setSubtaskSaving] = useState(false);

  // Form State for Create / Edit
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    projectId: initialProjectId,
    subprojectId: '',
    assigneeId: '',
    priority: 'Medium',
    status: 'Open',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    estimatedHours: 8,
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!formData.projectId) {
      setModalSubprojects([]);
      return;
    }
    api
      .get(`/subprojects?projectId=${formData.projectId}&status=Active`)
      .then((res) => setModalSubprojects(res.data || []))
      .catch(() => setModalSubprojects([]));
  }, [formData.projectId]);

  const fetchTasks = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (search) params.append('search', search);
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (clsFilters.practiceGroupCode) params.append('practiceGroupCode', clsFilters.practiceGroupCode);
      if (clsFilters.functionCode) params.append('functionCode', clsFilters.functionCode);
      if (clsFilters.programCode) params.append('programCode', clsFilters.programCode);
      if (clsFilters.subprojectId) params.append('subprojectId', clsFilters.subprojectId);
      if (statusFilter) params.append('status', statusFilter);
      if (priorityFilter) params.append('priority', priorityFilter);
      if (myTasksOnly) params.append('myTasks', 'true');

      const res = await api.get(`/tasks?${params.toString()}`);
      const fetchedTasks = res.data || [];
      setTasks(fetchedTasks);

      // If search matches subtasks, auto-expand those parent tasks
      if (search.trim()) {
        const lowerSearch = search.toLowerCase();
        setExpandedTaskIds((prev) => {
          const next = new Set(prev);
          fetchedTasks.forEach((t) => {
            const hasMatchingSubtask = (t.subtasks || []).some((s) =>
              s.title.toLowerCase().includes(lowerSearch)
            );
            if (hasMatchingSubtask) {
              next.add(t._id);
            }
          });
          return next;
        });
      }

      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMeta = async () => {
    try {
      const [projRes, userRes] = await Promise.all([
        api.get('/projects?archived=false'),
        api.get('/users?limit=100'),
      ]);
      setProjects(projRes.data || []);
      setUsers(userRes.data || []);
      if (!formData.projectId && projRes.data?.length > 0) {
        setFormData((prev) => ({ ...prev, projectId: projRes.data[0]._id }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchMeta();
  }, []);

  useEffect(() => {
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [selectedProjectId, clsFilters, statusFilter, priorityFilter, myTasksOnly, search]);

  useEffect(() => {
    fetchTasks();
  }, [selectedProjectId, clsFilters, statusFilter, priorityFilter, myTasksOnly, search, pagination.page, pagination.limit]);

  const toggleExpandTask = (taskId) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

  const openCreateTaskModal = () => {
    setEditingTask(null);
    const blank = {
      title: '',
      description: '',
      projectId: selectedProjectId || (projects[0]?._id || ''),
      subprojectId: clsFilters.subprojectId || '',
      assigneeId: '',
      priority: 'Medium',
      status: 'Open',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      estimatedHours: 8,
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setFormError('');
    setIsCreateModalOpen(true);
  };

  const openEditTaskModal = (task, e) => {
    if (e) e.stopPropagation();
    setEditingTask(task);
    const filled = {
      title: task.title || '',
      description: task.description || '',
      projectId: task.projectId?._id || task.projectId || '',
      subprojectId: task.subprojectId?._id || task.subprojectId || '',
      assigneeId: task.assigneeId?._id || task.assigneeId || '',
      priority: task.priority || 'Medium',
      status: task.status || 'Open',
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
      estimatedHours: task.estimatedHours ?? 0,
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setFormError('');
    setIsCreateModalOpen(true);
  };

  const handleSaveTask = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      if (editingTask) {
        const payload = {
          title: formData.title.trim(),
          description: formData.description,
          subprojectId: formData.subprojectId || null,
          assigneeId: formData.assigneeId || null,
          priority: formData.priority,
          status: formData.status,
          dueDate: formData.dueDate,
          estimatedHours: Number(formData.estimatedHours) || 0,
        };
        await api.put(`/tasks/${editingTask._id}`, payload);
        toast.success('Task updated successfully.');
      } else {
        await api.post('/tasks', formData);
        toast.success('Task created successfully.');
      }
      setIsCreateModalOpen(false);
      setEditingTask(null);
      await fetchTasks();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setFormLoading(false);
    }
  };

  const openEditSubtaskModal = (parentTaskId, sub, e) => {
    if (e) e.stopPropagation();
    setEditingSubtask({ parentTaskId, subtask: sub });
    setSubtaskForm({
      title: sub.title || '',
      assigneeId: sub.assigneeId?._id || sub.assigneeId || '',
      priority: sub.priority || 'Medium',
      status: sub.status || (sub.isCompleted ? 'Completed' : 'Open'),
      dueDate: sub.dueDate ? new Date(sub.dueDate).toISOString().split('T')[0] : '',
    });
  };

  const handleSaveSubtask = async (e) => {
    e.preventDefault();
    if (!editingSubtask || !subtaskForm.title.trim()) return;
    setSubtaskSaving(true);
    try {
      const { parentTaskId, subtask } = editingSubtask;
      const res = await api.put(`/tasks/${parentTaskId}/subtasks/${subtask._id}`, {
        title: subtaskForm.title.trim(),
        assigneeId: subtaskForm.assigneeId || null,
        priority: subtaskForm.priority,
        status: subtaskForm.status,
        dueDate: subtaskForm.dueDate || undefined,
      });
      const updated = res.data;
      setTasks((prev) =>
        prev.map((t) => {
          if (t._id !== parentTaskId) return t;
          const updatedSubs = (t.subtasks || []).map((s) => (s._id === subtask._id ? updated : s));
          const completedCount = updatedSubs.filter((s) => s.isCompleted || s.status === 'Completed').length;
          return {
            ...t,
            subtasks: updatedSubs,
            subtaskStats: { total: updatedSubs.length, completed: completedCount },
          };
        })
      );
      toast.success('Subtask updated successfully.');
      setEditingSubtask(null);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update subtask');
    } finally {
      setSubtaskSaving(false);
    }
  };

  const openTaskDetail = async (taskId) => {
    try {
      const res = await api.get(`/tasks/${taskId}`);
      setSelectedTask(res.data);
      setIsDetailDrawerOpen(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStatus = async (taskId, newStatus) => {
    try {
      await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      notify.success(`Task status updated to "${newStatus}".`);
      fetchTasks();
      if (selectedTask && selectedTask._id === taskId) {
        setSelectedTask((prev) => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to update status'));
    }
  };

  // Inline Subtask Add (trimmed, empty rejected, double-submit protected)
  const handleInlineAddSubtask = async (parentTaskId, e) => {
    e.preventDefault();
    if (savingSubtaskId === parentTaskId) return;
    const title = (inlineSubtaskInputs[parentTaskId] || '').trim();
    if (!title) {
      setInlineSubtaskErrors((prev) => ({
        ...prev,
        [parentTaskId]: 'Subtask title cannot be empty.',
      }));
      return;
    }

    setSavingSubtaskId(parentTaskId);
    setInlineSubtaskErrors((prev) => ({ ...prev, [parentTaskId]: '' }));

    try {
      const res = await api.post(`/tasks/${parentTaskId}/subtasks`, { title });
      const newSubtask = res.data;

      // Update task in state immediately without full page reload
      setTasks((prevTasks) =>
        prevTasks.map((t) => {
          if (t._id === parentTaskId) {
            const updatedSubs = [...(t.subtasks || []), newSubtask];
            const completedCount = updatedSubs.filter(
              (s) => s.isCompleted || s.status === 'Completed'
            ).length;
            return {
              ...t,
              subtasks: updatedSubs,
              subtaskStats: { total: updatedSubs.length, completed: completedCount },
            };
          }
          return t;
        })
      );

      // Ensure expanded
      setExpandedTaskIds((prev) => new Set(prev).add(parentTaskId));
      // Clear input
      setInlineSubtaskInputs((prev) => ({ ...prev, [parentTaskId]: '' }));
    } catch (err) {
      setInlineSubtaskErrors((prev) => ({
        ...prev,
        [parentTaskId]: typeof err === 'string' ? err : err.message || 'Failed to save subtask',
      }));
    } finally {
      setSavingSubtaskId(null);
    }
  };

  const handleInlineToggleSubtask = async (parentTaskId, subtaskId) => {
    try {
      const res = await api.patch(`/tasks/${parentTaskId}/subtasks/${subtaskId}`);
      const updatedSub = res.data;

      setTasks((prevTasks) =>
        prevTasks.map((t) => {
          if (t._id === parentTaskId) {
            const updatedSubs = (t.subtasks || []).map((s) =>
              s._id === subtaskId ? updatedSub : s
            );
            const completedCount = updatedSubs.filter(
              (s) => s.isCompleted || s.status === 'Completed'
            ).length;
            return {
              ...t,
              subtasks: updatedSubs,
              subtaskStats: { total: updatedSubs.length, completed: completedCount },
            };
          }
          return t;
        })
      );

      if (selectedTask && selectedTask._id === parentTaskId) {
        setSelectedTask((prev) => ({
          ...prev,
          subtasks: (prev.subtasks || []).map((s) => (s._id === subtaskId ? updatedSub : s)),
        }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleInlineDeleteSubtask = async (parentTaskId, subtaskId) => {
    const confirmed = await confirmDialog({
      title: 'Delete Subtask',
      message: 'Are you sure you want to delete this subtask?',
      confirmText: 'Delete Subtask',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/tasks/${parentTaskId}/subtasks/${subtaskId}`);
      notify.success('Subtask deleted.');
      setTasks((prevTasks) =>
        prevTasks.map((t) => {
          if (t._id === parentTaskId) {
            const updatedSubs = (t.subtasks || []).filter((s) => s._id !== subtaskId);
            const completedCount = updatedSubs.filter(
              (s) => s.isCompleted || s.status === 'Completed'
            ).length;
            return {
              ...t,
              subtasks: updatedSubs,
              subtaskStats: { total: updatedSubs.length, completed: completedCount },
            };
          }
          return t;
        })
      );
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to delete subtask'));
    }
  };

  const handleDeleteTask = async (id, e) => {
    e.stopPropagation();
    const confirmed = await confirmDialog({
      title: 'Delete Task',
      message: 'Delete this task permanently?',
      confirmText: 'Delete Task',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/tasks/${id}`);
      notify.success('Task deleted.');
      if (selectedTask?._id === id) setIsDetailDrawerOpen(false);
      fetchTasks();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Delete failed'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Task Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track assignees, subtasks, checklists, deadlines, dependencies, and progress.
          </p>
        </div>

        {canManageTasks && (
          <Button icon={Plus} size="sm" onClick={openCreateTaskModal}>
            New Task
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          {/* Search */}
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tasks and subtasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
            />
          </div>

          {/* Project Filter */}
          {!initialProjectId && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key} · {p.name}
                </option>
              ))}
            </select>
          )}

          {!initialProjectId && (
            <ClassificationFilterBar
              practiceGroupCode={clsFilters.practiceGroupCode}
              functionCode={clsFilters.functionCode}
              programCode={clsFilters.programCode}
              subprojectId={clsFilters.subprojectId}
              projectId={selectedProjectId}
              showFunction={false}
              showSubproject={true}
              onChange={(patch) => setClsFilters((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="In Review">In Review</option>
            <option value="Completed">Completed</option>
            <option value="On Hold">On Hold</option>
          </select>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
          >
            <option value="">All Priorities</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>

          {/* My Tasks Toggle */}
          <button
            onClick={() => setMyTasksOnly(!myTasksOnly)}
            className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors ${
              myTasksOnly
                ? 'bg-brand-50 border-brand-300 text-brand-700 font-semibold'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            My Assigned Tasks
          </button>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Showing <span className="font-semibold text-slate-800">{tasks.length}</span> parent tasks
        </span>
      </div>

      {/* Tasks Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {isLoading ? (
          <LoadingSpinner text="Loading tasks list..." />
        ) : tasks.length === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No tasks found"
            description="No tasks match the active filters or criteria."
            actionLabel={canManageTasks ? 'Create Task' : undefined}
            onAction={canManageTasks ? openCreateTaskModal : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Task ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {tasks.map((t) => {
                  const isOverdue = t.status !== 'Completed' && new Date(t.dueDate) < new Date();
                  const isExpanded = expandedTaskIds.has(t._id);
                  const subtaskCount = t.subtasks?.length ?? t.subtaskStats?.total ?? 0;

                  return (
                    <React.Fragment key={t._id}>
                      {/* Parent Task Row */}
                      <tr
                        onClick={() => toggleExpandTask(t._id)}
                        className={`hover:bg-slate-50/80 cursor-pointer transition-colors ${
                          isExpanded ? 'bg-slate-50/50' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-bold text-slate-700 text-[11px]">
                          {t.taskId}
                        </td>

                        <td className="px-4 py-3 font-semibold text-slate-800 max-w-sm">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpandTask(t._id);
                              }}
                              className="p-0.5 rounded hover:bg-slate-200 text-slate-400 hover:text-slate-600 transition-colors"
                              title={isExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <span className="hover:text-brand-600">{t.title}</span>
                            <span className="text-slate-400 font-normal text-[11px]">
                              · {subtaskCount}
                            </span>
                            {t.isBlocked && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200 shrink-0"
                                title={`Blocked by: ${(t.blockers || [])
                                  .map((b) => `${b.taskId}: "${b.title}" (${b.status})`)
                                  .join(', ')}`}
                              >
                                <Lock className="w-2.5 h-2.5" /> Blocked
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-slate-600">
                          <div className="flex flex-col gap-0.5">
                            <span>{t.projectId?.key ? `${t.projectId.key} · ${t.projectId.name}` : (t.projectId?.name || 'General')}</span>
                            {t.subprojectId?.code && (
                              <span className="inline-block w-fit text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                {t.subprojectId.code}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          {t.assigneeId ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px]">
                                {t.assigneeId.name.charAt(0)}
                              </div>
                              <span className="truncate max-w-[120px]">{t.assigneeId.name}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <PriorityBadge priority={t.priority} />
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge status={t.status} />
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`font-medium ${
                              isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-600'
                            }`}
                          >
                            {new Date(t.dueDate).toLocaleDateString()}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openTaskDetail(t._id)}
                              className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                              title="View"
                              aria-label="View task"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canManageTasks && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => openEditTaskModal(t, e)}
                                  className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                                  title="Edit"
                                  aria-label="Edit task"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteTask(t._id, e)}
                                  className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Delete"
                                  aria-label="Delete task"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Subtasks Expanded Child Rows */}
                      {isExpanded && (
                        <>
                          {t.subtasks?.map((sub) => {
                            const subOverdue =
                              sub.status !== 'Completed' &&
                              sub.dueDate &&
                              new Date(sub.dueDate) < new Date();

                            return (
                              <tr
                                key={sub._id}
                                className="bg-slate-50/60 hover:bg-slate-100/60 text-slate-700 transition-colors border-t border-slate-100"
                              >
                                <td className="px-4 py-2 font-mono text-[10px] text-slate-500 pl-8">
                                  <span className="inline-flex items-center gap-1">
                                    <span className="text-slate-300">↳</span>
                                    <span>{sub.subtaskId || `${t.taskId}-S`}</span>
                                  </span>
                                </td>

                                <td className="px-4 py-2 text-xs">
                                  <div className="flex items-center gap-2 pl-2">
                                    <input
                                      type="checkbox"
                                      checked={sub.isCompleted || sub.status === 'Completed'}
                                      onChange={() => handleInlineToggleSubtask(t._id, sub._id)}
                                      className="rounded text-brand-600 focus:ring-0 cursor-pointer w-3.5 h-3.5"
                                    />
                                    <span
                                      className={`font-medium ${
                                        sub.isCompleted || sub.status === 'Completed'
                                          ? 'line-through text-slate-400'
                                          : 'text-slate-800'
                                      }`}
                                    >
                                      {sub.title}
                                    </span>
                                  </div>
                                </td>

                                <td className="px-4 py-2 text-slate-500 text-xs">
                                  {t.projectId?.key ? `${t.projectId.key} · ${t.projectId.name}` : (t.projectId?.name || 'General')}
                                </td>

                                <td className="px-4 py-2 text-xs">
                                  {sub.assigneeId ? (
                                    <div className="flex items-center gap-1.5">
                                      <div className="w-4 h-4 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[9px]">
                                        {sub.assigneeId.name?.charAt(0)}
                                      </div>
                                      <span className="truncate max-w-[110px] text-[11px]">
                                        {sub.assigneeId.name}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 text-[11px]">Unassigned</span>
                                  )}
                                </td>

                                <td className="px-4 py-2">
                                  <PriorityBadge priority={sub.priority || t.priority} />
                                </td>

                                <td className="px-4 py-2 whitespace-nowrap">
                                  <StatusBadge
                                    status={sub.status || (sub.isCompleted ? 'Completed' : 'Open')}
                                  />
                                </td>

                                <td className="px-4 py-2 text-[11px]">
                                  <span
                                    className={
                                      subOverdue ? 'text-rose-600 font-semibold' : 'text-slate-500'
                                    }
                                  >
                                    {sub.dueDate
                                      ? new Date(sub.dueDate).toLocaleDateString()
                                      : '—'}
                                  </span>
                                </td>

                                <td className="px-4 py-2 text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openTaskDetail(t._id)}
                                      className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                                      title="View"
                                      aria-label="View subtask"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </button>
                                    {canManageTasks && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={(e) => openEditSubtaskModal(t._id, sub, e)}
                                          className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                                          title="Edit"
                                          aria-label="Edit subtask"
                                        >
                                          <Edit2 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleInlineDeleteSubtask(t._id, sub._id)
                                          }
                                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                          title="Delete"
                                          aria-label="Delete subtask"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {/* Inline Subtask Creation */}
                          {canManageTasks && (
                            <tr className="bg-slate-50/40 border-t border-slate-100">
                              <td colSpan={8} className="px-4 py-2 pl-8">
                                <form
                                  onSubmit={(e) => handleInlineAddSubtask(t._id, e)}
                                  className="flex items-center gap-2 max-w-lg"
                                >
                                  <input
                                    type="text"
                                    placeholder="Enter subtask title..."
                                    value={inlineSubtaskInputs[t._id] || ''}
                                    onChange={(e) =>
                                      setInlineSubtaskInputs((prev) => ({
                                        ...prev,
                                        [t._id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 px-2.5 py-1 text-xs border border-slate-300 rounded focus:border-brand-500 focus:bg-white outline-none"
                                    disabled={savingSubtaskId === t._id}
                                  />
                                  <Button
                                    type="submit"
                                    size="xs"
                                    isLoading={savingSubtaskId === t._id}
                                    disabled={!inlineSubtaskInputs[t._id]?.trim()}
                                  >
                                    Add
                                  </Button>
                                  {inlineSubtaskErrors[t._id] && (
                                    <span className="text-rose-600 text-[11px] font-medium">
                                      {inlineSubtaskErrors[t._id]}
                                    </span>
                                  )}
                                </form>
                              </td>
                            </tr>
                          )}
                        </>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          pages={pagination.pages}
          limitOptions={[10, 20, 50, 100]}
          onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
          onLimitChange={(newLimit) =>
            setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))
          }
          isLoading={isLoading}
        />
      </div>

      {/* Create / Edit Task Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? `Edit Task (${editingTask.taskId || ''})` : 'Create New Task'}
        subtitle={
          editingTask
            ? 'Update task details, assignee, priority, status, and due date'
            : 'Schedule a project deliverable with assignees and deadline'
        }
        hasUnsavedChanges={isCreateModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !formLoading}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Build JWT authentication and refresh token rotation"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Execution checklist, API specs, and testing criteria..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project *
              </label>
              <select
                required
                disabled={Boolean(editingTask)}
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value, subprojectId: '' })}
                className={`w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none ${
                  editingTask ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
                }`}
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.key} · {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub Project (Optional)
              </label>
              <select
                value={formData.subprojectId || ''}
                onChange={(e) => setFormData({ ...formData, subprojectId: e.target.value })}
                disabled={!formData.projectId}
                className={`w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none ${
                  !formData.projectId ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white'
                }`}
              >
                <option value="">None / General</option>
                {modalSubprojects.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code ? `${sp.code} – ${sp.name}` : sp.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assignee
              </label>
              <select
                value={formData.assigneeId}
                onChange={(e) => setFormData({ ...formData, assigneeId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.designation})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            {editingTask && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="In Review">In Review</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Due Date *
              </label>
              <input
                type="date"
                required
                value={formData.dueDate}
                onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Hours
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={formData.estimatedHours}
                onChange={(e) => setFormData({ ...formData, estimatedHours: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsCreateModalOpen(false);
                setEditingTask(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingTask ? 'Save Changes' : 'Save Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Subtask Modal */}
      <Modal
        isOpen={Boolean(editingSubtask)}
        onClose={() => setEditingSubtask(null)}
        title={`Edit Subtask (${editingSubtask?.subtask?.subtaskId || ''})`}
        subtitle="Update subtask title, assignee, priority, status, and due date"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveSubtask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              value={subtaskForm.title}
              onChange={(e) => setSubtaskForm({ ...subtaskForm, title: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assignee</label>
              <select
                value={subtaskForm.assigneeId}
                onChange={(e) => setSubtaskForm({ ...subtaskForm, assigneeId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Priority</label>
              <select
                value={subtaskForm.priority}
                onChange={(e) => setSubtaskForm({ ...subtaskForm, priority: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select
                value={subtaskForm.status}
                onChange={(e) => setSubtaskForm({ ...subtaskForm, status: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={subtaskForm.dueDate}
                onChange={(e) => setSubtaskForm({ ...subtaskForm, dueDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setEditingSubtask(null)} disabled={subtaskSaving}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={subtaskSaving} disabled={subtaskSaving}>
              {subtaskSaving ? 'Saving…' : 'Save Subtask'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Task Details Drawer (Comments section removed per Stage 3.2; Dependencies added per Stage 4.3) */}
      <Drawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={selectedTask?.title || 'Task Details'}
        subtitle={`Task ID: ${selectedTask?.taskId} • Project: ${selectedTask?.projectId?.name}`}
        width="max-w-2xl"
      >
        {selectedTask && (
          <div className="space-y-6">
            {/* Metadata Bar */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Status</span>
                <select
                  value={selectedTask.status}
                  onChange={(e) => handleUpdateStatus(selectedTask._id, e.target.value)}
                  className="font-medium bg-transparent border-none p-0 outline-none cursor-pointer text-slate-800"
                  disabled={!canManageTasks}
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="In Review">In Review</option>
                  <option value="Completed">Completed</option>
                  <option value="On Hold">On Hold</option>
                </select>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Priority</span>
                <PriorityBadge priority={selectedTask.priority} />
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Assignee</span>
                <span className="font-semibold text-slate-700 truncate block">
                  {selectedTask.assigneeId?.name || 'Unassigned'}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Due Date</span>
                <span className="font-semibold text-slate-700 block">
                  {new Date(selectedTask.dueDate).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Blocked Alert Banner if task has incomplete prerequisites */}
            {selectedTask.isBlocked && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block">Task is Blocked</span>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    This task cannot move forward until its prerequisite tasks are completed:
                  </p>
                  <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                    {(selectedTask.blockers || []).map((b) => (
                      <li key={b._id || b.taskId}>
                        <span className="font-mono font-medium">{b.taskId}</span>: {b.title} (
                        <span className="font-semibold">{b.status}</span>)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Description */}
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wider">
                Description
              </h4>
              <p className="text-xs text-slate-600 bg-white p-3 rounded border border-slate-200 leading-relaxed">
                {selectedTask.description || 'No detailed description provided.'}
              </p>
            </div>

            {/* Dependencies Section (Stage 4.3) */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-brand-600" />
                  Prerequisite Dependencies ({selectedTask.dependencies?.length || 0})
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    selectedTask.isBlocked
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {selectedTask.isBlocked ? 'Blocked' : 'Ready'}
                </span>
              </h4>

              {(!selectedTask.dependencies || selectedTask.dependencies.length === 0) ? (
                <p className="text-xs text-slate-400 bg-slate-50 p-2.5 rounded border border-slate-100">
                  No prerequisite tasks mapped. This task can progress without blockers.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedTask.dependencies.map((dep) => {
                    const isDepCompleted =
                      dep.status === 'Completed' || dep.status === 'Closed';
                    return (
                      <div
                        key={dep._id}
                        className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-600 text-[11px]">
                            {dep.taskId}
                          </span>
                          <span className="font-medium text-slate-800">{dep.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={dep.status} />
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              isDepCompleted
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {isDepCompleted ? 'Done' : 'Blocking'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Subtasks Checklist */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>Subtasks & Checkpoints</span>
                <span className="text-slate-400 font-normal">
                  {selectedTask.subtasks?.filter((s) => s.isCompleted || s.status === 'Completed')
                    .length || 0}{' '}
                  /{' '}
                  {selectedTask.subtasks?.length || 0} Done
                </span>
              </h4>

              <div className="space-y-1.5 pt-1">
                {selectedTask.subtasks?.map((sub) => (
                  <div
                    key={sub._id}
                    onClick={() => handleInlineToggleSubtask(selectedTask._id, sub._id)}
                    className="flex items-center gap-2 p-2 rounded hover:bg-slate-50 border border-slate-100 cursor-pointer text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={sub.isCompleted || sub.status === 'Completed'}
                      onChange={() => {}}
                      className="rounded text-brand-600 focus:ring-0 cursor-pointer"
                    />
                    <span
                      className={`flex-1 ${
                        sub.isCompleted || sub.status === 'Completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-700 font-medium'
                      }`}
                    >
                      {sub.title}
                    </span>
                    <StatusBadge status={sub.status || (sub.isCompleted ? 'Completed' : 'Open')} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
};
