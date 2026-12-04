import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { SearchableDropdown } from '../../components/common/SearchableDropdown';
import { ProjectClassificationSummary } from '../../components/common/ProjectClassificationSummary';
import { Button } from '../../components/common/Button';
import {
  ArrowLeft,
  Save,
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  Briefcase,
  AlertCircle,
} from 'lucide-react';

export const ProblemStatementCreatePage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector((state) => state.auth?.user);

  const [projects, setProjects] = useState([]);
  const [subprojects, setSubprojects] = useState([]);
  const [selectedProjectMeta, setSelectedProjectMeta] = useState(null);

  const [formData, setFormData] = useState({
    projectId: '',
    subprojectId: '',
    title: '',
    description: '',
    priority: 'Medium',
    category: 'Process Inefficiency',
  });

  const [stagedFiles, setStagedFiles] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await api.get('/projects');
        const list = res.data?.data || res.data || [];
        setProjects(list);
        if (list.length > 0) {
          handleProjectChange(list[0]._id, list);
        }
      } catch (err) {
        console.error('Failed to load projects', err);
      }
    };
    fetchProjects();
  }, []);

  const handleProjectChange = async (projId, currentProjects = projects) => {
    setFormData((prev) => ({ ...prev, projectId: projId, subprojectId: '' }));
    const proj = currentProjects.find((p) => String(p._id) === String(projId));
    setSelectedProjectMeta(proj || null);

    if (fieldErrors.projectId) {
      setFieldErrors((prev) => ({ ...prev, projectId: null }));
    }

    if (!projId) {
      setSubprojects([]);
      return;
    }

    try {
      const res = await api.get(`/subprojects?projectId=${projId}`);
      setSubprojects(res.data?.data || res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    setStagedFiles((prev) => [...prev, ...files].slice(0, 10));
  };

  const removeFile = (idx) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const validate = () => {
    const errors = {};
    if (!formData.projectId) errors.projectId = 'Project is required';
    if (!formData.title || !formData.title.trim()) errors.title = 'Title is required';
    if (!formData.description || !formData.description.trim()) errors.description = 'Description is required';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      setToastMessage({ type: 'error', text: 'Please fill in all required fields highlighted in red.' });
      return;
    }

    setIsSubmitting(true);
    setToastMessage(null);

    try {
      const res = await api.post('/problem-statements', formData);
      const created = res.data?.data || res.data;

      // Upload any staged files
      if (created?._id && stagedFiles.length > 0) {
        for (const file of stagedFiles) {
          const fd = new FormData();
          fd.append('file', file);
          await api.post(`/problem-statements/${created._id}/documents`, fd).catch(() => {});
        }
      }

      setToastMessage({ type: 'success', text: 'Problem statement registered successfully!' });
      setTimeout(() => {
        navigate('/proposals');
      }, 1000);
    } catch (err) {
      console.error(err);
      setToastMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to create problem statement',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const projectOptions = projects.map((p) => ({
    value: p._id,
    label: p.key ? `${p.key} · ${p.name}` : p.name,
    sublabel: p.program?.code ? `${p.practiceGroup?.code || ''} · ${p.program.code} · ${p.clientName || ''}` : (p.key || p.clientName),
    badge: p.status,
  }));

  const subprojectOptions = subprojects.map((s) => ({
    value: s._id,
    label: s.code ? `${s.code} – ${s.name}` : s.name,
    sublabel: s.code || s.program,
  }));

  const priorityOptions = [
    { value: 'Low', label: 'Low Priority' },
    { value: 'Medium', label: 'Medium Priority' },
    { value: 'High', label: 'High Priority' },
    { value: 'Critical', label: 'Critical Priority' },
  ];

  const categoryOptions = [
    { value: 'Process Inefficiency', label: 'Process Inefficiency' },
    { value: 'Technical Debt', label: 'Technical Debt' },
    { value: 'Automation Opportunity', label: 'Automation Opportunity' },
    { value: 'Cost Optimization', label: 'Cost Optimization' },
    { value: 'Security / Compliance', label: 'Security / Compliance' },
    { value: 'Other', label: 'Other' },
  ];

  return (
    <div className="min-h-screen bg-slate-50/60 pb-28">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/proposals')}
              className="flex items-center gap-1.5 text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <div className="h-5 w-px bg-slate-200" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Log New Problem Statement
              </h1>
              <p className="text-xs text-slate-500">
                Register a client friction, technical bottleneck, or automation candidate
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {toastMessage && (
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 shadow-md ${
              toastMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {toastMessage.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="text-sm font-semibold">
                {toastMessage.type === 'error' ? 'Notice' : 'Success'}
              </p>
              <p className="text-xs mt-0.5">{toastMessage.text}</p>
            </div>
          </div>
        )}

        {/* Form Card */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Briefcase className="w-5 h-5 text-brand-600" />
              <h2 className="text-base font-bold text-slate-900">
                Project & Scope
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Project <span className="text-rose-500">*</span>
                </label>
                <SearchableDropdown
                  options={projectOptions}
                  value={formData.projectId}
                  onChange={handleProjectChange}
                  placeholder="Select a project..."
                  searchPlaceholder="Search projects..."
                  error={fieldErrors.projectId}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Subproject / Stream (Optional)
                </label>
                <SearchableDropdown
                  options={subprojectOptions}
                  value={formData.subprojectId}
                  onChange={(val) => setFormData((prev) => ({ ...prev, subprojectId: val }))}
                  placeholder={
                    formData.projectId ? 'Select subproject (optional)...' : 'Select a project first'
                  }
                  disabled={!formData.projectId}
                  searchPlaceholder="Search subprojects..."
                />
              </div>
            </div>

            <ProjectClassificationSummary project={selectedProjectMeta} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Category
                </label>
                <SearchableDropdown
                  options={categoryOptions}
                  value={formData.category}
                  onChange={(val) => setFormData((prev) => ({ ...prev, category: val }))}
                  placeholder="Select Category..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Priority
                </label>
                <SearchableDropdown
                  options={priorityOptions}
                  value={formData.priority}
                  onChange={(val) => setFormData((prev) => ({ ...prev, priority: val }))}
                  placeholder="Select Priority..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Problem Statement Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, title: e.target.value }));
                  if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: null }));
                }}
                placeholder="e.g. Excessive Manual Data Reconciliation in Month-End Billing"
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm bg-white border rounded-lg outline-none ${
                  fieldErrors.title
                    ? 'border-rose-400 ring-2 ring-rose-100'
                    : 'border-slate-300 focus:border-brand-500'
                }`}
              />
              {fieldErrors.title && <p className="text-xs text-rose-500 mt-1">{fieldErrors.title}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Problem Description & Evidence <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={6}
                value={formData.description}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, description: e.target.value }));
                  if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: null }));
                }}
                placeholder="Detail the operational friction, impact on SLAs, estimated time lost, or client dissatisfaction..."
                className={`w-full p-3.5 text-sm bg-white border rounded-lg outline-none resize-y ${
                  fieldErrors.description
                    ? 'border-rose-400 ring-2 ring-rose-100'
                    : 'border-slate-300 focus:border-brand-500'
                }`}
              />
              {fieldErrors.description && (
                <p className="text-xs text-rose-500 mt-1">{fieldErrors.description}</p>
              )}
            </div>

            {/* Document Upload for Problem Statement */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Attached Reference Documents ({stagedFiles.length}/10)
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>Choose Files</span>
                  <input type="file" multiple className="hidden" onChange={handleFileChange} />
                </label>
              </div>

              {stagedFiles.length === 0 ? (
                <div className="py-6 text-center border-2 border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
                  No reference documents attached
                </div>
              ) : (
                <div className="space-y-2">
                  {stagedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-brand-500 flex-shrink-0" />
                        <span className="truncate font-medium text-slate-700">{file.name}</span>
                        <span className="text-[11px] text-slate-400">
                          ({(file.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom Bar */}
          <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-slate-200 py-3.5 px-6 shadow-xl z-40">
            <div className="max-w-5xl mx-auto flex items-center justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => navigate('/proposals')}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                className="bg-brand-600 hover:bg-brand-700 text-white"
              >
                <Save className="w-4 h-4 mr-1.5" />
                <span>{isSubmitting ? 'Registering...' : 'Register Problem Statement'}</span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
