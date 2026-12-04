import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { toast } from '../../components/common/Toast';
import { Plus, Users, Layers, Edit2 } from 'lucide-react';

export const DepartmentList = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = ['super_admin', 'admin'].includes(currentUser?.role);

  const [departments, setDepartments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [formData, setFormData] = useState({ name: '', code: '', description: '' });
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchDepartments = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/departments');
      setDepartments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const openCreateDept = () => {
    setEditingDept(null);
    const blank = { name: '', code: '', description: '' };
    setFormData(blank);
    setInitialSnapshot(JSON.stringify(blank));
    setFormError('');
    setIsAddModalOpen(true);
  };

  const openEditDept = (dept) => {
    setEditingDept(dept);
    const filled = {
      name: dept.name || '',
      code: dept.code || '',
      description: dept.description || '',
    };
    setFormData(filled);
    setInitialSnapshot(JSON.stringify(filled));
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      if (editingDept) {
        await api.put(`/departments/${editingDept._id}`, {
          name: formData.name.trim(),
          description: formData.description,
        });
        toast.success('Department updated successfully.');
      } else {
        await api.post('/departments', formData);
        toast.success('Department created successfully.');
      }
      setIsAddModalOpen(false);
      setEditingDept(null);
      await fetchDepartments();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Save failed');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-800">Departments & Divisions</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Organizational hierarchy and staffing metrics.
          </p>
        </div>
        {isAdmin && (
          <Button size="xs" icon={Plus} onClick={openCreateDept}>
            New Department
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingSpinner text="Loading departments..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div
              key={dept._id}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:border-brand-300 transition-all"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded">
                  {dept.code}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400">
                    {dept.isActive ? 'Active Division' : 'Archived'}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openEditDept(dept)}
                      className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                      title="Edit"
                      aria-label="Edit department"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <h3 className="font-semibold text-slate-800 text-sm">{dept.name}</h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2 min-h-[32px]">
                {dept.description || 'No division description specified.'}
              </p>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-800">{dept.employeeCount || 0}</span> Members
                </div>
                <div className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-800">{dept.teamCount || 0}</span> Teams
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Department Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingDept(null);
        }}
        title={editingDept ? 'Edit Department' : 'Create New Department'}
        subtitle={
          editingDept
            ? 'Update department name and scope description'
            : 'Define a corporate unit with unique department code'
        }
        hasUnsavedChanges={isAddModalOpen && JSON.stringify(formData) !== initialSnapshot && !formLoading}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Department Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Data Science & AI"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Department Code * (2-5 Uppercase Letters)
            </label>
            <input
              type="text"
              required
              maxLength={5}
              disabled={Boolean(editingDept)}
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              placeholder="e.g. DSAI"
              className={`w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none font-mono ${
                editingDept ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
              }`}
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
              placeholder="Primary responsibilities and scope of this department..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsAddModalOpen(false);
                setEditingDept(null);
              }}
              disabled={formLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : editingDept ? 'Save Changes' : 'Create Department'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
