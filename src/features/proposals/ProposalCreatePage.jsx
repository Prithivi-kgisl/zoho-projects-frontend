import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { SearchableDropdown } from '../../components/common/SearchableDropdown';
import { ProjectClassificationSummary } from '../../components/common/ProjectClassificationSummary';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/Badge';
import { getMapped4Stages } from '../../utils/stageMapper';
import {
  ArrowLeft,
  Save,
  Send,
  Layers,
  FileText,
  Upload,
  Trash2,
  CheckCircle2,
  Briefcase,
  UserCheck,
  ShieldAlert,
  Users,
  Check,
  AlertTriangle,
  HelpCircle,
  Clock,
  Sparkles,
} from 'lucide-react';

export const ProposalCreatePage = () => {
  const navigate = useNavigate();
  const { id } = useParams(); // If editing / revising
  const [searchParams] = useSearchParams();
  const prefillStatementId = searchParams.get('statementId');

  const currentUser = useSelector((state) => state.auth?.user);

  const [projects, setProjects] = useState([]);
  const [subprojects, setSubprojects] = useState([]);
  const [problemStatements, setProblemStatements] = useState([]);
  const [selectedProjectMeta, setSelectedProjectMeta] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [activeNavSection, setActiveNavSection] = useState('section-project');

  // Staged files to upload after creation
  const [stagedFiles, setStagedFiles] = useState({
    problemStatement: [],
    solution: [],
  });

  const [formData, setFormData] = useState({
    projectId: '',
    subprojectId: '',
    problemStatementId: '',
    title: '',
    priority: 'Medium',
    category: 'Process Inefficiency',
    stages: {
      problemAndRootCause: {
        painPoint: '',
        businessImpact: '',
        rootCause: '',
      },
      proposedSolution: {
        solutionDescription: '',
        howItSolves: '',
        expectedOutcome: '',
      },
      implementationAndRisks: {
        technicalApproach: '',
        risksAndMitigation: '',
        dependencies: '',
      },
      resourcesTimelineBenefits: {
        requiredResources: '',
        estimatedTimeline: '',
        expectedBenefits: '',
      },
    },
  });

  // Always scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [id]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  // Fetch available projects
  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await api.get('/projects');
        const list = res.data?.data || res.data || [];
        setProjects(list);

        // If editing an existing proposal
        if (id) {
          setIsLoading(true);
          const propRes = await api.get(`/proposals/${id}`);
          const prop = propRes.data?.data || propRes.data;
          if (prop) {
            const mapped = getMapped4Stages(prop);

            setFormData({
              projectId: prop.projectId?._id || prop.projectId || '',
              subprojectId: prop.subprojectId?._id || prop.subprojectId || '',
              problemStatementId: prop.problemStatementId?._id || prop.problemStatementId || '',
              title: prop.title || '',
              priority: prop.priority || 'Medium',
              category: prop.category || 'Process Inefficiency',
              stages: {
                problemAndRootCause: {
                  painPoint: mapped.stage1.painPoint || prop.painPoint || '',
                  businessImpact: mapped.stage1.businessImpact || '',
                  rootCause: mapped.stage1.rootCause || '',
                },
                proposedSolution: {
                  solutionDescription: mapped.stage2.solutionDescription || prop.description || '',
                  howItSolves: mapped.stage2.howItSolves || '',
                  expectedOutcome: mapped.stage2.expectedOutcome || prop.expectedImprovement || '',
                },
                implementationAndRisks: {
                  technicalApproach: mapped.stage3.technicalApproach || '',
                  risksAndMitigation: mapped.stage3.risksAndMitigation || '',
                  dependencies: mapped.stage3.dependencies || '',
                },
                resourcesTimelineBenefits: {
                  requiredResources: mapped.stage4.requiredResources || '',
                  estimatedTimeline: mapped.stage4.estimatedTimeline || '',
                  expectedBenefits: mapped.stage4.expectedBenefits || '',
                },
              },
            });

            if (prop.projectId) {
              await loadProjectDetails(prop.projectId._id || prop.projectId, list, false);
            }
          }
          setIsLoading(false);
        } else if (prefillStatementId) {
          const stmtRes = await api.get(`/problem-statements/${prefillStatementId}`);
          const stmt = stmtRes.data?.data || stmtRes.data;
          if (stmt) {
            setFormData((prev) => ({
              ...prev,
              projectId: stmt.projectId?._id || stmt.projectId || '',
              subprojectId: stmt.subprojectId?._id || stmt.subprojectId || '',
              problemStatementId: stmt._id,
              title: `Proposal for: ${stmt.title}`,
              priority: stmt.priority || 'Medium',
              category: stmt.category || 'Process Inefficiency',
              stages: {
                ...prev.stages,
                problemAndRootCause: {
                  ...prev.stages.problemAndRootCause,
                  painPoint: stmt.description || '',
                },
              },
            }));
            if (stmt.projectId) {
              await loadProjectDetails(stmt.projectId._id || stmt.projectId, list, false);
            }
          }
        } else if (list.length > 0 && !formData.projectId) {
          handleProjectSelect(list[0]._id, list);
        }
      } catch (err) {
        console.error(err);
        setToastMessage({ type: 'error', text: 'Failed to load projects' });
        setIsLoading(false);
      }
    };
    fetchProjects();
    const onProjectUpdated = () => fetchProjects();
    window.addEventListener('projecthub:project-updated', onProjectUpdated);
    return () => window.removeEventListener('projecthub:project-updated', onProjectUpdated);
  }, [id, prefillStatementId]);

  const loadProjectDetails = async (projId, currentProjects = projects, resetSub = true) => {
    const proj = currentProjects.find((p) => String(p._id) === String(projId));
    setSelectedProjectMeta(proj || null);

    if (resetSub) {
      setFormData((prev) => ({ ...prev, subprojectId: '', problemStatementId: '' }));
    }

    if (!projId) {
      setSubprojects([]);
      setProblemStatements([]);
      return;
    }

    try {
      const [subsRes, psRes] = await Promise.all([
        api.get(`/subprojects?projectId=${projId}`),
        api.get(`/problem-statements?projectId=${projId}&status=Open`),
      ]);
      setSubprojects(subsRes.data?.data || subsRes.data || []);
      setProblemStatements(psRes.data?.data || psRes.data || []);
    } catch (err) {
      console.error('Error fetching subprojects/problem statements:', err);
    }
  };

  const handleProjectSelect = (projId, currentProjects = projects) => {
    setFormData((prev) => ({ ...prev, projectId: projId }));
    loadProjectDetails(projId, currentProjects, true);
    if (fieldErrors.projectId) {
      setFieldErrors((prev) => ({ ...prev, projectId: null }));
    }
  };

  const handleLinkStatement = (statementId) => {
    setFormData((prev) => ({ ...prev, problemStatementId: statementId }));
    const stmt = problemStatements.find((s) => s._id === statementId);
    if (stmt) {
      setFormData((prev) => ({
        ...prev,
        title: prev.title || `Proposal: ${stmt.title}`,
        category: stmt.category || prev.category,
        priority: stmt.priority || prev.priority,
        subprojectId: stmt.subprojectId?._id || stmt.subprojectId || prev.subprojectId,
        stages: {
          ...prev.stages,
          problemAndRootCause: {
            ...prev.stages.problemAndRootCause,
            painPoint: prev.stages.problemAndRootCause.painPoint || stmt.description || '',
          },
        },
      }));
    }
  };

  const handleStageFieldChange = (stageName, field, value) => {
    setFormData((prev) => ({
      ...prev,
      stages: {
        ...prev.stages,
        [stageName]: {
          ...prev.stages[stageName],
          [field]: value,
        },
      },
    }));
    if (fieldErrors[`${stageName}.${field}`]) {
      setFieldErrors((prev) => ({ ...prev, [`${stageName}.${field}`]: null }));
    }
  };

  const handleFileChange = (category, files) => {
    const newFiles = Array.from(files);
    setStagedFiles((prev) => ({
      ...prev,
      [category]: [...prev[category], ...newFiles].slice(0, 10),
    }));
  };

  const removeStagedFile = (category, index) => {
    setStagedFiles((prev) => ({
      ...prev,
      [category]: prev[category].filter((_, i) => i !== index),
    }));
  };

  const scrollToSection = (secId) => {
    setActiveNavSection(secId);
    const elem = document.getElementById(secId);
    if (elem) {
      const yOffset = -120;
      const y = elem.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  // Validation of essential fields
  const validateForm = (isSubmit = false) => {
    const errors = {};
    if (!formData.projectId) {
      errors.projectId = 'Project selection is required.';
    }
    if (!formData.title || !formData.title.trim()) {
      errors.title = 'Proposal title is required.';
    }

    if (isSubmit) {
      const pain = formData.stages.problemAndRootCause.painPoint?.trim();
      const sol = formData.stages.proposedSolution.solutionDescription?.trim();

      if (!pain) {
        errors['problemAndRootCause.painPoint'] = 'Client Pain Point & Problem Statement is required.';
      }
      if (!sol) {
        errors['proposedSolution.solutionDescription'] = 'Proposed Solution Description is required.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit handler
  const handleSubmit = async (submitImmediately = false) => {
    const isValid = validateForm(submitImmediately);
    if (!isValid) {
      setToastMessage({
        type: 'error',
        text: submitImmediately
          ? 'Please complete the essential required fields highlighted in red before submitting.'
          : 'Please select a Project and enter a Proposal Title.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSubmitting(true);
    setToastMessage(null);

    // Sync legacy root fields so search and summaries work
    const payload = {
      ...formData,
      painPoint: formData.stages.problemAndRootCause.painPoint || '',
      description: formData.stages.proposedSolution.solutionDescription || '',
      expectedImprovement: formData.stages.proposedSolution.expectedOutcome || '',
      submitImmediately,
    };

    try {
      let savedProposal = null;

      if (id) {
        const res = await api.put(`/proposals/${id}`, payload);
        savedProposal = res.data?.data || res.data;
      } else {
        const res = await api.post('/proposals', payload);
        savedProposal = res.data?.data || res.data;
      }

      const propId = savedProposal?._id || id;
      const uploadBatch = [
        ...stagedFiles.problemStatement.map((file) => ({ file, category: 'PROBLEM_STATEMENT' })),
        ...stagedFiles.solution.map((file) => ({ file, category: 'SOLUTION' })),
      ];
      if (propId && uploadBatch.length > 0) {
        for (const { file, category } of uploadBatch) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('category', category);
          try {
            await api.post(`/proposals/${propId}/documents`, fd);
          } catch (uploadErr) {
            const detail = uploadErr.response?.data?.message || uploadErr.message || 'Upload failed';
            throw new Error(`Failed to upload attachment "${file.name}": ${detail}`);
          }
        }
      }

      if (id && submitImmediately) {
        await api.post(`/proposals/${id}/submit`);
      }

      setToastMessage({
        type: 'success',
        text: submitImmediately
          ? 'Solution Proposal submitted successfully for approval review!'
          : 'Proposal draft saved successfully!',
      });

      setTimeout(() => {
        navigate(`/proposals/${savedProposal._id || id}`);
      }, 1100);
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.message || err.message || 'Failed to save proposal';
      setToastMessage({ type: 'error', text: errMsg });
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

  const statementOptions = problemStatements.map((stmt) => ({
    value: stmt._id,
    label: stmt.title,
    sublabel: stmt.statementId || stmt.category,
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

  const navSteps = [
    { id: 'section-project', label: 'Project & Client' },
    { id: 'section-stage1', label: '1. Problem & Root Cause' },
    { id: 'section-stage2', label: '2. Proposed Solution' },
    { id: 'section-stage3', label: '3. Implementation & Risks' },
    { id: 'section-stage4', label: '4. Resources & Timeline' },
    { id: 'section-documents', label: '5. Attachments' },
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading proposal details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-36">
      {/* Top Header Bar (z-[900]) */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-[900] shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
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
            <div className="h-5 w-px bg-slate-200 hidden sm:block" />
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                {id ? 'Edit Solution Proposal' : 'Draft New Solution Proposal'}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Streamlined 4-stage engineering specification with comfortable, auto-expanding textareas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              {id ? 'Editing Mode' : 'New Draft'}
            </span>
          </div>
        </div>

        {/* Sticky Step Quick-Navigation Bar */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 border-t border-slate-100 bg-slate-50/80">
          <div className="flex items-center space-x-2 sm:space-x-4 overflow-x-auto py-2 text-xs font-medium text-slate-600">
            {navSteps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => scrollToSection(step.id)}
                className={`py-1 px-3 rounded-lg whitespace-nowrap transition-all ${
                  activeNavSection === step.id
                    ? 'bg-white text-brand-600 font-bold shadow-2xs border border-slate-200'
                    : 'hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Form Body (Max-width ~1100px) */}
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Floating / Top Alert Toast */}
        {toastMessage && (
          <div
            className={`p-4 rounded-xl border flex items-start gap-3 shadow-md animate-in fade-in duration-200 ${
              toastMessage.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {toastMessage.type === 'error' ? (
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="text-sm font-semibold">
                {toastMessage.type === 'error' ? 'Notice' : 'Success'}
              </p>
              <p className="text-xs mt-0.5">{toastMessage.text}</p>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-xs font-semibold hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Header Summary Strip */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {/* Proposal ID (Read-only) */}
            <div className="flex flex-col justify-center h-14 bg-slate-50 border border-slate-200 rounded-lg px-4">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Proposal ID</span>
              <span className="text-sm font-mono font-bold text-slate-800">
                {id ? (formData.proposalId || id) : 'Auto-generated'}
              </span>
            </div>

            {/* Status (Badge, Draft) */}
            <div className="flex flex-col justify-center h-14 bg-slate-50 border border-slate-200 rounded-lg px-4">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Status</span>
              <div>
                <StatusBadge status={formData.status || 'Draft'} />
              </div>
            </div>

            {/* Priority (Select) */}
            <div className="flex flex-col justify-center h-14 bg-slate-50 border border-slate-200 rounded-lg px-4">
              <label htmlFor="proposal-priority-select" className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">
                Priority
              </label>
              <select
                id="proposal-priority-select"
                value={formData.priority || 'Medium'}
                onChange={(e) => setFormData((prev) => ({ ...prev, priority: e.target.value }))}
                className="bg-transparent text-xs font-semibold text-slate-800 outline-none cursor-pointer py-0.5"
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
                <option value="Critical">Critical Priority</option>
              </select>
            </div>
          </div>
        </div>

        {/* SECTION 1: Project & Client Information */}
        <div id="section-project" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Briefcase className="w-5 h-5 text-brand-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Project & Client Association</h2>
              <p className="text-xs text-slate-500">Associate proposal with your project, subproject, and client.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project <span className="text-rose-500">*</span>
              </label>
              <SearchableDropdown
                options={projectOptions}
                value={formData.projectId}
                onChange={handleProjectSelect}
                placeholder="Search and select project..."
                searchPlaceholder="Type project name or key..."
                error={fieldErrors.projectId}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Subproject / Stream <span className="text-slate-400 font-normal">(Optional)</span>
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

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Client Organization <span className="text-xs text-slate-400 font-normal">(Auto-filled)</span>
              </label>
              <input
                type="text"
                readOnly
                value={selectedProjectMeta?.clientName || 'N/A (Auto-filled from project)'}
                className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Manager <span className="text-xs text-slate-400 font-normal">(Auto-filled)</span>
              </label>
              <div className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 flex items-center gap-2 cursor-not-allowed">
                <UserCheck className="w-4 h-4 text-slate-400" />
                <span className="truncate">
                  {selectedProjectMeta?.projectManagerId?.name ||
                    (typeof selectedProjectMeta?.projectManagerId === 'string'
                      ? 'Assigned Project Manager'
                      : 'None assigned')}
                </span>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Members <span className="text-xs text-slate-400 font-normal">(Assigned Team)</span>
              </label>
              <div className="min-h-[42px] p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap gap-1.5 items-center">
                {selectedProjectMeta?.members?.length > 0 ? (
                  selectedProjectMeta.members.map((m, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white border border-slate-200 text-slate-700 shadow-2xs"
                    >
                      <Users className="w-3 h-3 text-slate-400" />
                      {m.name || m.email || 'Member'}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 italic px-1">
                    No individual team members assigned directly
                  </span>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <ProjectClassificationSummary project={selectedProjectMeta} />
            </div>

            {problemStatements.length > 0 && (
              <div className="md:col-span-2 bg-amber-50/70 border border-amber-200 rounded-xl p-4">
                <label className="block text-xs font-bold text-amber-900 mb-1">
                  Link to Open Problem Statement (Optional)
                </label>
                <p className="text-xs text-amber-700 mb-2">
                  Selecting an open statement auto-populates title and pain point.
                </p>
                <SearchableDropdown
                  options={statementOptions}
                  value={formData.problemStatementId}
                  onChange={handleLinkStatement}
                  placeholder="Select open problem statement to link..."
                />
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Proposal Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, title: e.target.value }));
                  if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: null }));
                }}
                placeholder="e.g. Automated Regression Testing Suite and CI/CD Build Acceleration"
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-medium bg-white border rounded-lg outline-none transition-all ${
                  fieldErrors.title
                    ? 'border-rose-400 ring-2 ring-rose-100'
                    : 'border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
                }`}
              />
              {fieldErrors.title && <p className="text-xs text-rose-500 mt-1">{fieldErrors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
                <SearchableDropdown
                  options={categoryOptions}
                  value={formData.category}
                  onChange={(val) => setFormData((prev) => ({ ...prev, category: val }))}
                  placeholder="Select Category..."
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Priority</label>
                <SearchableDropdown
                  options={priorityOptions}
                  value={formData.priority}
                  onChange={(val) => setFormData((prev) => ({ ...prev, priority: val }))}
                  placeholder="Select Priority..."
                />
              </div>
            </div>
          </div>
        </div>

        {/* 4 STAGES IN A SINGLE-COLUMN FULL-WIDTH LAYOUT */}
        <div className="space-y-6">
          {/* STAGE 1 CARD: Problem & Root Cause */}
          <div id="section-stage1" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Stage 1: Problem & Root Cause</h2>
                  <p className="text-xs text-slate-500">
                    Client pain point, business impact, and underlying root cause.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Client Pain Point & Problem Statement <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    value={formData.stages.problemAndRootCause.painPoint}
                    onChange={(e) =>
                      handleStageFieldChange('problemAndRootCause', 'painPoint', e.target.value)
                    }
                    placeholder="Describe the exact friction, latency, manual work, or error rate currently experienced..."
                    className={`w-full min-h-[160px] p-3.5 text-sm bg-white border rounded-lg outline-none transition-all resize-y ${
                      fieldErrors['problemAndRootCause.painPoint']
                        ? 'border-rose-400 ring-2 ring-rose-100'
                        : 'border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
                    }`}
                  />
                  {fieldErrors['problemAndRootCause.painPoint'] && (
                    <p className="text-xs text-rose-500 mt-1">
                      {fieldErrors['problemAndRootCause.painPoint']}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Business Impact & Severity <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.problemAndRootCause.businessImpact}
                    onChange={(e) =>
                      handleStageFieldChange('problemAndRootCause', 'businessImpact', e.target.value)
                    }
                    placeholder="Operational, financial, or SLA consequences of leaving this unaddressed..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Root Cause Analysis <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.problemAndRootCause.rootCause}
                    onChange={(e) =>
                      handleStageFieldChange('problemAndRootCause', 'rootCause', e.target.value)
                    }
                    placeholder="Underlying structural reasons causing this issue..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STAGE 2 CARD: Proposed Solution */}
          <div id="section-stage2" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Stage 2: Proposed Solution</h2>
                  <p className="text-xs text-slate-500">
                    High-level concept, functional mechanism, and expected outcome.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Proposed Solution Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={5}
                    value={formData.stages.proposedSolution.solutionDescription}
                    onChange={(e) =>
                      handleStageFieldChange('proposedSolution', 'solutionDescription', e.target.value)
                    }
                    placeholder="Comprehensive technical description of the proposed feature, automation, or enhancement..."
                    className={`w-full min-h-[160px] p-3.5 text-sm bg-white border rounded-lg outline-none transition-all resize-y ${
                      fieldErrors['proposedSolution.solutionDescription']
                        ? 'border-rose-400 ring-2 ring-rose-100'
                        : 'border-slate-300 focus:border-brand-500 focus:ring-2 focus:ring-brand-100'
                    }`}
                  />
                  {fieldErrors['proposedSolution.solutionDescription'] && (
                    <p className="text-xs text-rose-500 mt-1">
                      {fieldErrors['proposedSolution.solutionDescription']}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    How It Solves the Problem <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.proposedSolution.howItSolves}
                    onChange={(e) =>
                      handleStageFieldChange('proposedSolution', 'howItSolves', e.target.value)
                    }
                    placeholder="Specific mechanisms through which this proposal eliminates friction..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Expected Outcome / To-Be State <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.proposedSolution.expectedOutcome}
                    onChange={(e) =>
                      handleStageFieldChange('proposedSolution', 'expectedOutcome', e.target.value)
                    }
                    placeholder="The target state once this solution is completed and deployed into production..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STAGE 3 CARD: Implementation & Risks */}
          <div id="section-stage3" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <span className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Stage 3: Implementation & Risks</h2>
                  <p className="text-xs text-slate-500">
                    Technical approach, technology stack, key risks, and dependencies.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Technical Approach, Tools & Integrations <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.implementationAndRisks.technicalApproach}
                    onChange={(e) =>
                      handleStageFieldChange('implementationAndRisks', 'technicalApproach', e.target.value)
                    }
                    placeholder="Frameworks, libraries, API designs, data schemas, CI/CD pipelines, or microservices used..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Key Risks & Mitigation Strategy <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.implementationAndRisks.risksAndMitigation}
                    onChange={(e) =>
                      handleStageFieldChange('implementationAndRisks', 'risksAndMitigation', e.target.value)
                    }
                    placeholder="Potential implementation hazards and rollback safeguards..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Dependencies & Prerequisites <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.implementationAndRisks.dependencies}
                    onChange={(e) =>
                      handleStageFieldChange('implementationAndRisks', 'dependencies', e.target.value)
                    }
                    placeholder="Upstream services, access credentials, client infrastructure, or environment prerequisites..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STAGE 4 CARD: Resources, Timeline & Benefits */}
          <div id="section-stage4" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                <span className="w-7 h-7 rounded-lg bg-purple-100 text-purple-800 text-xs font-bold flex items-center justify-center shrink-0">
                  4
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Stage 4: Resources, Timeline & Benefits</h2>
                  <p className="text-xs text-slate-500">
                    Staffing effort, delivery timeframe, cost savings, and business return.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Required Effort <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={formData.stages.resourcesTimelineBenefits.requiredResources}
                      onChange={(e) =>
                        handleStageFieldChange('resourcesTimelineBenefits', 'requiredResources', e.target.value)
                      }
                      placeholder="e.g. 2 developers, 3 weeks, 1 QA engineer..."
                      className="w-full min-h-[100px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Estimated Timeline <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      value={formData.stages.resourcesTimelineBenefits.estimatedTimeline}
                      onChange={(e) =>
                        handleStageFieldChange('resourcesTimelineBenefits', 'estimatedTimeline', e.target.value)
                      }
                      placeholder="e.g. Sprint 24 completion, Go-live Q3..."
                      className="w-full min-h-[100px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Expected Benefits (Time, Cost, Productivity ROI) <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={4}
                    value={formData.stages.resourcesTimelineBenefits.expectedBenefits}
                    onChange={(e) =>
                      handleStageFieldChange('resourcesTimelineBenefits', 'expectedBenefits', e.target.value)
                    }
                    placeholder="Projected hours saved per week, percentage error reduction, or financial savings..."
                    className="w-full min-h-[120px] p-3.5 text-sm bg-white border border-slate-300 rounded-lg outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 resize-y"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 5: Documents Attachment */}
        <div id="section-documents" className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Upload className="w-5 h-5 text-brand-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">5. Document Attachments</h2>
              <p className="text-xs text-slate-500">
                Attach reference files, mockups, or specifications (up to 10 files per category).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Problem Statement Docs */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Problem Documents ({stagedFiles.problemStatement.length}/10)
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>Choose Files</span>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileChange('problemStatement', e.target.files)}
                  />
                </label>
              </div>

              {stagedFiles.problemStatement.length === 0 ? (
                <div className="py-6 text-center border-2 border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
                  No problem statement files attached
                </div>
              ) : (
                <div className="space-y-2">
                  {stagedFiles.problemStatement.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-brand-500 shrink-0" />
                        <span className="truncate font-medium text-slate-700">{file.name}</span>
                        <span className="text-[11px] text-slate-400">
                          ({(file.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeStagedFile('problemStatement', idx)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Solution Docs */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Solution Architecture Docs ({stagedFiles.solution.length}/10)
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs">
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>Choose Files</span>
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileChange('solution', e.target.files)}
                  />
                </label>
              </div>

              {stagedFiles.solution.length === 0 ? (
                <div className="py-6 text-center border-2 border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
                  No solution architecture files attached
                </div>
              ) : (
                <div className="space-y-2">
                  {stagedFiles.solution.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span className="truncate font-medium text-slate-700">{file.name}</span>
                        <span className="text-[11px] text-slate-400">
                          ({(file.size / 1024).toFixed(0)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeStagedFile('solution', idx)}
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
        </div>
      </div>

      {/* STICKY BOTTOM ACTION BAR (z-[900]) */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 py-3.5 px-6 shadow-xl z-[900]">
        <div className="max-w-[1100px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 hidden sm:block">
            {isSubmitting ? (
              <span className="font-semibold text-brand-600 animate-pulse">
                Saving proposal changes...
              </span>
            ) : (
              <span>
                Fields marked with <span className="text-rose-500 font-bold">*</span> are required for submission.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => navigate('/proposals')}
            >
              Cancel
            </Button>

            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => handleSubmit(false)}
              className="flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>Save as Draft</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              disabled={isSubmitting}
              onClick={() => handleSubmit(true)}
              className="flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white shadow-md shadow-brand-500/20"
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'Submitting...' : 'Submit for Approval'}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
