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
import { isAdminOrPM } from '../../utils/projectPermissions';
import {
  Flag,
  Plus,
  Calendar,
  User,
  CheckCircle2,
  AlertTriangle,
  FolderKanban,
  Trash2,
  Edit2
} from 'lucide-react';

export const MilestoneList = ({ initialProjectId = '' }) => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const canEditMilestones = isAdminOrPM(currentUser);

  const [milestones, setMilestones] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [modalSubprojects, setModalSubprojects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    projectId: initialProjectId,
    subprojectId: '',
    ownerId: '',
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    status: 'Upcoming',
  });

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
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchMilestones = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (selectedProjectId) params.append('projectId', selectedProjectId);

      const res = await api.get(`/milestones?${params.toString()}`);
      setMilestones(res.data || []);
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
      setProjects(projRes.data);
      setUsers(userRes.data);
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
  }, [selectedProjectId]);

  useEffect(() => {
    fetchMilestones();
  }, [selectedProjectId, pagination.page, pagination.limit]);

  const openCreateModal = () => {
    setEditingMilestone(null);
    const blank = {
      name: '',
      description: '',
      projectId: selectedProjectId || (projects[0]?._id || ''),
      subprojectId: '',
      ownerId: '',
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      status: 'Upcoming',
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (m) => {
    setEditingMilestone(m);
    const filled = {
      name: m.name || '',
      description: m.description || '',
      projectId: m.projectId?._id || m.projectId || '',
      subprojectId: m.subprojectId?._id || m.subprojectId || '',
      ownerId: m.ownerId?._id || m.ownerId || '',
      dueDate: m.dueDate ? new Date(m.dueDate).toISOString().split('T')[0] : '',
      status: m.status || 'Upcoming',
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveMilestone = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      if (editingMilestone) {
        await api.put(`/milestones/${editingMilestone._id}`, formData);
        toast.success('Milestone updated successfully.');
      } else {
        await api.post('/milestones', formData);
        toast.success('Milestone created successfully.');
      }
      setIsModalOpen(false);
      setEditingMilestone(null);
      await fetchMilestones();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id) => {
    const confirmed = await confirmDialog({
      title: 'Delete Milestone',
      message: 'Delete this milestone? Associated tasks will be unlinked.',
      confirmText: 'Delete Milestone',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/milestones/${id}`);
      notify.success('Milestone deleted.');
      await fetchMilestones();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete milestone');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Milestone Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Key checkpoints, phase deadlines, and calculated progress from linked deliverables.
          </p>
        </div>

        <Button icon={Plus} size="sm" onClick={openCreateModal}>
          New Milestone
        </Button>
      </div>

      {/* Filter */}
      {!initialProjectId && (
        <div className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600">Filter by Project:</span>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.key})
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500">
            Total Milestones: <span className="font-semibold text-slate-800">{milestones.length}</span>
          </span>
        </div>
      )}

      {/* Milestones Cards */}
      {isLoading ? (
        <LoadingSpinner text="Computing milestone progress..." />
      ) : milestones.length === 0 ? (
        <EmptyState
          icon={Flag}
          title="No milestones found"
          description="Create milestone checkpoints to track overall phase progress."
          actionLabel="Create Milestone"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {milestones.map((m) => (
            <div
              key={m._id}
              className={`bg-white border rounded-lg p-5 shadow-sm space-y-3 ${
                m.isOverdue ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded truncate">
                    {m.projectId?.key ? `${m.projectId.key} · ${m.projectId.name}` : m.projectId?.name || '—'}
                  </span>
                  {m.subprojectId?.code && (
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200">
                      {m.subprojectId.code}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {m.isOverdue && (
                    <span className="text-[10px] text-rose-600 font-semibold flex items-center gap-0.5">
                      <AlertTriangle className="w-3 h-3" /> Overdue
                    </span>
                  )}
                  <StatusBadge status={m.status} />
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-slate-800 text-sm">{m.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {m.description || 'Milestone phase checkpoint.'}
                </p>
              </div>

              {/* Progress bar calculated from linked tasks */}
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Linked Tasks Delivery</span>
                  <span className="font-bold text-brand-600">
                    {m.completedTasks} / {m.totalTasks} ({m.progress}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      m.progress === 100 ? 'bg-emerald-500' : 'bg-brand-600'
                    }`}
                    style={{ width: `${m.progress}%` }}
                  />
                </div>
              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Due {new Date(m.dueDate).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-600 font-medium mr-1">
                    Owner: {m.ownerId?.name || 'Assigned'}
                  </span>
                  {canEditMilestones && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(m)}
                        title="Edit"
                        aria-label="Edit milestone"
                        className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(m._id)}
                        title="Delete"
                        aria-label="Delete milestone"
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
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
        limitOptions={[10, 20, 50, 100]}
        onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
        onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
        isLoading={isLoading}
      />

      {/* Create / Edit Milestone Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingMilestone(null);
        }}
        title={editingMilestone ? 'Edit Milestone' : 'Create New Milestone'}
        subtitle={
          editingMilestone
            ? 'Update milestone phase name, target date, owner, and status'
            : 'Establish a target delivery gate for phase completion'
        }
        hasUnsavedChanges={isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !formLoading}
      >
        <form onSubmit={handleSaveMilestone} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Milestone Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Phase 2: Beta Launch & QA Signoff"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Target objectives and acceptance criteria..."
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
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value, subprojectId: '' })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">Select Project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.key ? `${p.key} · ` : ''}{p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub Project (Optional)
              </label>
              <select
                value={formData.subprojectId}
                onChange={(e) => setFormData({ ...formData, subprojectId: e.target.value })}
                disabled={!formData.projectId}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white disabled:bg-slate-100"
              >
                <option value="">None</option>
                {modalSubprojects.map((sp) => (
                  <option key={sp._id} value={sp._id}>
                    {sp.code ? `${sp.code} – ` : ''}{sp.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Owner / Manager
              </label>
              <select
                value={formData.ownerId}
                onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">Select Owner</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Due Date *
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
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="Upcoming">Upcoming</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                setEditingMilestone(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingMilestone ? 'Save Changes' : 'Save Milestone'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
