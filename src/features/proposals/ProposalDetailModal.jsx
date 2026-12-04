import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../services/api';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  FileText,
  Layers,
  FileCheck,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  Trash2,
  Send,
  Eye,
  RefreshCw,
  Edit2,
  Lock,
  Mail,
  ShieldCheck,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';

export const ProposalDetailModal = ({
  isOpen,
  onClose,
  proposalId,
  currentUser,
  onProposalUpdated,
  onEditProposal,
}) => {
  const [proposal, setProposal] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // overview, stages, documents, comments

  // Review / Approval Action Modal State
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    type: '', // PM_APPROVE, PM_REJECT, PM_REVISE, ADMIN_APPROVE, ADMIN_REJECT, ADMIN_REVISE, SUBMIT
    title: '',
    reasonRequired: false,
    reason: '',
    isSubmitting: false,
    error: '',
  });

  // Document Upload State
  const [uploadCategory, setUploadCategory] = useState('SOLUTION'); // PROBLEM_STATEMENT or SOLUTION
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Comment State
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Email Retry State
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);
  const triggerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const actionModalOpenRef = useRef(actionModal.isOpen);
  actionModalOpenRef.current = actionModal.isOpen;

  useEffect(() => {
    if (!isOpen) return undefined;
    triggerRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !actionModalOpenRef.current) {
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
      if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
        try {
          triggerRef.current.focus();
        } catch {
          // ignore
        }
      }
    };
  }, [isOpen]);

  const fetchProposalDetails = async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/proposals/${proposalId}`);
      setProposal(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && proposalId) {
      fetchProposalDetails();
    }
  }, [isOpen, proposalId]);

  if (!isOpen) return null;

  if (isLoading || !proposal) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="Loading Proposal...">
        <div className="py-12 flex justify-center">
          <LoadingSpinner text="Fetching full proposal details..." />
        </div>
      </Modal>
    );
  }

  // Permissions & Role Checks
  const isCreator = String(proposal.proposedById?._id || proposal.proposedById) === String(currentUser?._id);
  const isPM = String(proposal.projectManagerId?._id || proposal.projectManagerId) === String(currentUser?._id) || currentUser?.role === 'project_manager';
  const isAdmin = ['admin', 'super_admin'].includes(currentUser?.role);

  const canSubmit = isCreator && ['Draft', 'Revision Required'].includes(proposal.status);
  const canPMReview = isPM && !isCreator && ['Submitted', 'Pending PM Approval'].includes(proposal.status);
  const canAdminReview = isAdmin && !isCreator && proposal.status === 'Pending Admin Approval';
  const canEdit = isCreator && ['Draft', 'Revision Required'].includes(proposal.status);

  // Open Action Confirm Dialog
  const openActionDialog = (type, title, reasonRequired = false) => {
    setActionModal({
      isOpen: true,
      type,
      title,
      reasonRequired,
      reason: '',
      isSubmitting: false,
      error: '',
    });
  };

  // Submit Review or Workflow Transition
  const handleExecuteAction = async () => {
    if (actionModal.reasonRequired && !actionModal.reason.trim()) {
      setActionModal((prev) => ({ ...prev, error: 'A specific explanation or reason is required for this action.' }));
      return;
    }

    setActionModal((prev) => ({ ...prev, isSubmitting: true, error: '' }));
    try {
      if (actionModal.type === 'SUBMIT') {
        await api.post(`/proposals/${proposal._id}/submit`);
      } else if (actionModal.type === 'PM_APPROVE') {
        await api.post(`/proposals/${proposal._id}/pm-review`, { decision: 'Approved', comments: actionModal.reason });
      } else if (actionModal.type === 'PM_REJECT') {
        await api.post(`/proposals/${proposal._id}/pm-review`, { decision: 'Rejected', reason: actionModal.reason });
      } else if (actionModal.type === 'PM_REVISE') {
        await api.post(`/proposals/${proposal._id}/pm-review`, { decision: 'Revision Required', reason: actionModal.reason });
      } else if (actionModal.type === 'ADMIN_APPROVE') {
        await api.post(`/proposals/${proposal._id}/admin-review`, { decision: 'Approved', comments: actionModal.reason });
      } else if (actionModal.type === 'ADMIN_REJECT') {
        await api.post(`/proposals/${proposal._id}/admin-review`, { decision: 'Rejected', reason: actionModal.reason });
      } else if (actionModal.type === 'ADMIN_REVISE') {
        await api.post(`/proposals/${proposal._id}/admin-review`, { decision: 'Revision Required', reason: actionModal.reason });
      }

      setActionModal({ isOpen: false, type: '', title: '', reasonRequired: false, reason: '', isSubmitting: false, error: '' });
      await fetchProposalDetails();
      if (onProposalUpdated) onProposalUpdated();
    } catch (err) {
      setActionModal((prev) => ({
        ...prev,
        error: err.response?.data?.message || 'Action failed. Please try again.',
        isSubmitting: false,
      }));
    }
  };

  // Handle Document Upload
  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a document file to upload');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('category', uploadCategory);

    try {
      await api.post(`/proposals/${proposal._id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSelectedFile(null);
      // Reset file input
      const fileInput = document.getElementById('proposal-doc-input');
      if (fileInput) fileInput.value = '';
      await fetchProposalDetails();
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Document upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle Document Delete
  const handleDeleteDocument = async (docId) => {
    const confirmed = await confirmDialog({
      title: 'Delete Document',
      message: 'Are you sure you want to delete this document?',
      confirmText: 'Delete Document',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/proposals/${proposal._id}/documents/${docId}`);
      notify.success('Document deleted.');
      await fetchProposalDetails();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete document');
    }
  };

  // Handle Comment Submission
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      await api.post(`/proposals/${proposal._id}/comments`, { content: newComment });
      setNewComment('');
      notify.success('Comment posted.');
      await fetchProposalDetails();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to add comment');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Handle Email Retry
  const handleRetryEmail = async () => {
    setIsRetryingEmail(true);
    try {
      const res = await api.post(`/proposals/${proposal._id}/retry-email`);
      notify.success(res.data?.message || 'Approval email retry processed successfully.');
      await fetchProposalDetails();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Email retry failed');
    } finally {
      setIsRetryingEmail(false);
    }
  };

  // Documents
  const problemDocs = proposal.documents?.problemStatement || [];
  const solutionDocs = proposal.documents?.solution || [];

  return createPortal(
    <div
      className="fixed inset-0 z-[1300] overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 p-4 sm:p-5 border-b border-slate-200 bg-slate-50/95 backdrop-blur-sm flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                {proposal.proposalId}
              </span>
              <StatusBadge status={proposal.status} />
              <PriorityBadge priority={proposal.priority} />
              {proposal.isImported && (
                <span className="text-[10px] font-semibold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                  Imported
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">{proposal.title}</h2>
            <p className="text-xs text-slate-500">
              Project: <span className="font-semibold text-slate-700">{proposal.projectId?.name}</span>
              {proposal.subprojectId && (
                <> · Subproject: <span className="font-semibold text-slate-700">{proposal.subprojectId.code}: {proposal.subprojectId.name}</span></>
              )}
              {proposal.clientName && (
                <> · Client: <span className="font-semibold text-slate-700">{proposal.clientName}</span></>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/api/v1/proposals/${proposal._id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white hover:text-brand-600 transition-colors shadow-sm"
              title="Download Proposal PDF Summary"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 4 Tabs Bar */}
        <div className="flex border-b border-slate-200 bg-white px-5 text-xs font-semibold">
          {[
            { id: 'overview', label: 'Overview & Approval', icon: FileText },
            { id: 'stages', label: '7 Solution Stages', icon: Layers },
            {
              id: 'documents',
              label: `Documents (${proposal.documents?.totalCount || 0})`,
              icon: FileCheck,
            },
            {
              id: 'comments',
              label: `Comments (${proposal.comments?.length || 0})`,
              icon: MessageSquare,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-4 flex items-center gap-1.5 border-b-2 font-medium transition-colors ${
                  active
                    ? 'border-brand-600 text-brand-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Revision / Rejection Notice Banner */}
              {proposal.status === 'Revision Required' && proposal.revisionReason && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-bold text-xs uppercase tracking-wider text-amber-800">
                      Revision Required by Reviewer
                    </h5>
                    <p className="mt-1 text-xs">{proposal.revisionReason}</p>
                  </div>
                </div>
              )}

              {proposal.status === 'Rejected' && proposal.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-bold text-xs uppercase tracking-wider text-rose-800">
                      Proposal Rejected
                    </h5>
                    <p className="mt-1 text-xs">{proposal.rejectionReason}</p>
                  </div>
                </div>
              )}

              {/* Sequential Approval Progress Tracker */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-brand-600" />
                  Sequential Approval Progress
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  {/* Step 1: Draft */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 shadow-sm space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">STAGE 1</span>
                    <p className="font-semibold text-slate-800">Draft Preparation</p>
                    <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Created
                    </span>
                  </div>

                  {/* Step 2: Submission */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 shadow-sm space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">STAGE 2</span>
                    <p className="font-semibold text-slate-800">Developer Submission</p>
                    {proposal.submissionDate ? (
                      <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {new Date(proposal.submissionDate).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Pending submit</span>
                    )}
                  </div>

                  {/* Step 3: PM Review */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 shadow-sm space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">STAGE 3</span>
                    <p className="font-semibold text-slate-800">Project Manager Review</p>
                    {proposal.pmApproval?.decision === 'Approved' ? (
                      <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                      </span>
                    ) : proposal.status === 'Pending PM Approval' ? (
                      <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 animate-spin" /> In Review
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Awaiting queue</span>
                    )}
                  </div>

                  {/* Step 4: Admin Final Review */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 shadow-sm space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">STAGE 4</span>
                    <p className="font-semibold text-slate-800">Admin Final Sanction</p>
                    {proposal.adminApproval?.decision === 'Approved' ? (
                      <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approved
                      </span>
                    ) : proposal.status === 'Pending Admin Approval' ? (
                      <span className="text-[11px] text-purple-600 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 animate-spin" /> Pending Final Signoff
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Awaiting PM signoff</span>
                    )}
                  </div>
                </div>

                {/* Email Dispatch Notice on Approval */}
                {proposal.status === 'Approved' && (
                  <div className="mt-3 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-emerald-600" />
                      <span>
                        Final Approval Email Status:{' '}
                        <strong>{proposal.emailDelivery?.status || 'SENT'}</strong>
                        {proposal.emailDelivery?.sentAt && ` on ${new Date(proposal.emailDelivery.sentAt).toLocaleTimeString()}`}
                      </span>
                    </div>

                    {(isAdmin || isPM) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRetryEmail}
                        loading={isRetryingEmail}
                      >
                        Retry Email Dispatch
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Problem Statement & Description */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider text-brand-600">
                    Problem & Pain Point
                  </h4>
                  <p className="font-semibold text-slate-800">{proposal.painPoint || 'None specified'}</p>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{proposal.description}</p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider text-emerald-600">
                    Current Process & Expected Improvement
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    <strong className="text-slate-700">Current Process:</strong>{' '}
                    {proposal.currentProcess || 'Manual workflow'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    <strong className="text-slate-700">Expected Improvement:</strong>{' '}
                    {proposal.expectedImprovement || 'Automated pipeline execution'}
                  </p>
                </div>
              </div>

              {/* Meta details */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-2 sm:grid-cols-4 gap-3 text-slate-600">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Proposed By</span>
                  <span className="font-semibold text-slate-800">{proposal.proposedById?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Project Manager</span>
                  <span className="font-semibold text-slate-800">{proposal.projectManagerId?.name || 'Assigned PM'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Category</span>
                  <span className="font-semibold text-slate-800">{proposal.category}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Created Date</span>
                  <span className="font-semibold text-slate-800">{new Date(proposal.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              {/* Audit History Timeline */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Audit & Approval Trail ({proposal.history?.length || 0})
                </h4>
                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {(proposal.history || []).map((h, i) => (
                    <div key={i} className="p-3 text-xs flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{h.action}</span>
                          <span className="text-slate-400 font-mono text-[11px]">
                            by {h.userId?.name || 'System'} ({h.userRole})
                          </span>
                        </div>
                        {h.comment && <p className="text-slate-600 mt-1 italic">"{h.comment}"</p>}
                      </div>
                      <span className="text-slate-400 shrink-0 text-[11px]">
                        {new Date(h.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: 7 SOLUTION STAGES */}
          {activeTab === 'stages' && (
            <div className="space-y-4">
              {[
                {
                  number: 1,
                  title: 'Problem Identification',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Details:</strong> {proposal.stages?.problemIdentification?.details || 'N/A'}</p>
                      <p><strong>Impact Level:</strong> {proposal.stages?.problemIdentification?.impactLevel || 'Medium'}</p>
                      <p><strong>Affected Stakeholders / Users:</strong> {proposal.stages?.problemIdentification?.affectedUsers || 'N/A'}</p>
                    </div>
                  ),
                },
                {
                  number: 2,
                  title: 'Root Cause Analysis',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Analysis:</strong> {proposal.stages?.rootCause?.analysis || 'Detailed cause analysis provided'}</p>
                      {proposal.stages?.rootCause?.underlyingCauses?.length > 0 && (
                        <p><strong>Underlying Causes:</strong> {proposal.stages.rootCause.underlyingCauses.join(', ')}</p>
                      )}
                    </div>
                  ),
                },
                {
                  number: 3,
                  title: 'Proposed Solution',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Architecture Solution Title:</strong> {proposal.stages?.proposedSolution?.title || proposal.title}</p>
                      <p><strong>Executive Summary:</strong> {proposal.stages?.proposedSolution?.summary || 'Standard solution approach'}</p>
                      <p><strong>Implementation Strategy:</strong> {proposal.stages?.proposedSolution?.description || 'N/A'}</p>
                    </div>
                  ),
                },
                {
                  number: 4,
                  title: 'Technical & Implementation Approach',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Architecture Overview:</strong> {proposal.stages?.technicalApproach?.architectureOverview || 'Modular architecture'}</p>
                      <p>
                        <strong>Tools & Technologies:</strong>{' '}
                        {(proposal.stages?.technicalApproach?.toolsTechnologies || []).join(', ') || 'MongoDB, Express, React, Node.js'}
                      </p>
                      <p><strong>Implementation Steps:</strong> {proposal.stages?.technicalApproach?.implementationSteps || 'N/A'}</p>
                    </div>
                  ),
                },
                {
                  number: 5,
                  title: 'Risk Assessment & Mitigation Strategy',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Mitigation Strategy:</strong> {proposal.stages?.riskAssessment?.mitigationStrategy || 'Automated monitoring & circuit breaker configured'}</p>
                      {(proposal.stages?.riskAssessment?.identifiedRisks || []).length > 0 && (
                        <p><strong>Identified Risks:</strong> {proposal.stages.riskAssessment.identifiedRisks.join('; ')}</p>
                      )}
                    </div>
                  ),
                },
                {
                  number: 6,
                  title: 'Resources and Estimation',
                  content: (
                    <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Estimated Effort</span>
                        <span className="font-bold text-slate-800 text-sm">
                          {proposal.stages?.resourcesAndEstimation?.estimatedEffortHours || 0} Hours
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Estimated Cost</span>
                        <span className="font-bold text-slate-800 text-sm">
                          ${proposal.stages?.resourcesAndEstimation?.estimatedCost || 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Timeline</span>
                        <span className="font-bold text-slate-800 text-sm">
                          {proposal.stages?.resourcesAndEstimation?.timelineWeeks || 0} Weeks
                        </span>
                      </div>
                    </div>
                  ),
                },
                {
                  number: 7,
                  title: 'Expected Benefits & Business ROI',
                  content: (
                    <div className="space-y-1.5">
                      <p><strong>Quantitative ROI:</strong> {proposal.stages?.expectedBenefits?.quantitativeRoi || '30-40% reduction in turnaround time'}</p>
                      <p><strong>Qualitative Benefits:</strong> {proposal.stages?.expectedBenefits?.qualitativeBenefits || 'Enhanced process consistency and auditability'}</p>
                      <p><strong>Strategic Business Value:</strong> {proposal.stages?.expectedBenefits?.businessValue || 'High enterprise scaling value'}</p>
                    </div>
                  ),
                },
              ].map((stage) => (
                <div key={stage.number} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center font-bold text-[10px]">
                      {stage.number}
                    </span>
                    Stage {stage.number}: {stage.title}
                  </h4>
                  <div className="text-slate-600 pl-7">{stage.content}</div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: DOCUMENTS */}
          {activeTab === 'documents' && (
            <div className="space-y-6">
              {/* Document Upload Widget (Enabled in Draft or Review states) */}
              {proposal.status !== 'Approved' && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-brand-600" />
                    Attach Proposal Documents (Max 10 per category)
                  </h4>

                  {uploadError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {uploadError}
                    </div>
                  )}

                  <form onSubmit={handleUploadDocument} className="flex flex-col sm:flex-row items-center gap-3">
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs outline-none bg-white font-medium"
                    >
                      <option value="PROBLEM_STATEMENT">
                        Problem Statement Category ({problemDocs.length}/10)
                      </option>
                      <option value="SOLUTION">
                        Solution Category ({solutionDocs.length}/10)
                      </option>
                    </select>

                    <input
                      id="proposal-doc-input"
                      type="file"
                      onChange={(e) => setSelectedFile(e.target.files[0] || null)}
                      className="text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                    />

                    <Button
                      variant="primary"
                      size="sm"
                      type="submit"
                      loading={isUploading}
                      icon={Upload}
                    >
                      Upload
                    </Button>
                  </form>
                </div>
              )}

              {/* Two Clearly Separated Document Categories */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Category 1: Problem Statement Documents */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h5 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-purple-600" />
                      Problem Statement Documents
                    </h5>
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                      {problemDocs.length} / 10
                    </span>
                  </div>

                  {problemDocs.length === 0 ? (
                    <p className="text-slate-400 py-6 text-center text-xs">No problem documents uploaded.</p>
                  ) : (
                    <div className="space-y-2">
                      {problemDocs.map((doc) => (
                        <div
                          key={doc._id}
                          className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5 max-w-[220px]">
                            <p className="font-semibold text-slate-800 truncate" title={doc.originalName}>
                              {doc.originalName}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {Math.round(doc.fileSize / 1024)} KB · {doc.uploadedById?.name}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={`/api/v1/proposals/${proposal._id}/documents/${doc._id}/download`}
                              className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-slate-200"
                              title="Download document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            {proposal.status !== 'Approved' && (
                              <button
                                onClick={() => handleDeleteDocument(doc._id)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Category 2: Solution Documents */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h5 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <FileCheck className="w-4 h-4 text-emerald-600" />
                      Solution Documents
                    </h5>
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {solutionDocs.length} / 10
                    </span>
                  </div>

                  {solutionDocs.length === 0 ? (
                    <p className="text-slate-400 py-6 text-center text-xs">No solution documents uploaded.</p>
                  ) : (
                    <div className="space-y-2">
                      {solutionDocs.map((doc) => (
                        <div
                          key={doc._id}
                          className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between gap-2"
                        >
                          <div className="space-y-0.5 max-w-[220px]">
                            <p className="font-semibold text-slate-800 truncate" title={doc.originalName}>
                              {doc.originalName}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {Math.round(doc.fileSize / 1024)} KB · {doc.uploadedById?.name}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <a
                              href={`/api/v1/proposals/${proposal._id}/documents/${doc._id}/download`}
                              className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-slate-200"
                              title="Download document"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            {proposal.status !== 'Approved' && (
                              <button
                                onClick={() => handleDeleteDocument(doc._id)}
                                className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Delete document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: COMMENTS */}
          {activeTab === 'comments' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-80 overflow-y-auto p-2">
                {(proposal.comments || []).length === 0 ? (
                  <p className="text-slate-400 py-8 text-center text-xs">
                    No comments yet. Start the proposal conversation.
                  </p>
                ) : (
                  proposal.comments.map((c) => (
                    <div key={c._id} className="p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <span>{c.authorId?.name}</span>
                          <span className="text-[10px] text-slate-400 font-normal">
                            ({c.authorId?.role})
                          </span>
                          {c.isRevisionRequest && (
                            <span className="text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.2 rounded font-bold">
                              Revision Note
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400 text-[10px]">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap">{c.content}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment Input */}
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Post comment or review note to thread..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-xs outline-none focus:border-brand-500"
                />
                <Button variant="primary" size="sm" type="submit" loading={isSubmittingComment} icon={Send}>
                  Send
                </Button>
              </form>
            </div>
          )}
        </div>

        {/* Footer Role-Aware Action Bar */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between flex-wrap gap-3">
          <div className="text-xs text-slate-500 font-medium">
            Status: <span className="font-bold text-slate-800">{proposal.status}</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Developer Edit */}
            {canEdit && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onEditProposal(proposal);
                }}
                icon={Edit2}
              >
                Edit Proposal
              </Button>
            )}

            {/* Developer Submit / Resubmit */}
            {canSubmit && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => openActionDialog('SUBMIT', 'Submit Proposal for Approval', false)}
                icon={Send}
              >
                {proposal.status === 'Revision Required' ? 'Resubmit Proposal' : 'Submit for Approval'}
              </Button>
            )}

            {/* PM Review Actions */}
            {canPMReview && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-amber-700 border-amber-300 hover:bg-amber-50"
                  onClick={() => openActionDialog('PM_REVISE', 'Project Manager: Request Revision', true)}
                >
                  Request Revision
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-700 border-rose-300 hover:bg-rose-50"
                  onClick={() => openActionDialog('PM_REJECT', 'Project Manager: Reject Proposal', true)}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => openActionDialog('PM_APPROVE', 'Project Manager: Approve Proposal', false)}
                  icon={Check}
                >
                  PM Approve
                </Button>
              </>
            )}

            {/* Admin Final Review Actions */}
            {canAdminReview && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-amber-700 border-amber-300 hover:bg-amber-50"
                  onClick={() => openActionDialog('ADMIN_REVISE', 'Administrator: Request Revision', true)}
                >
                  Request Revision
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-700 border-rose-300 hover:bg-rose-50"
                  onClick={() => openActionDialog('ADMIN_REJECT', 'Administrator: Reject Proposal', true)}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => openActionDialog('ADMIN_APPROVE', 'Administrator: Final Approval & Sanction', false)}
                  icon={CheckCircle2}
                >
                  Admin Final Approve
                </Button>
              </>
            )}

            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>

      {/* Confirmation & Reason Dialog Modal */}
      {actionModal.isOpen && (
        <Modal
          isOpen={actionModal.isOpen}
          onClose={() => setActionModal((prev) => ({ ...prev, isOpen: false }))}
          title={actionModal.title}
        >
          <div className="space-y-4 text-xs">
            {actionModal.error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                {actionModal.error}
              </div>
            )}

            <p className="text-slate-600">
              {actionModal.type.includes('APPROVE')
                ? 'Are you sure you want to approve this proposal and advance it to the next workflow stage?'
                : actionModal.type.includes('REVISE')
                ? 'Please specify the exact revision requirements or information requested from the developer:'
                : actionModal.type.includes('REJECT')
                ? 'Please provide the justification or business grounds for rejecting this proposal:'
                : 'Submit this proposal for sequential review by the Project Manager?'}
            </p>

            {(actionModal.reasonRequired || actionModal.type.includes('APPROVE')) && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {actionModal.reasonRequired ? 'Reason / Explanation *' : 'Review Notes (Optional)'}
                </label>
                <textarea
                  rows={3}
                  value={actionModal.reason}
                  onChange={(e) => setActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                  placeholder={actionModal.reasonRequired ? 'Enter detailed reason...' : 'Enter review comments...'}
                  className="w-full border border-slate-300 rounded-lg p-2 outline-none focus:border-brand-500"
                  required={actionModal.reasonRequired}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActionModal((prev) => ({ ...prev, isOpen: false }))}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleExecuteAction}
                loading={actionModal.isSubmitting}
              >
                Confirm Action
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>,
    document.body
  );
};
