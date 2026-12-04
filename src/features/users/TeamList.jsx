import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { Layers, Plus, Trash2, Edit2 } from 'lucide-react';

export const TeamList = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = ['super_admin', 'admin'].includes(currentUser?.role);

  const [teams, setTeams] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    departmentId: '',
    teamLeadId: '',
    description: '',
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchTeams = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/departments/teams/all');
      setTeams(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMeta = async () => {
    try {
      const [deptRes, userRes] = await Promise.all([
        api.get('/departments'),
        api.get('/users?limit=100'),
      ]);
      setDepartments(deptRes.data);
      setUsers(userRes.data);
      if (!formData.departmentId && deptRes.data.length > 0) {
        setFormData((prev) => ({ ...prev, departmentId: deptRes.data[0]._id }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchMeta();
    fetchTeams();
  }, []);

  const openCreateTeam = () => {
    setEditingTeam(null);
    const blank = {
      name: '',
      departmentId: departments[0]?._id || '',
      teamLeadId: '',
      description: '',
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditTeam = (team) => {
    setEditingTeam(team);
    const filled = {
      name: team.name || '',
      departmentId: team.departmentId?._id || team.departmentId || '',
      teamLeadId: team.teamLeadId?._id || team.teamLeadId || '',
      description: team.description || '',
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveTeam = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      if (editingTeam) {
        await api.put(`/departments/teams/${editingTeam._id}`, formData);
        toast.success('Team updated successfully.');
      } else {
        await api.post('/departments/teams', formData);
        toast.success('Team created successfully.');
      }
      setIsModalOpen(false);
      setEditingTeam(null);
      await fetchTeams();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteTeam = async (id, name) => {
    const confirmed = await confirmDialog({
      title: 'Delete Team',
      message: `Are you sure you want to delete team "${name}"?`,
      confirmText: 'Delete Team',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/departments/teams/${id}`);
      notify.success(`Team "${name}" deleted.`);
      await fetchTeams();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Deletion failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">Cross-Functional Teams</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational squads, squad leads, and dedicated engineering pods.
          </p>
        </div>

        {isAdmin && (
          <Button size="xs" icon={Plus} onClick={openCreateTeam}>
            New Team
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner text="Loading teams directory..." />
      ) : teams.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No teams established"
          description="Create your first cross-functional squad or project pod."
          actionLabel="Create Team"
          onAction={() => setIsModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {teams.map((t) => (
            <div
              key={t._id}
              className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm hover:border-brand-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                    {t.departmentId?.name || 'Department'}
                  </span>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditTeam(t)}
                        className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        title="Edit"
                        aria-label="Edit team"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTeam(t._id, t.name)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete"
                        aria-label="Delete team"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="font-semibold text-slate-800 text-sm">{t.name}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px]">
                  {t.description || 'Dedicated agile team.'}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">Team Lead:</span>
                  <span className="font-semibold text-slate-800">
                    {t.teamLeadId?.name || 'Unassigned'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">Team Roster:</span>
                  <span className="font-semibold text-brand-600">
                    {t.members?.length || 0} Members
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Team Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTeam(null);
        }}
        title={editingTeam ? 'Edit Team' : 'Create New Team'}
        subtitle={
          editingTeam
            ? 'Update squad name, parent department, team lead, and description'
            : 'Establish an agile delivery squad within a department'
        }
        hasUnsavedChanges={isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !formLoading}
      >
        <form onSubmit={handleSaveTeam} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Team / Squad Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Core Web Platform Squad"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Parent Department *
              </label>
              <select
                required
                value={formData.departmentId}
                onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Team Lead
              </label>
              <select
                value={formData.teamLeadId}
                onChange={(e) => setFormData({ ...formData, teamLeadId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">Select Team Lead</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.designation})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Scope of work and responsibilities..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsModalOpen(false);
                setEditingTeam(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingTeam ? 'Save Changes' : 'Create Team'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
