import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  Clock,
  Play,
  Square,
  Plus,
  CheckCircle,
  XCircle,
  Send,
  Calendar,
  DollarSign,
  Trash2,
  Edit2,
  UserCheck
} from 'lucide-react';

export const TimesheetPage = ({ initialProjectId = '' }) => {
  const user = useSelector((state) => state.auth.user);
  const isApprover = ['super_admin', 'admin', 'project_manager', 'team_lead'].includes(user?.role);

  const [entries, setEntries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Active Timer state
  const [activeTimer, setActiveTimer] = useState(null);
  const [timerSeconds, setTimerSeconds] = useState(0);

  // Tabs: 'my' or 'approval'
  const [activeTab, setActiveTab] = useState('my');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);

  // Manual Log / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formData, setFormData] = useState({
    projectId: initialProjectId,
    taskId: '',
    date: new Date().toISOString().split('T')[0],
    hours: 4,
    description: '',
    isBillable: true,
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Timer Tick effect
  useEffect(() => {
    let interval = null;
    if (activeTimer) {
      interval = setInterval(() => {
        const startTime = new Date(activeTimer.timerStartedAt).getTime();
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        setTimerSeconds(elapsed > 0 ? elapsed : 0);
      }, 1000);
    } else {
      setTimerSeconds(0);
    }
    return () => clearInterval(interval);
  }, [activeTimer]);

  const fetchTimesheets = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (activeTab === 'my') {
        params.append('myEntries', 'true');
      }

      const res = await api.get(`/timesheets?${params.toString()}`);
      setEntries(res.data || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }

      // Check if user has an active running timer
      if (res.runningTimer !== undefined) {
        setActiveTimer(res.runningTimer);
      } else {
        const running = (res.data || []).find((e) => e.isTimerRunning && e.userId?._id === user?._id);
        setActiveTimer(running || null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMeta = async () => {
    try {
      const [projRes, taskRes] = await Promise.all([
        api.get('/projects?archived=false'),
        api.get('/tasks?limit=100'),
      ]);
      setProjects(projRes.data);
      setTasks(taskRes.data);
      if (!formData.projectId && projRes.data.length > 0) {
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
  }, [activeTab, selectedProjectId]);

  useEffect(() => {
    fetchTimesheets();
  }, [activeTab, selectedProjectId, pagination.page, pagination.limit]);

  const handleStartTimer = async () => {
    const targetProj = selectedProjectId || projects[0]?._id;
    if (!targetProj) {
      notify.warning('Please create or select a project first.');
      return;
    }

    try {
      const res = await api.post('/timesheets/timer/start', {
        projectId: targetProj,
        description: 'Active task development session',
      });
      setActiveTimer(res.data);
      notify.success('Timer started.');
      fetchTimesheets();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Cannot start timer'));
    }
  };

  const handleStopTimer = async () => {
    if (!activeTimer) return;
    try {
      await api.patch(`/timesheets/timer/${activeTimer._id}/stop`);
      setActiveTimer(null);
      notify.success('Timer stopped and time entry saved.');
      fetchTimesheets();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Cannot stop timer'));
    }
  };

  const openCreateModal = () => {
    setEditingEntry(null);
    const blank = {
      projectId: selectedProjectId || (projects[0]?._id || ''),
      taskId: '',
      date: new Date().toISOString().split('T')[0],
      hours: 4,
      description: '',
      isBillable: true,
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setIsModalOpen(true);
  };

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    const filled = {
      projectId: entry.projectId?._id || entry.projectId || '',
      taskId: entry.taskId?._id || entry.taskId || '',
      date: entry.date ? new Date(entry.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      hours: entry.hours ?? 1,
      description: entry.description || '',
      isBillable: Boolean(entry.isBillable),
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setIsModalOpen(true);
  };

  const handleManualLog = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (editingEntry) {
        await api.put(`/timesheets/${editingEntry._id}`, formData);
        toast.success('Time entry updated successfully.');
      } else {
        await api.post('/timesheets', formData);
        toast.success('Time entry logged successfully.');
      }
      setIsModalOpen(false);
      setEditingEntry(null);
      await fetchTimesheets();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed'));
    } finally {
      setFormLoading(false);
    }
  };

  const handleSubmitDrafts = async () => {
    const draftIds = entries.filter((e) => e.status === 'Draft').map((e) => e._id);
    if (draftIds.length === 0) {
      notify.warning('No draft time entries to submit.');
      return;
    }

    try {
      await api.post('/timesheets/submit', { entryIds: draftIds });
      notify.success(`Submitted ${draftIds.length} draft time ${draftIds.length === 1 ? 'entry' : 'entries'}.`);
      fetchTimesheets();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Submission failed'));
    }
  };

  const handleReview = async (id, action) => {
    try {
      await api.patch(`/timesheets/${id}/review`, { action });
      notify.success(`Time entry ${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'updated'}.`);
      fetchTimesheets();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Action failed'));
    }
  };

  const handleDelete = async (id) => {
    const confirmed = await confirmDialog({
      title: 'Delete Time Entry',
      message: 'Delete this draft time entry?',
      confirmText: 'Delete Entry',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/timesheets/${id}`);
      notify.success('Draft time entry deleted.');
      fetchTimesheets();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Delete failed'));
    }
  };

  const formatTimer = (totalSec) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const totalLoggedHours = entries
    .reduce((sum, e) => sum + (e.hours || 0), 0)
    .toFixed(1);

  return (
    <div className="space-y-4">
      {/* Top Controls & Live Stopwatch Widget */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Live Timer Widget */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-50 border border-brand-200 text-brand-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>

          <div>
            <span className="text-[10px] text-slate-400 uppercase font-semibold block">
              Work Session Timer
            </span>
            <div className="font-mono text-xl font-bold text-slate-800">
              {formatTimer(timerSeconds)}
            </div>
          </div>

          <div className="ml-2">
            {activeTimer ? (
              <Button size="xs" variant="danger" icon={Square} onClick={handleStopTimer}>
                Stop & Log
              </Button>
            ) : (
              <Button size="xs" icon={Play} onClick={handleStartTimer}>
                Start Timer
              </Button>
            )}
          </div>
        </div>

        {/* Action Buttons & Tab Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          {isApprover && (
            <div className="inline-flex rounded p-1 bg-slate-100 border border-slate-200">
              <button
                onClick={() => setActiveTab('my')}
                className={`px-3 py-1 text-xs font-semibold rounded ${
                  activeTab === 'my' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600'
                }`}
              >
                My Timesheets
              </button>
              <button
                onClick={() => setActiveTab('approval')}
                className={`px-3 py-1 text-xs font-semibold rounded ${
                  activeTab === 'approval' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600'
                }`}
              >
                Team Approval Queue
              </button>
            </div>
          )}

          {activeTab === 'my' && (
            <Button size="xs" variant="secondary" icon={Send} onClick={handleSubmitDrafts}>
              Submit Drafts
            </Button>
          )}

          <Button size="xs" icon={Plus} onClick={openCreateModal}>
            Log Time Manually
          </Button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded-lg border border-slate-200">
          <span className="text-[10px] text-slate-400 uppercase font-medium">Logged Hours</span>
          <div className="text-lg font-bold text-slate-800">{totalLoggedHours} hrs</div>
        </div>
        <div className="bg-white p-3 rounded-lg border border-slate-200">
          <span className="text-[10px] text-slate-400 uppercase font-medium">Draft Entries</span>
          <div className="text-lg font-bold text-slate-600">
            {entries.filter((e) => e.status === 'Draft').length}
          </div>
        </div>
        <div className="bg-white p-3 rounded-lg border border-slate-200">
          <span className="text-[10px] text-slate-400 uppercase font-medium">Submitted / Pending</span>
          <div className="text-lg font-bold text-amber-600">
            {entries.filter((e) => e.status === 'Submitted').length}
          </div>
        </div>
        <div className="bg-white p-3 rounded-lg border border-slate-200">
          <span className="text-[10px] text-slate-400 uppercase font-medium">Approved Hours</span>
          <div className="text-lg font-bold text-emerald-600">
            {entries
              .filter((e) => e.status === 'Approved')
              .reduce((sum, e) => sum + (e.hours || 0), 0)
              .toFixed(1)}{' '}
            hrs
          </div>
        </div>
      </div>

      {/* Time Entries Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {isLoading ? (
          <LoadingSpinner text="Loading timesheet logs..." />
        ) : entries.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No time entries found"
            description="Start the timer or log your project tasks manually."
            actionLabel="Log Time Now"
            onAction={openCreateModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  {activeTab === 'approval' && <th className="px-4 py-3">Employee</th>}
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Task / Work Description</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Billable</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {entries.map((e) => (
                  <tr key={e._id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                      {new Date(e.date).toLocaleDateString()}
                    </td>

                    {activeTab === 'approval' && (
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {e.userId?.name}
                      </td>
                    )}

                    <td className="px-4 py-3 font-medium text-slate-700">
                      {e.projectId?.key ? `${e.projectId.key} · ` : ''}{e.projectId?.name || '—'}
                    </td>

                    <td className="px-4 py-3 max-w-sm truncate text-slate-700">
                      {e.taskId && (
                        <span className="font-mono text-[10px] text-slate-500 mr-1.5 font-bold">
                          [{e.taskId.taskId}]
                        </span>
                      )}
                      {e.description}
                    </td>

                    <td className="px-4 py-3 font-bold text-slate-800">
                      {e.hours}h
                    </td>

                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-medium ${e.isBillable ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {e.isBillable ? 'Billable' : 'Non-billable'}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <StatusBadge status={e.status} />
                    </td>

                    <td className="px-4 py-3 text-right">
                      {activeTab === 'approval' && e.status === 'Submitted' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="xs"
                            variant="success"
                            onClick={() => handleReview(e._id, 'approve')}
                            title="Approve"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="xs"
                            variant="danger"
                            onClick={() => handleReview(e._id, 'reject')}
                            title="Reject"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : (e.status === 'Draft' || e.status === 'Rejected') &&
                        (String(e.userId?._id || e.userId) === String(user?._id) ||
                          ['super_admin', 'admin', 'project_manager'].includes(user?.role)) ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(e)}
                            className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                            title="Edit"
                            aria-label="Edit time entry"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {e.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => handleDelete(e._id)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Delete"
                              aria-label="Delete time entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400" title="Locked after submission/approval">—</span>
                      )}
                    </td>
                  </tr>
                ))}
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
          onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
          isLoading={isLoading}
        />
      </div>

      {/* Manual Time Log / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingEntry(null);
        }}
        title={editingEntry ? 'Edit Time Entry' : 'Log Working Hours'}
        subtitle={
          editingEntry
            ? 'Update draft/rejected hours, project, or work notes'
            : 'Record task duration, billable category, and notes'
        }
        hasUnsavedChanges={isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !formLoading}
      >
        <form onSubmit={handleManualLog} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project *
              </label>
              <select
                required
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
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
                Related Task (Optional)
              </label>
              <select
                value={formData.taskId}
                onChange={(e) => setFormData({ ...formData, taskId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">General Work</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.taskId}: {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Hours (e.g. 4.5) *
              </label>
              <input
                type="number"
                step="0.5"
                min="0.1"
                max="24"
                required
                value={formData.hours}
                onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Work Description *
            </label>
            <textarea
              rows={2}
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Summary of modules implemented or bugs fixed..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="billableCheck"
              checked={formData.isBillable}
              onChange={(e) => setFormData({ ...formData, isBillable: e.target.checked })}
              className="rounded text-brand-600 focus:ring-0 cursor-pointer"
            />
            <label htmlFor="billableCheck" className="text-xs text-slate-700 cursor-pointer">
              Mark as billable client hours
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                setEditingEntry(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingEntry ? 'Save Changes' : 'Save Log'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
