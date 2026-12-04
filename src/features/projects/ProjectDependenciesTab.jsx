import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  Link as LinkIcon,
  Plus,
  Search,
  Lock,
  CheckCircle2,
  AlertCircle,
  Trash2,
  ArrowRight,
  Filter,
  Check,
} from 'lucide-react';

export const ProjectDependenciesTab = ({ projectId }) => {
  const currentUser = useSelector((state) => state.auth.user);
  const canManage = currentUser?.role !== 'client';

  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, BLOCKED, READY

  // Add Dependency Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeModalTab, setActiveModalTab] = useState('MAP'); // MAP or CREATE
  const [selectedDependentTaskId, setSelectedDependentTaskId] = useState('');
  const [selectedPrereqIds, setSelectedPrereqIds] = useState([]);
  const [prereqSearch, setPrereqSearch] = useState('');
  const [modalError, setModalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Prerequisite Task Form State (Option 2)
  const [newTaskData, setNewTaskData] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'Medium',
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  const fetchProjectData = async () => {
    setIsLoading(true);
    try {
      const [tasksRes, usersRes] = await Promise.all([
        api.get(`/tasks?projectId=${projectId}&limit=100`),
        api.get('/users?limit=100'),
      ]);
      setTasks(tasksRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
  }, [projectId]);

  // Tasks with dependencies
  const tasksWithDeps = tasks.filter(
    (t) => Array.isArray(t.dependencies) && t.dependencies.length > 0
  );

  // Filtered list
  const filteredTasksWithDeps = tasksWithDeps.filter((t) => {
    const matchesSearch =
      !search ||
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.taskId.toLowerCase().includes(search.toLowerCase());

    const isBlocked =
      t.isBlocked ??
      (t.dependencies || []).some(
        (d) => d.status !== 'Completed' && d.status !== 'Closed'
      );

    if (statusFilter === 'BLOCKED') return matchesSearch && isBlocked;
    if (statusFilter === 'READY') return matchesSearch && !isBlocked;
    return matchesSearch;
  });

  // Handle Remove Link
  const handleRemoveDependency = async (taskId, prereqId) => {
    const confirmed = await confirmDialog({
      title: 'Remove Dependency Link',
      message: 'Remove this dependency link? The prerequisite task will NOT be deleted.',
      confirmText: 'Remove Link',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/tasks/${taskId}/dependencies/${prereqId}`);
      notify.success('Dependency link removed.');
      fetchProjectData();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to remove dependency link'));
    }
  };

  // Handle Option 1: Map Existing Task
  const handleMapExisting = async (e) => {
    e.preventDefault();
    if (!selectedDependentTaskId) {
      setModalError('Please select a target task.');
      return;
    }
    if (selectedPrereqIds.length === 0) {
      setModalError('Please select at least one prerequisite task.');
      return;
    }

    setIsSubmitting(true);
    setModalError('');

    try {
      await api.post(`/tasks/${selectedDependentTaskId}/dependencies`, {
        prerequisiteIds: selectedPrereqIds,
      });

      notify.success('Dependencies linked successfully.');
      setIsModalOpen(false);
      setSelectedDependentTaskId('');
      setSelectedPrereqIds([]);
      fetchProjectData();
    } catch (err) {
      const msg = err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to map dependencies');
      setModalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Option 2: Create New Dependency Task
  const handleCreateNewDependency = async (e) => {
    e.preventDefault();
    if (!selectedDependentTaskId) {
      setModalError('Please choose the dependent task.');
      return;
    }
    if (!newTaskData.title.trim()) {
      setModalError('Please provide a title for the new prerequisite task.');
      return;
    }

    setIsSubmitting(true);
    setModalError('');

    try {
      // 1. Create the new prerequisite task
      const createRes = await api.post('/tasks', {
        ...newTaskData,
        projectId,
        status: 'Open',
      });
      const createdTask = createRes.data;

      // 2. Link it as prerequisite of the chosen dependent task
      await api.post(`/tasks/${selectedDependentTaskId}/dependencies`, {
        prerequisiteId: createdTask._id,
      });

      notify.success('Prerequisite task created and linked.');
      setIsModalOpen(false);
      setSelectedDependentTaskId('');
      setNewTaskData({
        title: '',
        description: '',
        assigneeId: '',
        priority: 'Medium',
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      });
      fetchProjectData();
    } catch (err) {
      const msg = err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to create and map task');
      setModalError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Eligible tasks to select as prerequisites (excluding chosen dependent task)
  const candidatePrereqs = tasks.filter((t) => {
    if (!selectedDependentTaskId) return true;
    if (t._id === selectedDependentTaskId) return false;
    if (prereqSearch.trim()) {
      const q = prereqSearch.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.taskId.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <LinkIcon className="w-4 h-4 text-brand-600" />
            Task Dependencies & Blockers
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tasks with prerequisites cannot advance in status until all prerequisite tasks are completed.
          </p>
        </div>

        {canManage && (
          <Button icon={Plus} size="sm" onClick={() => setIsModalOpen(true)}>
            Add Dependency
          </Button>
        )}
      </div>

      {/* Filter and Metrics Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter dependent tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none text-xs"
            />
          </div>

          <div className="flex items-center bg-slate-100 p-0.5 rounded border border-slate-200">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                statusFilter === 'ALL' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600'
              }`}
            >
              All ({tasksWithDeps.length})
            </button>
            <button
              onClick={() => setStatusFilter('BLOCKED')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                statusFilter === 'BLOCKED' ? 'bg-white text-rose-700 font-semibold shadow-xs' : 'text-slate-600'
              }`}
            >
              Blocked
            </button>
            <button
              onClick={() => setStatusFilter('READY')}
              className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                statusFilter === 'READY' ? 'bg-white text-emerald-700 font-semibold shadow-xs' : 'text-slate-600'
              }`}
            >
              Ready
            </button>
          </div>
        </div>

        <span className="text-slate-500 text-[11px]">
          Showing {filteredTasksWithDeps.length} task dependency mappings
        </span>
      </div>

      {/* Dependencies List */}
      {isLoading ? (
        <LoadingSpinner text="Loading task dependency graph..." />
      ) : filteredTasksWithDeps.length === 0 ? (
        <EmptyState
          icon={LinkIcon}
          title="No task dependencies mapped"
          description="Map prerequisites between project tasks to establish sequential execution workflows."
          actionLabel={canManage ? 'Add Dependency' : undefined}
          onAction={canManage ? () => setIsModalOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-4">
          {filteredTasksWithDeps.map((task) => {
            const deps = task.dependencies || [];
            const incompleteBlockers = deps.filter(
              (d) => d && d.status !== 'Completed' && d.status !== 'Closed'
            );
            const isBlocked = incompleteBlockers.length > 0;

            return (
              <div
                key={task._id}
                className={`p-4 rounded-lg border text-xs space-y-3 transition-colors ${
                  isBlocked
                    ? 'bg-rose-50/30 border-rose-200'
                    : 'bg-slate-50/50 border-slate-200'
                }`}
              >
                {/* Dependent Task Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-slate-700 text-xs bg-white px-2 py-0.5 rounded border border-slate-200">
                      {task.taskId}
                    </span>
                    <span className="font-semibold text-slate-900 text-sm">{task.title}</span>
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                  </div>

                  <div className="flex items-center gap-2">
                    {isBlocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                        <Lock className="w-3 h-3" /> Blocked ({incompleteBlockers.length} unfinished)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" /> Ready to Advance
                      </span>
                    )}
                  </div>
                </div>

                {/* Prerequisites Tree */}
                <div className="space-y-1.5 pl-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                    Depends on ({deps.length} prerequisite {deps.length === 1 ? 'task' : 'tasks'}):
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                    {deps.map((prereq) => {
                      if (!prereq) return null;
                      const isComplete =
                        prereq.status === 'Completed' || prereq.status === 'Closed';

                      return (
                        <div
                          key={prereq._id}
                          className="flex items-center justify-between p-2.5 bg-white rounded border border-slate-200 shadow-2xs gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] font-bold text-slate-600 shrink-0">
                              {prereq.taskId}
                            </span>
                            <span className="text-slate-800 font-medium truncate" title={prereq.title}>
                              {prereq.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <StatusBadge status={prereq.status} />

                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                isComplete
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              {isComplete ? 'Complete' : 'Incomplete'}
                            </span>

                            {canManage && (
                              <button
                                onClick={() => handleRemoveDependency(task._id, prereq._id)}
                                className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                title="Remove dependency link"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Dependency Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setModalError('');
        }}
        title="Add Task Dependency"
        subtitle="Enforce execution order by establishing prerequisites"
      >
        <div className="space-y-4">
          {modalError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{modalError}</span>
            </div>
          )}

          {/* Action Choice Tabs */}
          <div className="flex border-b border-slate-200 text-xs">
            <button
              onClick={() => setActiveModalTab('MAP')}
              className={`pb-2 px-3 font-semibold border-b-2 transition-colors ${
                activeModalTab === 'MAP'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              1. Map Existing Task
            </button>
            <button
              onClick={() => setActiveModalTab('CREATE')}
              className={`pb-2 px-3 font-semibold border-b-2 transition-colors ${
                activeModalTab === 'CREATE'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              2. Create New Dependency Task
            </button>
          </div>

          {/* Option 1: Map Existing Task */}
          {activeModalTab === 'MAP' ? (
            <form onSubmit={handleMapExisting} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dependent Task (the task being blocked) *
                </label>
                <select
                  required
                  value={selectedDependentTaskId}
                  onChange={(e) => {
                    setSelectedDependentTaskId(e.target.value);
                    setSelectedPrereqIds([]);
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                >
                  <option value="">Select Target Dependent Task</option>
                  {tasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.taskId}: {t.title} ({t.status})
                    </option>
                  ))}
                </select>
              </div>

              {selectedDependentTaskId && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-slate-700">
                      Select Prerequisite Tasks (from same project) *
                    </label>
                    <span className="text-[11px] text-brand-600 font-semibold">
                      {selectedPrereqIds.length} selected
                    </span>
                  </div>

                  <input
                    type="text"
                    placeholder="Search candidate prerequisite tasks..."
                    value={prereqSearch}
                    onChange={(e) => setPrereqSearch(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                  />

                  <div className="max-h-48 overflow-y-auto border border-slate-200 rounded p-1 space-y-1 divide-y divide-slate-100">
                    {candidatePrereqs.length === 0 ? (
                      <p className="p-3 text-center text-xs text-slate-400">
                        No eligible candidate tasks found.
                      </p>
                    ) : (
                      candidatePrereqs.map((cand) => {
                        const isSelected = selectedPrereqIds.includes(cand._id);
                        return (
                          <div
                            key={cand._id}
                            onClick={() => {
                              setSelectedPrereqIds((prev) =>
                                isSelected
                                  ? prev.filter((id) => id !== cand._id)
                                  : [...prev, cand._id]
                              );
                            }}
                            className={`flex items-center justify-between p-2 rounded cursor-pointer text-xs transition-colors ${
                              isSelected ? 'bg-brand-50 border border-brand-200' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}}
                                className="rounded text-brand-600 focus:ring-0 cursor-pointer"
                              />
                              <span className="font-mono text-[11px] font-bold text-slate-600">
                                {cand.taskId}
                              </span>
                              <span className="font-medium text-slate-800">{cand.title}</span>
                            </div>
                            <StatusBadge status={cand.status} />
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  isLoading={isSubmitting}
                  disabled={!selectedDependentTaskId || selectedPrereqIds.length === 0}
                >
                  Save Dependency Link
                </Button>
              </div>
            </form>
          ) : (
            /* Option 2: Create New Dependency Task */
            <form onSubmit={handleCreateNewDependency} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Dependent Task (the task being blocked) *
                </label>
                <select
                  required
                  value={selectedDependentTaskId}
                  onChange={(e) => setSelectedDependentTaskId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                >
                  <option value="">Select Target Dependent Task</option>
                  {tasks.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.taskId}: {t.title} ({t.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-slate-50 rounded border border-slate-200 space-y-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                  New Prerequisite Task Details
                </span>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Prerequisite Task Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Database schema migration & indexes setup"
                    value={newTaskData.title}
                    onChange={(e) =>
                      setNewTaskData({ ...newTaskData, title: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Assignee
                    </label>
                    <select
                      value={newTaskData.assigneeId}
                      onChange={(e) =>
                        setNewTaskData({ ...newTaskData, assigneeId: e.target.value })
                      }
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
                      value={newTaskData.priority}
                      onChange={(e) =>
                        setNewTaskData({ ...newTaskData, priority: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={newTaskData.dueDate}
                      onChange={(e) =>
                        setNewTaskData({ ...newTaskData, dueDate: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  isLoading={isSubmitting}
                  disabled={!selectedDependentTaskId || !newTaskData.title.trim()}
                >
                  Create & Link Prerequisite
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
};

