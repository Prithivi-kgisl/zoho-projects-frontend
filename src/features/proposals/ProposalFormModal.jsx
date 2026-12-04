import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Layers, CheckCircle2, ChevronDown, ChevronRight, Send, Save } from 'lucide-react';

export const ProposalFormModal = ({
  isOpen,
  onClose,
  projects = [],
  editingProposal = null,
  prefillStatement = null,
  currentUser,
  onSaved,
}) => {
  const [subprojects, setSubprojects] = useState([]);
  const [problemStatements, setProblemStatements] = useState([]);
  const [activeStageAccordion, setActiveStageAccordion] = useState(1);
  const [selectedProjectMeta, setSelectedProjectMeta] = useState(null);

  const [formData, setFormData] = useState({
    projectId: '',
    subprojectId: '',
    problemStatementId: '',
    title: '',
    painPoint: '',
    description: '',
    currentProcess: '',
    expectedImprovement: '',
    priority: 'Medium',
    category: 'Process Inefficiency',
    stages: {
      problemIdentification: { details: '', impactLevel: 'Medium', affectedUsers: '' },
      rootCause: { analysis: '', underlyingCauses: [] },
      proposedSolution: { title: '', summary: '', description: '', solutionApproach: '' },
      technicalApproach: { architectureOverview: '', toolsTechnologies: [], implementationSteps: '' },
      riskAssessment: { identifiedRisks: [], mitigationStrategy: '' },
      resourcesAndEstimation: { estimatedEffortHours: 40, estimatedCost: 0, timelineWeeks: 2, requiredSkills: [] },
      expectedBenefits: { quantitativeRoi: '', qualitativeBenefits: '', businessValue: '' },
    },
  });

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingProposal) {
      setFormData({
        projectId: editingProposal.projectId?._id || editingProposal.projectId || '',
        subprojectId: editingProposal.subprojectId?._id || editingProposal.subprojectId || '',
        problemStatementId: editingProposal.problemStatementId?._id || editingProposal.problemStatementId || '',
        title: editingProposal.title || '',
        painPoint: editingProposal.painPoint || '',
        description: editingProposal.description || '',
        currentProcess: editingProposal.currentProcess || '',
        expectedImprovement: editingProposal.expectedImprovement || '',
        priority: editingProposal.priority || 'Medium',
        category: editingProposal.category || 'Process Inefficiency',
        stages: {
          problemIdentification: editingProposal.stages?.problemIdentification || { details: '', impactLevel: 'Medium', affectedUsers: '' },
          rootCause: editingProposal.stages?.rootCause || { analysis: '', underlyingCauses: [] },
          proposedSolution: editingProposal.stages?.proposedSolution || { title: '', summary: '', description: '', solutionApproach: '' },
          technicalApproach: editingProposal.stages?.technicalApproach || { architectureOverview: '', toolsTechnologies: [], implementationSteps: '' },
          riskAssessment: editingProposal.stages?.riskAssessment || { identifiedRisks: [], mitigationStrategy: '' },
          resourcesAndEstimation: editingProposal.stages?.resourcesAndEstimation || { estimatedEffortHours: 40, estimatedCost: 0, timelineWeeks: 2, requiredSkills: [] },
          expectedBenefits: editingProposal.stages?.expectedBenefits || { quantitativeRoi: '', qualitativeBenefits: '', businessValue: '' },
        },
      });

      if (editingProposal.projectId) {
        handleProjectChange(editingProposal.projectId._id || editingProposal.projectId, false);
      }
    } else if (prefillStatement) {
      setFormData((prev) => ({
        ...prev,
        projectId: prefillStatement.projectId?._id || prefillStatement.projectId || '',
        subprojectId: prefillStatement.subprojectId?._id || prefillStatement.subprojectId || '',
        problemStatementId: prefillStatement._id,
        title: `Proposal for: ${prefillStatement.title}`,
        painPoint: prefillStatement.description || '',
        description: prefillStatement.description || '',
        priority: prefillStatement.priority || 'Medium',
        category: prefillStatement.category || 'Process Inefficiency',
      }));
      if (prefillStatement.projectId) {
        handleProjectChange(prefillStatement.projectId._id || prefillStatement.projectId, false);
      }
    } else if (projects.length > 0 && !formData.projectId) {
      handleProjectChange(projects[0]._id, false);
    }
  }, [editingProposal, prefillStatement, projects]);

  const handleProjectChange = async (projId, resetSubproject = true) => {
    setFormData((prev) => ({
      ...prev,
      projectId: projId,
      subprojectId: resetSubproject ? '' : prev.subprojectId,
    }));

    if (!projId) {
      setSubprojects([]);
      setSelectedProjectMeta(null);
      return;
    }

    const proj = projects.find((p) => String(p._id) === String(projId));
    setSelectedProjectMeta(proj || null);

    try {
      const [subsRes, psRes] = await Promise.all([
        api.get(`/subprojects?projectId=${projId}`),
        api.get(`/problem-statements?projectId=${projId}&status=Open`),
      ]);
      setSubprojects(subsRes.data || []);
      setProblemStatements(psRes.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLinkStatement = (statementId) => {
    setFormData((prev) => ({ ...prev, problemStatementId: statementId }));
    const stmt = problemStatements.find((s) => s._id === statementId);
    if (stmt) {
      setFormData((prev) => ({
        ...prev,
        title: prev.title || `Proposal: ${stmt.title}`,
        painPoint: prev.painPoint || stmt.description,
        description: prev.description || stmt.description,
        category: stmt.category || prev.category,
        priority: stmt.priority || prev.priority,
        subprojectId: stmt.subprojectId?._id || stmt.subprojectId || prev.subprojectId,
      }));
    }
  };

  const handleSave = async (submitDirectly = false) => {
    if (!formData.projectId || !formData.title.trim()) {
      setFormError('Project and Proposal Title are required');
      return;
    }

    if (submitDirectly && (!formData.painPoint.trim() || !formData.description.trim())) {
      setFormError('Pain Point and Description are required before submitting for approval');
      return;
    }

    setIsSubmitting(true);
    setFormError('');

    try {
      let savedProposal = null;
      if (editingProposal) {
        const res = await api.put(`/proposals/${editingProposal._id}`, formData);
        savedProposal = res.data;
      } else {
        const res = await api.post('/proposals', formData);
        savedProposal = res.data;
      }

      if (submitDirectly && savedProposal?._id) {
        await api.post(`/proposals/${savedProposal._id}/submit`);
      }

      onClose();
      if (onSaved) onSaved();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save proposal');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingProposal ? 'Edit Solution Proposal' : 'Draft New Solution Proposal'}
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1 text-xs">
        {formError && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
            {formError}
          </div>
        )}

        {/* Project & Client & Subproject Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Project <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
              required
            >
              <option value="">Select Project</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.key ? `[${p.key}] ` : ''}{p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subproject (Optional)
            </label>
            <select
              value={formData.subprojectId}
              onChange={(e) => setFormData((prev) => ({ ...prev, subprojectId: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            >
              <option value="">No Subproject / General</option>
              {subprojects.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.code}: {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Auto-populated metadata badge */}
        {selectedProjectMeta && (
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600 flex flex-wrap gap-3 text-[11px]">
            <span><strong>Key:</strong> <span className="font-mono">{selectedProjectMeta.key || '—'}</span></span>
            {selectedProjectMeta.practiceGroup?.name && (
              <span><strong>Practice Group:</strong> {selectedProjectMeta.practiceGroup.name}</span>
            )}
            {selectedProjectMeta.function?.name && (
              <span><strong>Function:</strong> {selectedProjectMeta.function.name}</span>
            )}
            {selectedProjectMeta.program?.name && (
              <span><strong>Program:</strong> {selectedProjectMeta.program.name}</span>
            )}
            <span><strong>Client:</strong> {selectedProjectMeta.clientName || 'General Client'}</span>
            <span><strong>Project Manager:</strong> {selectedProjectMeta.projectManagerId?.name || 'Assigned PM'}</span>
          </div>
        )}

        {/* Optional Problem Statement Link */}
        {problemStatements.length > 0 && !editingProposal && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Link Existing Problem Statement (Optional)
            </label>
            <select
              value={formData.problemStatementId}
              onChange={(e) => handleLinkStatement(e.target.value)}
              className="w-full border border-purple-200 bg-purple-50/40 rounded-lg p-2 text-xs outline-none focus:border-purple-500"
            >
              <option value="">None (Custom Proposal)</option>
              {problemStatements.map((ps) => (
                <option key={ps._id} value={ps._id}>
                  {ps.statementId}: {ps.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Title */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Proposal Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Automated Billing Integration & Microservice Gateway"
            value={formData.title}
            onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
            className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500 font-medium"
            required
          />
        </div>

        {/* Category & Priority */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={formData.category}
              onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            >
              <option value="Process Inefficiency">Process Inefficiency</option>
              <option value="System Bug / Technical Debt">System Bug / Technical Debt</option>
              <option value="Cost Reduction">Cost Reduction</option>
              <option value="Compliance / Security">Compliance / Security</option>
              <option value="Feature Enhancement">Feature Enhancement</option>
              <option value="Operational Delay">Operational Delay</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
            <select
              value={formData.priority}
              onChange={(e) => setFormData((prev) => ({ ...prev, priority: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
        </div>

        {/* Pain Point & Description */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pain Point / Problem Summary
            </label>
            <input
              type="text"
              placeholder="Core bottleneck (e.g. Manual data reconciliations taking 48 hours weekly)"
              value={formData.painPoint}
              onChange={(e) => setFormData((prev) => ({ ...prev, painPoint: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Problem Description & Background
            </label>
            <textarea
              rows={2}
              placeholder="Elaborate on current limitations and business impacts..."
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* Current Process & Expected Improvement */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Process</label>
            <input
              type="text"
              placeholder="e.g. Offline Excel sheets sent via email"
              value={formData.currentProcess}
              onChange={(e) => setFormData((prev) => ({ ...prev, currentProcess: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Improvement</label>
            <input
              type="text"
              placeholder="e.g. Real-time API sync with 90% effort reduction"
              value={formData.expectedImprovement}
              onChange={(e) => setFormData((prev) => ({ ...prev, expectedImprovement: e.target.value }))}
              className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
            />
          </div>
        </div>

        {/* 7 Solution Stages Accordion Section */}
        <div className="pt-2 border-t border-slate-200">
          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-2 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-brand-600" />
            7 Solution Stages (Optional until Submission)
          </h4>

          <div className="space-y-2">
            {[
              {
                num: 1,
                title: 'Problem Identification',
                fields: (
                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      placeholder="Identified details & scope..."
                      value={formData.stages.problemIdentification?.details || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            problemIdentification: { ...prev.stages.problemIdentification, details: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                    <input
                      type="text"
                      placeholder="Affected users / departments..."
                      value={formData.stages.problemIdentification?.affectedUsers || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            problemIdentification: { ...prev.stages.problemIdentification, affectedUsers: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
              {
                num: 2,
                title: 'Root Cause Analysis',
                fields: (
                  <div className="pt-2">
                    <textarea
                      rows={2}
                      placeholder="Analyze core root causes..."
                      value={formData.stages.rootCause?.analysis || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            rootCause: { ...prev.stages.rootCause, analysis: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
              {
                num: 3,
                title: 'Proposed Solution',
                fields: (
                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      placeholder="Solution Architecture Title..."
                      value={formData.stages.proposedSolution?.title || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            proposedSolution: { ...prev.stages.proposedSolution, title: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                    <textarea
                      rows={2}
                      placeholder="Executive summary of the technical solution..."
                      value={formData.stages.proposedSolution?.summary || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            proposedSolution: { ...prev.stages.proposedSolution, summary: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
              {
                num: 4,
                title: 'Technical / Implementation Approach',
                fields: (
                  <div className="space-y-2 pt-2">
                    <input
                      type="text"
                      placeholder="Tools & Technologies (e.g. Node.js, RabbitMQ, Docker)..."
                      value={(formData.stages.technicalApproach?.toolsTechnologies || []).join(', ')}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            technicalApproach: {
                              ...prev.stages.technicalApproach,
                              toolsTechnologies: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                            },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                    <textarea
                      rows={2}
                      placeholder="Key implementation steps and phases..."
                      value={formData.stages.technicalApproach?.implementationSteps || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            technicalApproach: { ...prev.stages.technicalApproach, implementationSteps: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
              {
                num: 5,
                title: 'Risk Assessment & Mitigation',
                fields: (
                  <div className="pt-2">
                    <textarea
                      rows={2}
                      placeholder="Identify deployment/integration risks and mitigating controls..."
                      value={formData.stages.riskAssessment?.mitigationStrategy || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            riskAssessment: { ...prev.stages.riskAssessment, mitigationStrategy: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
              {
                num: 6,
                title: 'Resources and Estimation',
                fields: (
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div>
                      <span className="block text-[10px] text-slate-500">Effort (Hours)</span>
                      <input
                        type="number"
                        min={1}
                        value={formData.stages.resourcesAndEstimation?.estimatedEffortHours || 0}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            stages: {
                              ...prev.stages,
                              resourcesAndEstimation: {
                                ...prev.stages.resourcesAndEstimation,
                                estimatedEffortHours: parseInt(e.target.value, 10) || 0,
                              },
                            },
                          }))
                        }
                        className="w-full border border-slate-200 rounded p-1 text-xs outline-none focus:border-brand-500"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Cost ($)</span>
                      <input
                        type="number"
                        min={0}
                        value={formData.stages.resourcesAndEstimation?.estimatedCost || 0}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            stages: {
                              ...prev.stages,
                              resourcesAndEstimation: {
                                ...prev.stages.resourcesAndEstimation,
                                estimatedCost: parseInt(e.target.value, 10) || 0,
                              },
                            },
                          }))
                        }
                        className="w-full border border-slate-200 rounded p-1 text-xs outline-none focus:border-brand-500"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500">Timeline (Weeks)</span>
                      <input
                        type="number"
                        min={1}
                        value={formData.stages.resourcesAndEstimation?.timelineWeeks || 0}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            stages: {
                              ...prev.stages,
                              resourcesAndEstimation: {
                                ...prev.stages.resourcesAndEstimation,
                                timelineWeeks: parseInt(e.target.value, 10) || 0,
                              },
                            },
                          }))
                        }
                        className="w-full border border-slate-200 rounded p-1 text-xs outline-none focus:border-brand-500"
                      />
                    </div>
                  </div>
                ),
              },
              {
                num: 7,
                title: 'Expected Benefits & Business ROI',
                fields: (
                  <div className="pt-2">
                    <textarea
                      rows={2}
                      placeholder="Detail expected business ROI, hours saved, and operational value..."
                      value={formData.stages.expectedBenefits?.quantitativeRoi || ''}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          stages: {
                            ...prev.stages,
                            expectedBenefits: { ...prev.stages.expectedBenefits, quantitativeRoi: e.target.value },
                          },
                        }))
                      }
                      className="w-full border border-slate-200 rounded p-1.5 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                ),
              },
            ].map((stg) => {
              const isOpen = activeStageAccordion === stg.num;
              return (
                <div key={stg.num} className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => setActiveStageAccordion(isOpen ? null : stg.num)}
                    className="w-full flex items-center justify-between text-left font-semibold text-slate-700 text-xs"
                  >
                    <span>
                      Stage {stg.num}: {stg.title}
                    </span>
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  </button>
                  {isOpen && stg.fields}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            Cancel
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => handleSave(false)}
              loading={isSubmitting}
              icon={Save}
            >
              Save as Draft
            </Button>

            <Button
              variant="primary"
              size="sm"
              type="button"
              onClick={() => handleSave(true)}
              loading={isSubmitting}
              icon={Send}
            >
              Save & Submit for Approval
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
