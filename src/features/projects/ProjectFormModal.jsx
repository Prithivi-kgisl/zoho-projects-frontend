import React, { useState, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { SearchableDropdown } from '../../components/common/SearchableDropdown';
import { CreatableClassificationCombobox } from '../../components/common/CreatableClassificationCombobox';
import { toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { Search, Users, Layers, Plus, Trash2, Power, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { canSeeProjectBudget, isAdminOrPM } from '../../utils/projectPermissions';

const toDateInput = (val, fallbackOffsetDays = 0) => {
  if (val) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().split('T')[0];
    }
  }
  return new Date(Date.now() + fallbackOffsetDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
};

const suggestKeyFromName = (name) => {
  const words = (name || '').toUpperCase().replace(/[^A-Z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 6);
  const acronym = words.map((w) => w[0]).join('');
  if (acronym.length >= 2) return acronym.slice(0, 8);
  return words.join('').slice(0, 8);
};

const buildInitialState = (project, canManageBudget) => {
  if (!project) {
    return {
      practiceGroup: null,
      function: null,
      program: null,
      name: '',
      key: '',
      description: '',
      projectManagerId: '',
      clientName: '',
      startDate: toDateInput(null, 0),
      endDate: toDateInput(null, 60),
      priority: 'Medium',
      status: 'Planning',
      ...(canManageBudget ? { budget: '' } : {}),
      plannedHours: '',
      visibility: 'private',
      members: [],
    };
  }

  return {
    practiceGroup: project.practiceGroup?.code ? { code: project.practiceGroup.code, name: project.practiceGroup.name } : null,
    function: project.function?.code ? { code: project.function.code, name: project.function.name } : null,
    program: project.program?.code ? { code: project.program.code, name: project.program.name } : null,
    name: project.name || '',
    key: project.key || '',
    description: project.description || '',
    projectManagerId: project.projectManagerId?._id || project.projectManagerId || '',
    clientName: project.clientName || '',
    startDate: toDateInput(project.startDate, 0),
    endDate: toDateInput(project.endDate, 60),
    priority: project.priority || 'Medium',
    status: project.status || 'Active',
    ...(canManageBudget ? { budget: project.budget ?? 0 } : {}),
    plannedHours: project.plannedHours ?? '',
    visibility: project.visibility || 'private',
    members: (project.members || []).map((m) => String(m._id || m)),
  };
};

export const ProjectFormModal = ({
  isOpen,
  onClose,
  project = null,
  onSuccess,
}) => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const canManageBudget = canSeeProjectBudget(currentUser);
  const isAdmin = isAdminOrPM(currentUser);
  const isEdit = Boolean(project?._id);

  const [users, setUsers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [formData, setFormData] = useState(() => buildInitialState(project, canManageBudget));
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [keyCheck, setKeyCheck] = useState({ checking: false, available: null, validFormat: true, message: '' });

  // Subprojects repeatable state
  const [subprojectRows, setSubprojectRows] = useState([]);
  const [initialSubSnapshot, setInitialSubSnapshot] = useState('[]');
  const [hasLinkedItems, setHasLinkedItems] = useState(Boolean(project?.hasLinkedItems));

  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const init = buildInitialState(project, canManageBudget);
    setFormData(init);
    setInitialSnapshot(JSON.stringify(init));
    setKeyManuallyEdited(Boolean(isEdit || init.key));
    setKeyCheck({ checking: false, available: null, validFormat: true, message: '' });
    setFormError('');
    setMemberSearch('');

    const loadMeta = async () => {
      try {
        const usersRes = await api.get('/users?limit=100');
        setUsers(usersRes.data || []);

        if (project?._id) {
          const [subsRes, detailRes] = await Promise.all([
            api.get(`/subprojects?projectId=${project._id}`),
            api.get(`/projects/${project._id}`),
          ]);
          const rows = (subsRes.data || []).map((s) => ({
            _id: s._id,
            code: s.code || '',
            name: s.name || '',
            status: s.status || 'Active',
            isExisting: true,
          }));
          setSubprojectRows(rows);
          setInitialSubSnapshot(JSON.stringify(rows));
          setHasLinkedItems(Boolean(detailRes.data?.hasLinkedItems));
        } else {
          setSubprojectRows([]);
          setInitialSubSnapshot('[]');
          setHasLinkedItems(false);
        }
      } catch (err) {
        console.error('Failed to load project form metadata:', err);
      }
    };
    loadMeta();
  }, [isOpen, project, canManageBudget, isEdit]);

  // Live Project Key uniqueness check
  useEffect(() => {
    if (!isOpen) return;
    const key = (formData.key || '').trim().toUpperCase();
    if (!key) {
      setKeyCheck({ checking: false, available: null, validFormat: true, message: '' });
      return;
    }
    if (isEdit && key === (project?.key || '').toUpperCase()) {
      setKeyCheck({ checking: false, available: true, validFormat: true, message: 'Current project key' });
      return;
    }
    const timer = setTimeout(async () => {
      setKeyCheck((prev) => ({ ...prev, checking: true }));
      try {
        const q = new URLSearchParams({ key });
        if (project?._id) q.append('excludeId', project._id);
        const res = await api.get(`/projects/check-key?${q.toString()}`);
        setKeyCheck({
          checking: false,
          available: res.available,
          validFormat: res.validFormat,
          message: res.message || '',
        });
      } catch {
        setKeyCheck((prev) => ({ ...prev, checking: false }));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [formData.key, isOpen, isEdit, project]);

  const isDirty = useMemo(() => {
    if (!isOpen) return false;
    return JSON.stringify(formData) !== initialSnapshot || JSON.stringify(subprojectRows) !== initialSubSnapshot;
  }, [isOpen, formData, initialSnapshot, subprojectRows, initialSubSnapshot]);

  // Subproject duplicate code detection
  const duplicateSubCodes = useMemo(() => {
    const counts = {};
    subprojectRows.forEach((r) => {
      const c = (r.code || '').trim().toUpperCase();
      if (c) counts[c] = (counts[c] || 0) + 1;
    });
    return new Set(Object.keys(counts).filter((c) => counts[c] > 1));
  }, [subprojectRows]);

  const filteredUsers = useMemo(() => {
    if (!memberSearch.trim()) return users;
    const q = memberSearch.toLowerCase();
    return users.filter(
      (u) =>
        u.name?.toLowerCase().includes(q) ||
        u.designation?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q)
    );
  }, [users, memberSearch]);

  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u._id,
        label: u.name,
        sublabel: u.designation || u.email || u.role,
      })),
    [users]
  );

  const toggleMember = (uid) => {
    const idStr = String(uid);
    if (formData.projectManagerId && String(formData.projectManagerId) === idStr) {
      return;
    }
    setFormData((prev) => {
      const exists = prev.members.includes(idStr);
      return {
        ...prev,
        members: exists ? prev.members.filter((m) => m !== idStr) : [...prev.members, idStr],
      };
    });
  };

  const handleManagerChange = (pmId) => {
    setFormData((prev) => {
      const nextMembers = pmId && !prev.members.includes(pmId) ? [...prev.members, pmId] : prev.members;
      return { ...prev, projectManagerId: pmId, members: nextMembers };
    });
  };

  const addSubprojectRow = () => {
    setSubprojectRows((prev) => [...prev, { code: '', name: '', status: 'Active', isExisting: false }]);
  };

  const updateSubprojectRow = (index, field, val) => {
    setSubprojectRows((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, [field]: field === 'code' ? val.toUpperCase() : val } : row
      )
    );
  };

  const handleRemoveOrToggleSubproject = async (index, action = 'delete') => {
    const row = subprojectRows[index];
    if (!row) return;

    if (!row.isExisting || !row._id) {
      setSubprojectRows((prev) => prev.filter((_, idx) => idx !== index));
      return;
    }

    try {
      if (action === 'toggle') {
        const res = await api.patch(`/subprojects/${row._id}/status`);
        const nextStatus = res.data?.status || (row.status === 'Inactive' ? 'Active' : 'Inactive');
        setSubprojectRows((prev) =>
          prev.map((r, idx) => (idx === index ? { ...r, status: nextStatus } : r))
        );
        toast.success(`Subproject ${row.code} set to ${nextStatus}.`);
      } else {
        await api.delete(`/subprojects/${row._id}`);
        setSubprojectRows((prev) => prev.filter((_, idx) => idx !== index));
        toast.success(`Subproject ${row.code} deleted.`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Subproject action failed');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const isLegacyUnclassified =
      isEdit && !project?.practiceGroup?.code && !formData.practiceGroup?.code && !formData.function?.code && !formData.program?.code;

    if (!isLegacyUnclassified) {
      if (!formData.practiceGroup?.code || !formData.function?.code || !formData.program?.code) {
        setFormError('Practice Group, Function, and Program are required.');
        return;
      }
    }

    if (!formData.name.trim()) {
      setFormError('Project Name is required.');
      return;
    }

    const cleanKey = formData.key.trim().toUpperCase();
    if (!isEdit || (isAdmin && cleanKey !== (project?.key || '').toUpperCase())) {
      if (!/^[A-Z0-9]{2,12}$/.test(cleanKey)) {
        setFormError('Project Key must be 2-12 uppercase alphanumeric characters.');
        return;
      }
      if (keyCheck.available === false) {
        setFormError(keyCheck.message || 'Project Key is already in use.');
        return;
      }
    }

    if (duplicateSubCodes.size > 0) {
      setFormError(`Duplicate Sub Project code(s): ${Array.from(duplicateSubCodes).join(', ')}`);
      return;
    }

    for (const row of subprojectRows) {
      const c = row.code.trim();
      const n = row.name.trim();
      if ((c && !n) || (!c && n)) {
        setFormError('Each Sub Project requires both a Code and a Name.');
        return;
      }
    }

    if (!formData.startDate || !formData.endDate) {
      setFormError('Start Date and End Date are required.');
      return;
    }
    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      setFormError('End Date cannot be before Start Date.');
      return;
    }

    setFormLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description,
        projectManagerId: formData.projectManagerId || undefined,
        clientName: formData.clientName.trim(),
        startDate: formData.startDate,
        endDate: formData.endDate,
        priority: formData.priority,
        status: formData.status,
        plannedHours: formData.plannedHours === '' ? 0 : Number(formData.plannedHours) || 0,
        visibility: formData.visibility,
        members: formData.members,
      };

      if (!isLegacyUnclassified) {
        payload.practiceGroup = { code: formData.practiceGroup.code, name: formData.practiceGroup.name };
        payload.function = { code: formData.function.code, name: formData.function.name };
        payload.program = { code: formData.program.code, name: formData.program.name };
      }

      if (!isEdit || isAdmin) {
        payload.key = cleanKey;
      }
      if (canManageBudget && formData.budget !== '' && formData.budget !== undefined) {
        payload.budget = Number(formData.budget) || 0;
      }

      const activeSubs = subprojectRows
        .filter((r) => r.code.trim() && r.name.trim())
        .map((r) => ({ ...r, code: r.code.trim().toUpperCase(), name: r.name.trim() }));

      if (!isEdit && activeSubs.length > 0) {
        payload.subprojects = activeSubs.map((s) => ({ code: s.code, name: s.name }));
      }

      const res = isEdit
        ? await api.put(`/projects/${project._id}`, payload)
        : await api.post('/projects', payload);

      const saved = res.data || res;
      const warnings = res.warnings || [];

      // Sync subproject creates / updates in edit mode
      if (isEdit && saved?._id) {
        for (const row of activeSubs) {
          if (row.isExisting && row._id) {
            await api.put(`/subprojects/${row._id}`, { code: row.code, name: row.name, status: row.status });
          } else {
            await api.post('/subprojects', { projectId: saved._id, code: row.code, name: row.name });
          }
        }
      }

      toast.success(isEdit ? 'Project updated successfully.' : 'Project created successfully.');
      if (warnings.length > 0) {
        toast.warning(warnings.join(' '));
      }

      window.dispatchEvent(new CustomEvent('projecthub:project-updated', { detail: saved }));
      onClose?.();
      if (onSuccess) await onSuccess(saved);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to save project');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit Project (${project?.key || ''})` : 'Create New Project'}
      subtitle={
        isEdit
          ? 'Update classification, project metadata, sub projects, delivery dates, and staffing'
          : 'Configure classification, unique project key, sub projects, and target dates'
      }
      maxWidth="max-w-4xl"
      hasUnsavedChanges={isDirty && !formLoading}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
            {formError}
          </div>
        )}

        {/* Section 1: Classification */}
        <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-3">
          <h4 className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-brand-600" />
            Classification
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Practice Group *</label>
              <CreatableClassificationCombobox
                level="practiceGroup"
                value={formData.practiceGroup}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    practiceGroup: val,
                    function: null,
                    program: null,
                  }))
                }
                placeholder="Type or select Practice Group..."
                testId="select-practice-group"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Function *</label>
              <CreatableClassificationCombobox
                level="function"
                value={formData.function}
                practiceGroupCode={formData.practiceGroup?.code || ''}
                disabled={!formData.practiceGroup?.code}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    function: val,
                    program: null,
                  }))
                }
                placeholder={formData.practiceGroup?.code ? 'Type or select Function...' : 'Select Practice Group first'}
                testId="select-function"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Program *</label>
              <CreatableClassificationCombobox
                level="program"
                value={formData.program}
                practiceGroupCode={formData.practiceGroup?.code || ''}
                functionCode={formData.function?.code || ''}
                disabled={!formData.function?.code}
                onChange={(val) =>
                  setFormData((prev) => ({
                    ...prev,
                    program: val,
                  }))
                }
                placeholder={formData.function?.code ? 'Type or select Program...' : 'Select Function first'}
                testId="select-program"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Project Core */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => {
                const nextName = e.target.value;
                setFormData((prev) => ({
                  ...prev,
                  name: nextName,
                  ...(!isEdit && !keyManuallyEdited ? { key: suggestKeyFromName(nextName) } : {}),
                }));
              }}
              placeholder="e.g. NextGen Mobile Banking"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project Key * (2-12 chars)
            </label>
            <input
              type="text"
              required
              maxLength={12}
              disabled={isEdit && !isAdmin}
              value={formData.key}
              onChange={(e) => {
                setKeyManuallyEdited(true);
                setFormData({ ...formData, key: e.target.value.toUpperCase() });
              }}
              placeholder="NMB"
              title={isEdit && !isAdmin ? 'Only Administrators can change Project Key after creation' : 'Unique alphanumeric Project Key'}
              className={`w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none font-mono uppercase ${
                isEdit && !isAdmin ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''
              }`}
            />
            {formData.key.trim() && (
              <div className="mt-1 flex items-center gap-1 text-[10px]">
                {keyCheck.checking ? (
                  <span className="text-slate-400">Checking uniqueness…</span>
                ) : keyCheck.available === true ? (
                  <span className="text-emerald-600 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {keyCheck.message || 'Available'}
                  </span>
                ) : keyCheck.available === false ? (
                  <span className="text-rose-600 inline-flex items-center gap-1">
                    <XCircle className="w-3 h-3" /> {keyCheck.message}
                  </span>
                ) : null}
              </div>
            )}
            {isEdit && isAdmin && hasLinkedItems && formData.key.toUpperCase() !== (project?.key || '').toUpperCase() && (
              <p className="mt-1 text-[10px] text-amber-700 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0" /> Existing tasks/proposals remain linked via ID.
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Project Description
          </label>
          <textarea
            rows={2}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Scope, technical stack, and business objectives..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
          />
        </div>

        {/* Section 3: Client & Ownership */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Client / Business Unit
            </label>
            <input
              type="text"
              value={formData.clientName}
              onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
              placeholder="e.g. Apex Global Markets"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Project Manager
            </label>
            <SearchableDropdown
              options={userOptions}
              value={formData.projectManagerId}
              onChange={(val) => handleManagerChange(val || '')}
              placeholder="Assign Project Manager..."
              searchPlaceholder="Search users..."
            />
          </div>
        </div>

        {/* Section 4: Delivery & Financial Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Start Date *
            </label>
            <input
              type="date"
              required
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              End Date *
            </label>
            <input
              type="date"
              required
              value={formData.endDate}
              min={formData.startDate || undefined}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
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
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
            >
              <option value="Planning">Planning</option>
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
              {isEdit && <option value="Archived">Archived</option>}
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

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Planned Hours
            </label>
            <input
              type="number"
              min="0"
              value={formData.plannedHours}
              onChange={(e) => setFormData({ ...formData, plannedHours: e.target.value })}
              placeholder="e.g. 1200"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Visibility
            </label>
            <select
              value={formData.visibility}
              onChange={(e) => setFormData({ ...formData, visibility: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
            >
              <option value="private">Private (Assigned Members)</option>
              <option value="public">Public (Organization)</option>
            </select>
          </div>

          {canManageBudget && (
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Budget ($)
              </label>
              <input
                type="number"
                min="0"
                value={formData.budget}
                onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                placeholder="100000"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>
          )}
        </div>

        {/* Section 5: Sub Projects (Optional) */}
        <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-slate-800">Sub Projects (Optional)</h4>
              <p className="text-[11px] text-slate-500">Define workstreams or sub-projects under this project key.</p>
            </div>
            <Button
              type="button"
              size="xs"
              variant="secondary"
              icon={Plus}
              onClick={addSubprojectRow}
              data-testid="add-subproject-row-btn"
            >
              Add Sub Project
            </Button>
          </div>

          {subprojectRows.length === 0 ? (
            <p className="text-[11px] text-slate-400 italic">No sub projects added.</p>
          ) : (
            <div className="space-y-2">
              {subprojectRows.map((row, idx) => {
                const normalized = row.code.trim().toUpperCase();
                const isDup = Boolean(normalized && duplicateSubCodes.has(normalized));
                return (
                  <div key={row._id || `new-${idx}`} className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="w-full sm:w-44">
                      <input
                        type="text"
                        maxLength={20}
                        value={row.code}
                        onChange={(e) => updateSubprojectRow(idx, 'code', e.target.value)}
                        placeholder="Sub Project Code"
                        className={`w-full px-2.5 py-1.5 text-xs border rounded outline-none font-mono uppercase bg-white ${
                          isDup ? 'border-rose-400 bg-rose-50' : 'border-slate-300 focus:border-brand-500'
                        }`}
                      />
                    </div>
                    <div className="flex-1">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateSubprojectRow(idx, 'name', e.target.value)}
                        placeholder="Sub Project Name"
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded outline-none focus:border-brand-500 bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {row.isExisting && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOrToggleSubproject(idx, 'toggle')}
                          className={`px-2 py-1 rounded text-[11px] font-medium border ${
                            row.status === 'Inactive'
                              ? 'bg-slate-100 text-slate-500 border-slate-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                          title="Toggle Active/Inactive"
                        >
                          <Power className="w-3 h-3 inline mr-1" />
                          {row.status === 'Inactive' ? 'Inactive' : 'Active'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveOrToggleSubproject(idx, 'delete')}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50"
                        title="Remove Sub Project"
                        aria-label="Remove Sub Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {isDup && <span className="text-[10px] text-rose-600">Duplicate code</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Team Members Multi-select */}
        <div className="border border-slate-200 rounded-lg p-3 bg-slate-50/50 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-slate-500" />
              Project Members ({formData.members.length} selected)
            </label>
            <div className="relative w-48">
              <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Filter members..."
                className="w-full pl-7 pr-2 py-1 text-[11px] bg-white border border-slate-200 rounded outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
            {filteredUsers.map((u) => {
              const uid = String(u._id);
              const isPM = String(formData.projectManagerId) === uid;
              const checked = isPM || formData.members.includes(uid);
              return (
                <label
                  key={uid}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded border text-[11px] cursor-pointer transition-colors ${
                    checked
                      ? 'bg-brand-50/70 border-brand-200 text-slate-800'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={isPM}
                    onChange={() => toggleMember(uid)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  <span className="truncate font-medium flex-1">{u.name}</span>
                  {isPM && (
                    <span className="text-[10px] font-semibold text-brand-700 bg-brand-100 px-1.5 py-0.2 rounded">
                      PM
                    </span>
                  )}
                </label>
              );
            })}
          </div>
          {isEdit && (
            <p className="text-[11px] text-slate-500">
              Removing a member with open tasks keeps their tasks assigned.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              if (isDirty) {
                const confirmed = await confirmDialog({
                  title: 'Unsaved Changes',
                  message: 'You have unsaved changes. Discard them and close?',
                  confirmText: 'Discard Changes',
                  cancelText: 'Keep Editing',
                  variant: 'warning',
                });
                if (!confirmed) return;
              }
              onClose?.();
            }}
            disabled={formLoading}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
            {formLoading ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
