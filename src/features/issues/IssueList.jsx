import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Drawer } from '../../components/common/Drawer';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  Bug,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Send,
  Trash2,
  Edit2,
  UserCheck
} from 'lucide-react';

export const IssueList = ({ initialProjectId = '' }) => {
  const [issues, setIssues] = useState([]);
  const [projects, setProjects] = useState([]);
  const [modalSubprojects, setModalSubprojects] = useState([]);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Filters
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [myIssuesOnly, setMyIssuesOnly] = useState(false);

  // Modal / Drawer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    projectId: initialProjectId,
    subprojectId: '',
    assignedDeveloperId: '',
    relatedTaskId: '',
    priority: 'Medium',
    severity: 'Medium',
    status: 'New',
    reproductionSteps: '',
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  // Drawer comment
  const [commentText, setCommentText] = useState('');

  const fetchIssues = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (search) params.append('search', search);
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (severityFilter) params.append('severity', severityFilter);
      if (statusFilter) params.append('status', statusFilter);
      if (myIssuesOnly) params.append('myIssues', 'true');

      const res = await api.get(`/issues?${params.toString()}`);
      setIssues(res.data || []);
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
      const [projRes, userRes, taskRes] = await Promise.all([
        api.get('/projects?archived=false'),
        api.get('/users?limit=100'),
        api.get('/tasks?limit=50'),
      ]);
      setProjects(projRes.data);
      setUsers(userRes.data);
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
  }, [selectedProjectId, severityFilter, statusFilter, myIssuesOnly, search]);

  useEffect(() => {
    fetchIssues();
  }, [selectedProjectId, severityFilter, statusFilter, myIssuesOnly, search, pagination.page, pagination.limit]);

  useEffect(() => {
    if (!isModalOpen || !formData.projectId) {
      setModalSubprojects([]);
      return;
    }
    let cancelled = false;
    api
      .get(`/subprojects?projectId=${formData.projectId}`)
      .then((res) => {
        if (!cancelled) setModalSubprojects(res.data || []);
      })
      .catch(() => {
        if (!cancelled) setModalSubprojects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isModalOpen, formData.projectId]);

  const openCreateIssueModal = () => {
    setEditingIssue(null);
    const blank = {
      title: '',
      description: '',
      projectId: selectedProjectId || (projects[0]?._id || ''),
      subprojectId: '',
      assignedDeveloperId: '',
      relatedTaskId: '',
      priority: 'Medium',
      severity: 'Medium',
      status: 'New',
      reproductionSteps: '',
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setIsModalOpen(true);
  };

  const openEditIssueModal = (issue, e) => {
    if (e) e.stopPropagation();
    setEditingIssue(issue);
    const filled = {
      title: issue.title || '',
      description: issue.description || '',
      projectId: issue.projectId?._id || issue.projectId || '',
      subprojectId: issue.subprojectId?._id || issue.subprojectId || '',
      assignedDeveloperId: issue.assignedDeveloperId?._id || issue.assignedDeveloperId || '',
      relatedTaskId: issue.relatedTaskId?._id || issue.relatedTaskId || '',
      priority: issue.priority || 'Medium',
      severity: issue.severity || 'Medium',
      status: issue.status || 'New',
      reproductionSteps: issue.reproductionSteps || '',
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setIsModalOpen(true);
  };

  const handleSaveIssue = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      if (editingIssue) {
        await api.put(`/issues/${editingIssue._id}`, {
          title: formData.title.trim(),
          description: formData.description,
          subprojectId: formData.subprojectId || null,
          assignedDeveloperId: formData.assignedDeveloperId || null,
          priority: formData.priority,
          severity: formData.severity,
          status: formData.status,
          reproductionSteps: formData.reproductionSteps,
        });
        toast.success('Issue updated successfully.');
      } else {
        await api.post('/issues', {
          ...formData,
          subprojectId: formData.subprojectId || undefined,
        });
        toast.success('Bug report submitted.');
      }
      setIsModalOpen(false);
      setEditingIssue(null);
      await fetchIssues();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed'));
    } finally {
      setFormLoading(false);
    }
  };

  const openIssueDrawer = async (issueId) => {
    try {
      const res = await api.get(`/issues/${issueId}`);
      setSelectedIssue(res.data);
      setIsDrawerOpen(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateStatus = async (issueId, status) => {
    try {
      await api.put(`/issues/${issueId}`, { status });
      notify.success(`Bug status updated to "${status}".`);
      fetchIssues();
      if (selectedIssue && selectedIssue._id === issueId) {
        setSelectedIssue((prev) => ({ ...prev, status }));
      }
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to update bug status');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || !selectedIssue) return;

    try {
      const res = await api.post(`/issues/${selectedIssue._id}/comments`, {
        comment: commentText,
      });
      setSelectedIssue((prev) => ({
        ...prev,
        comments: [...(prev.comments || []), res.data],
      }));
      setCommentText('');
      notify.success('Comment posted.');
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to add comment');
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    const confirmed = await confirmDialog({
      title: 'Delete Defect Ticket',
      message: 'Are you sure you want to permanently delete this defect ticket?',
      confirmText: 'Delete Ticket',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/issues/${id}`);
      notify.success('Defect ticket deleted.');
      if (selectedIssue?._id === id) setIsDrawerOpen(false);
      fetchIssues();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete defect ticket');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Issues & Bug Tracking</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Defect life-cycle, reproduction steps, QA verification, and severity tracking.
          </p>
        </div>

        <Button icon={Plus} size="sm" onClick={openCreateIssueModal}>
          Report Bug
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by bug title or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
            />
          </div>

          {!initialProjectId && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
          >
            <option value="">All Severities</option>
            <option value="Blocker">Blocker</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="New">New</option>
            <option value="Assigned">Assigned</option>
            <option value="In Progress">In Progress</option>
            <option value="Fixed">Fixed</option>
            <option value="QA Verification">QA Verification</option>
            <option value="Closed">Closed</option>
          </select>

          <button
            onClick={() => setMyIssuesOnly(!myIssuesOnly)}
            className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors ${
              myIssuesOnly
                ? 'bg-brand-50 border-brand-300 text-brand-700 font-semibold'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Assigned to Me
          </button>
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Total Issues: <span className="font-semibold text-slate-800">{issues.length}</span>
        </span>
      </div>

      {/* Issues Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {isLoading ? (
          <LoadingSpinner text="Loading defect backlog..." />
        ) : issues.length === 0 ? (
          <EmptyState
            icon={Bug}
            title="No defects found"
            description="No active bugs reported for the selected filters."
            actionLabel="Report Issue"
            onAction={openCreateIssueModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Issue ID</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Developer</th>
                  <th className="px-4 py-3">Reported</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {issues.map((i) => (
                  <tr
                    key={i._id}
                    onClick={() => openIssueDrawer(i._id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-bold text-rose-600 text-[11px]">
                      {i.issueId}
                    </td>

                    <td className="px-4 py-3 font-semibold text-slate-800 max-w-sm truncate">
                      <span className="hover:text-brand-600">{i.title}</span>
                    </td>

                    <td className="px-4 py-3 text-slate-600">
                      <span>{i.projectId?.key ? `${i.projectId.key} · ` : ''}{i.projectId?.name || 'General'}</span>
                      {i.subprojectId?.code && (
                        <span className="ml-1.5 font-mono text-[10px] font-semibold px-1.5 py-0.2 rounded bg-brand-50 text-brand-700 border border-brand-200">
                          {i.subprojectId.code}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-1.5 py-0.5 rounded text-[11px] font-semibold border ${
                          i.severity === 'Blocker' || i.severity === 'Critical'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : i.severity === 'High'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {i.severity}
                      </span>
                    </td>

                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={i.status}
                        onChange={(e) => handleUpdateStatus(i._id, e.target.value)}
                        className="text-[11px] font-medium bg-transparent border border-slate-200 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                      >
                        <option value="New">New</option>
                        <option value="Assigned">Assigned</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Fixed">Fixed</option>
                        <option value="QA Verification">QA Verification</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </td>

                    <td className="px-4 py-3">
                      {i.assignedDeveloperId?.name || (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                      {new Date(i.createdAt).toLocaleDateString()}
                    </td>

                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => openEditIssueModal(i, e)}
                          className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                          title="Edit"
                          aria-label="Edit issue"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDelete(i._id, e)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Delete"
                          aria-label="Delete issue"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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

      {/* Report / Edit Bug Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingIssue(null);
        }}
        title={editingIssue ? `Edit Issue (${editingIssue.issueId || ''})` : 'Report New Bug / Issue'}
        subtitle={
          editingIssue
            ? 'Update defect details, severity, priority, status, and developer assignment'
            : 'Log reproduction details, severity, and assign an engineer'
        }
        hasUnsavedChanges={isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !formLoading}
      >
        <form onSubmit={handleSaveIssue} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Issue Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Session token drops unexpectedly on iOS Safari"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description & Trace Logs *
            </label>
            <textarea
              rows={2}
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Detailed description of the observed defect..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Steps to Reproduce
            </label>
            <textarea
              rows={2}
              value={formData.reproductionSteps}
              onChange={(e) => setFormData({ ...formData, reproductionSteps: e.target.value })}
              placeholder="1. Open page X&#10;2. Click action Y&#10;3. Observe crash..."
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
                disabled={Boolean(editingIssue)}
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value, subprojectId: '' })}
                className={`w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none ${
                  editingIssue ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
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
                Assigned Developer
              </label>
              <select
                value={formData.assignedDeveloperId}
                onChange={(e) => setFormData({ ...formData, assignedDeveloperId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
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
                Severity
              </label>
              <select
                value={formData.severity}
                onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
                <option value="Blocker">Blocker</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                setEditingIssue(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingIssue ? 'Save Changes' : 'Submit Defect'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bug Details Drawer */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={selectedIssue?.title || 'Defect Details'}
        subtitle={`ID: ${selectedIssue?.issueId} • Project: ${selectedIssue?.projectId?.name}`}
        width="max-w-2xl"
      >
        {selectedIssue && (
          <div className="space-y-6">
            {/* Metadata Bar */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Status</span>
                <select
                  value={selectedIssue.status}
                  onChange={(e) => handleUpdateStatus(selectedIssue._id, e.target.value)}
                  className="font-medium bg-transparent border-none p-0 outline-none cursor-pointer text-slate-800"
                >
                  <option value="New">New</option>
                  <option value="Assigned">Assigned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Fixed">Fixed</option>
                  <option value="QA Verification">QA Verification</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Severity</span>
                <span className="font-bold text-rose-600">{selectedIssue.severity}</span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Developer</span>
                <span className="font-semibold text-slate-700 truncate block">
                  {selectedIssue.assignedDeveloperId?.name || 'Unassigned'}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase">Reported By</span>
                <span className="font-semibold text-slate-700 block">
                  {selectedIssue.reportedById?.name}
                </span>
              </div>
            </div>

            {/* Description */}
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wider">
                Defect Description
              </h4>
              <p className="text-xs text-slate-700 bg-white p-3 rounded border border-slate-200 leading-relaxed">
                {selectedIssue.description}
              </p>
            </div>

            {/* Reproduction steps */}
            {selectedIssue.reproductionSteps && (
              <div>
                <h4 className="text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wider">
                  Reproduction Steps
                </h4>
                <div className="text-xs text-slate-700 bg-slate-50 p-3 rounded border border-slate-200 font-mono whitespace-pre-line leading-relaxed">
                  {selectedIssue.reproductionSteps}
                </div>
              </div>
            )}

            {/* Comments Feed */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-brand-600" />
                Comments & Resolution Notes
              </h4>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Leave comment or QA fix validation notes..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                />
                <Button type="submit" size="xs" icon={Send}>
                  Send
                </Button>
              </form>

              <div className="space-y-2">
                {selectedIssue.comments?.map((c, i) => (
                  <div key={i} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-500 text-[11px]">
                      <span className="font-semibold text-slate-700">
                        {c.authorId?.name || 'Team Member'}
                      </span>
                      <span>{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-slate-800">{c.comment}</p>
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
