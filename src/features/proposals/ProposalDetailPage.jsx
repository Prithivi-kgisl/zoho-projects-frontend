import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { getMapped4Stages } from '../../utils/stageMapper';
import {
  canReviewProposal,
  canEditProposal,
  canSubmitProposal,
} from '../../utils/proposalPermissions';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Edit2,
  Send,
  Download,
  Upload,
  Trash2,
  FileText,
  Layers,
  MessageSquare,
  Clock,
  Briefcase,
  User,
  Calendar,
  Building,
  Check,
  X,
  FileCheck,
  AlertCircle,
  Mail,
  RefreshCw,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const ProposalDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const currentUser = useSelector((state) => state.auth?.user);

  const [proposal, setProposal] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // overview | stages | documents | comments
  const [activeStageAccordion, setActiveStageAccordion] = useState(1);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Review / Action Dialog
  const [actionModal, setActionModal] = useState({
    isOpen: false,
    decision: '', // 'Approved' | 'Rejected' | 'Revision Required' | 'SUBMIT'
    title: '',
    reasonRequired: false,
    reason: '',
    isSubmitting: false,
    error: '',
  });

  // Document Upload State
  const [uploadCategory, setUploadCategory] = useState('SOLUTION');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Comment State
  const [newComment, setNewComment] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Email retry
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);

  // Always scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [id]);

  const fetchProposal = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const res = await api.get(`/proposals/${id}`);
      setProposal(res.data?.data || res.data);
    } catch (err) {
      console.error(err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchProposal();
    }
  }, [id]);

  if (isLoading || !proposal) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <LoadingSpinner text="Fetching full solution proposal details..." />
      </div>
    );
  }

  // Unified Permission Helpers
  const canReview = canReviewProposal(currentUser, proposal);
  const canEdit = canEditProposal(currentUser, proposal);
  const canSubmit = canSubmitProposal(currentUser, proposal);

  // Action Dialog Handler
  const openActionDialog = (decision, title, reasonRequired = false) => {
    setActionModal({
      isOpen: true,
      decision,
      title,
      reasonRequired,
      reason: '',
      isSubmitting: false,
      error: '',
    });
  };

  const handleExecuteAction = async () => {
    if (actionModal.reasonRequired && !actionModal.reason.trim()) {
      setActionModal((prev) => ({
        ...prev,
        error: 'Please enter a clear explanation or reason before proceeding with this decision.',
      }));
      return;
    }

    setActionModal((prev) => ({ ...prev, isSubmitting: true, error: '' }));

    try {
      if (actionModal.decision === 'SUBMIT') {
        await api.post(`/proposals/${proposal._id}/submit`);
      } else {
        await api.post(`/proposals/${proposal._id}/review`, {
          decision: actionModal.decision,
          comments: actionModal.reason,
          reason: actionModal.reason,
        });
      }

      setActionModal({
        isOpen: false,
        decision: '',
        title: '',
        reasonRequired: false,
        reason: '',
        isSubmitting: false,
        error: '',
      });
      await fetchProposal(false);
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to complete review action.');
      setActionModal((prev) => ({
        ...prev,
        isSubmitting: false,
        error: errMsg,
      }));
    }
  };

  // Authenticated PDF Download
  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const res = await api.get(`/proposals/${proposal._id}/pdf`, {
        responseType: 'blob',
      });
      const blob = res instanceof Blob ? res : (res?.data instanceof Blob ? res.data : new Blob([res?.data || res], { type: 'application/pdf' }));
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${proposal.proposalId || 'Proposal'}_Summary.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify.success('PDF summary downloaded.');
    } catch (err) {
      console.error(err);
      notify.error(err.response?.data?.message || err.message || 'Failed to download PDF summary. Please verify session.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Authenticated Document Download
  const handleDownloadDocument = async (doc) => {
    try {
      const res = await api.get(`/proposals/${proposal._id}/documents/${doc._id}/download`, {
        responseType: 'blob',
      });
      const blob = res instanceof Blob ? res : (res?.data instanceof Blob ? res.data : new Blob([res?.data || res]));
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName || doc.fileName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify.success(`Downloaded "${doc.originalName || doc.fileName || 'document'}".`);
    } catch (err) {
      console.error(err);
      notify.error(err.response?.data?.message || err.message || 'Failed to download document.');
    }
  };

  // Upload Document
  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a file to upload');
      return;
    }

    setIsUploading(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('category', uploadCategory);

      await api.post(`/proposals/${proposal._id}/documents`, fd);
      notify.success(`Document "${selectedFile.name}" uploaded.`);
      setSelectedFile(null);
      await fetchProposal(false);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to upload document');
      setUploadError(msg);
      notify.error(msg);
    } finally {
      setIsUploading(false);
    }
  };

  // Delete Document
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
      await fetchProposal(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to delete document'));
    }
  };

  // Add Comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setIsSubmittingComment(true);
    try {
      await api.post(`/proposals/${proposal._id}/comments`, { text: newComment });
      setNewComment('');
      notify.success('Comment posted.');
      await fetchProposal(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to post comment'));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Retry Approval Email
  const handleRetryEmail = async () => {
    setIsRetryingEmail(true);
    try {
      const res = await api.post(`/proposals/${proposal._id}/retry-email`);
      notify.success(res.data?.message || 'Approval email retry processed.');
      await fetchProposal(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to retry email dispatch'));
    } finally {
      setIsRetryingEmail(false);
    }
  };

  const docs = proposal.documents?.all || [];
  const problemDocs =
    proposal.documents?.problemStatement || docs.filter((d) => d.category === 'PROBLEM_STATEMENT');
  const solutionDocs =
    proposal.documents?.solution || docs.filter((d) => d.category === 'SOLUTION');

  // Normalized 4 stages
  const { stage1, stage2, stage3, stage4 } = getMapped4Stages(proposal);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* FIXED TOP HEADER (z-[900]) */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-[900] shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <div className="h-6 w-px bg-slate-200 hidden sm:block" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                  {proposal.proposalId}
                </span>
                <StatusBadge status={proposal.status} />
                <PriorityBadge priority={proposal.priority} />
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate max-w-xl mt-0.5">
                {proposal.title}
              </h1>
            </div>
          </div>

          {/* Action Buttons in Header */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* PM & Admin Review Actions */}
            {canReview && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  data-testid="proposal-approve-btn"
                  onClick={() => openActionDialog('Approved', 'Approve Solution Proposal', false)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openActionDialog('Revision Required', 'Request Proposal Revision', true)}
                  className="text-purple-700 border-purple-300 hover:bg-purple-50 flex items-center gap-1.5"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Request Revision</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openActionDialog('Rejected', 'Reject Solution Proposal', true)}
                  className="text-rose-700 border-rose-300 hover:bg-rose-50 flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject</span>
                </Button>
              </>
            )}

            {/* Creator Actions */}
            {canEdit && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/proposals/${proposal._id}/edit`)}
                className="flex items-center gap-1.5 text-slate-700 hover:text-slate-900"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Proposal</span>
              </Button>
            )}

            {canSubmit && (
              <Button
                size="sm"
                variant="primary"
                data-testid="proposal-submit-btn"
                onClick={() => openActionDialog('SUBMIT', 'Submit Proposal for Approval', false)}
                className="bg-brand-600 hover:bg-brand-700 text-white flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit for Approval</span>
              </Button>
            )}

            {/* Authenticated Download PDF Button */}
            <Button
              size="sm"
              variant="outline"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="flex items-center gap-1.5 text-slate-700 hover:text-slate-900 border-slate-300"
              title="Download authenticated PDF summary"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>{isDownloadingPdf ? 'Generating PDF...' : 'PDF Summary'}</span>
            </Button>
          </div>
        </div>

        {/* STATIC / STICKY TAB BAR (z-[900]) */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex space-x-8 border-b border-slate-200">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-3 px-1 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'overview'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Overview & Progress</span>
            </button>

            <button
              onClick={() => setActiveTab('stages')}
              className={`py-3 px-1 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'stages'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Solution Stages (4)</span>
            </button>

            <button
              onClick={() => setActiveTab('documents')}
              className={`py-3 px-1 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'documents'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <FileCheck className="w-4 h-4" />
              <span>Documents ({docs.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('comments')}
              className={`py-3 px-1 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'comments'
                  ? 'border-brand-600 text-brand-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Comments ({proposal.comments?.length || 0})</span>
            </button>
          </div>
        </div>
      </div>

      {/* SCROLLABLE MAIN CONTENT AREA */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Rejection / Revision Banner */}
        {proposal.status === 'Revision Required' && proposal.revisionReason && (
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 flex items-start gap-3 shadow-2xs">
            <AlertTriangle className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-purple-900">Revision Requested</h3>
              <p className="text-xs text-purple-800 mt-1 whitespace-pre-wrap">{proposal.revisionReason}</p>
            </div>
          </div>
        )}

        {proposal.status === 'Rejected' && proposal.rejectionReason && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-start gap-3 shadow-2xs">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-rose-900">Proposal Rejected</h3>
              <p className="text-xs text-rose-800 mt-1 whitespace-pre-wrap">{proposal.rejectionReason}</p>
            </div>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {/* Approval Progress Stepper */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
                Approval Lifecycle Progress
              </h3>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                {/* Step 1: Draft */}
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                      proposal.status === 'Draft'
                        ? 'bg-slate-700 text-white ring-4 ring-slate-100'
                        : 'bg-emerald-500 text-white'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">1. Draft Creation</p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(proposal.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:block flex-1 h-0.5 bg-slate-200 mx-2" />

                {/* Step 2: Pending Approval */}
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                      proposal.status === 'Pending Approval' || proposal.status === 'Submitted'
                        ? 'bg-amber-500 text-white ring-4 ring-amber-100'
                        : ['Approved', 'Rejected'].includes(proposal.status)
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {['Approved', 'Rejected'].includes(proposal.status) ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      '2'
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">2. Manager / Admin Review</p>
                    <p className="text-[11px] text-slate-500">
                      {proposal.status === 'Pending Approval' || proposal.status === 'Submitted'
                        ? 'Pending Review'
                        : proposal.status === 'Approved'
                        ? 'Approved'
                        : 'Awaiting Action'}
                    </p>
                  </div>
                </div>

                <div className="hidden sm:block flex-1 h-0.5 bg-slate-200 mx-2" />

                {/* Step 3: Decision */}
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                      proposal.status === 'Approved'
                        ? 'bg-emerald-600 text-white ring-4 ring-emerald-100'
                        : proposal.status === 'Rejected'
                        ? 'bg-rose-600 text-white ring-4 ring-rose-100'
                        : proposal.status === 'Revision Required'
                        ? 'bg-purple-600 text-white ring-4 ring-purple-100'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {proposal.status === 'Approved' ? (
                      <Check className="w-4 h-4" />
                    ) : proposal.status === 'Rejected' ? (
                      <X className="w-4 h-4" />
                    ) : (
                      '3'
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">3. Final Decision</p>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {proposal.status === 'Approved'
                        ? 'Approved & Dispatched'
                        : proposal.status === 'Rejected'
                        ? 'Rejected'
                        : proposal.status === 'Revision Required'
                        ? 'Revision Required'
                        : 'Pending'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Email Delivery Status Banner */}
              {proposal.status === 'Approved' && (
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-emerald-600" />
                    <span className="font-semibold text-slate-700">Client & Director Notification:</span>
                    {proposal.emailDelivery?.status === 'SENT' ? (
                      <span className="text-emerald-700 font-medium">
                        Sent on {new Date(proposal.emailDelivery.sentAt).toLocaleString()} to (
                        {proposal.emailDelivery.recipients?.join(', ')})
                      </span>
                    ) : (
                      <span className="text-amber-700 font-medium">
                        {proposal.emailDelivery?.status || 'Pending Dispatch'}
                      </span>
                    )}
                  </div>
                  {proposal.emailDelivery?.status === 'FAILED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRetryEmail}
                      disabled={isRetryingEmail}
                      className="text-xs text-rose-600 border-rose-300 hover:bg-rose-50"
                    >
                      <RefreshCw className={`w-3 h-3 mr-1 ${isRetryingEmail ? 'animate-spin' : ''}`} />
                      <span>Retry Dispatch</span>
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* 2-Column Metadata & Project Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Card 1: Project & Client Info */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Briefcase className="w-4 h-4 text-brand-600" />
                  <h3 className="text-sm font-bold text-slate-900">Project & Client Association</h3>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Project Name &amp; Key:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {proposal.projectId?.key ? `${proposal.projectId.key} · ` : ''}
                      {proposal.projectId?.name || 'N/A'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Sub Project:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {proposal.subprojectId?.name
                        ? `${proposal.subprojectId.code ? `${proposal.subprojectId.code} – ` : ''}${proposal.subprojectId.name}`
                        : 'N/A'}
                    </span>
                  </div>

                  {(() => {
                    const snap = proposal.classificationSnapshot || {};
                    const pgCode = snap.practiceGroupCode || proposal.projectId?.practiceGroup?.code;
                    const pgName = snap.practiceGroupName || proposal.projectId?.practiceGroup?.name;
                    const fnCode = snap.functionCode || proposal.projectId?.function?.code;
                    const fnName = snap.functionName || proposal.projectId?.function?.name;
                    const prgCode = snap.programCode || proposal.projectId?.program?.code;
                    const prgName = snap.programName || proposal.projectId?.program?.name;
                    const formatPair = (c, n) => (c && n ? `${c} · ${n}` : c || n || '—');
                    return (
                      <>
                        <div className="flex justify-between items-center py-1 border-b border-slate-50">
                          <span className="text-slate-500 font-medium">Practice Group:</span>
                          <span className="font-semibold text-slate-800 text-right">
                            {formatPair(pgCode, pgName)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-slate-50">
                          <span className="text-slate-500 font-medium">Function:</span>
                          <span className="font-semibold text-slate-800 text-right">
                            {formatPair(fnCode, fnName)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-slate-50">
                          <span className="text-slate-500 font-medium">Program:</span>
                          <span className="font-semibold text-slate-800 text-right">
                            {formatPair(prgCode, prgName)}
                          </span>
                        </div>
                      </>
                    );
                  })()}

                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Client Organization:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {proposal.clientName || proposal.projectId?.clientName || 'General Client'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Assigned Project Manager:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {proposal.projectManagerId?.name || 'Not assigned'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-500 font-medium">Proposed By:</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {proposal.proposedById?.name || 'Unknown'} ({proposal.proposedById?.email || ''})
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Timeline & Review Info */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Clock className="w-4 h-4 text-brand-600" />
                  <h3 className="text-sm font-bold text-slate-900">Timeline & Review Status</h3>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Created Date:</span>
                    <span className="font-semibold text-slate-800">
                      {new Date(proposal.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Submission Date:</span>
                    <span className="font-semibold text-slate-800">
                      {proposal.submissionDate
                        ? new Date(proposal.submissionDate).toLocaleString()
                        : 'Not yet submitted'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-slate-50">
                    <span className="text-slate-500 font-medium">Reviewed By:</span>
                    <span className="font-semibold text-slate-800">
                      {proposal.approval?.reviewedBy?.name ||
                        proposal.adminApproval?.reviewedBy?.name ||
                        proposal.pmApproval?.reviewedBy?.name ||
                        'Pending review'}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-slate-500 font-medium">Review Decision Date:</span>
                    <span className="font-semibold text-slate-800">
                      {proposal.approval?.reviewedAt
                        ? new Date(proposal.approval.reviewedAt).toLocaleString()
                        : 'Awaiting decision'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Problem Statement Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-600" />
                <span>Problem Statement & Client Pain Point</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                {stage1.painPoint || proposal.painPoint || proposal.description || 'No pain point specified.'}
              </p>
            </div>

            {/* Proposed Solution Summary */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Proposed Solution Concept</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                {stage2.solutionDescription || proposal.description || 'No solution description specified.'}
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: SOLUTION STAGES (4 Clean Stages) */}
        {activeTab === 'stages' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5 animate-in fade-in duration-150">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">4 Solution Engineering Stages</h3>
              <p className="text-xs text-slate-500">
                Consolidated 4-stage architecture breakdown covering root cause, technical implementation, and expected ROI
              </p>
            </div>

            <div className="space-y-6 pt-2">
              {/* Stage 1 */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-800 text-xs flex items-center justify-center font-bold">
                        1
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        Stage 1: Problem & Root Cause
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Client Pain Point & Bottleneck
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage1.painPoint || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Business Impact
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage1.businessImpact || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Root Cause
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage1.rootCause || 'None recorded'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 text-xs flex items-center justify-center font-bold">
                        2
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        Stage 2: Proposed Solution
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Solution Description
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage2.solutionDescription || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        How It Solves the Problem
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage2.howItSolves || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Expected Outcome
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage2.expectedOutcome || 'None recorded'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-800 text-xs flex items-center justify-center font-bold">
                        3
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        Stage 3: Implementation & Risks
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Technical Approach & Tools
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage3.technicalApproach || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Key Risks & Mitigation
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage3.risksAndMitigation || 'None recorded'}
                      </p>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Dependencies
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage3.dependencies || 'None recorded'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stage 4 */}
              <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs flex flex-col justify-between">
                <div>
                  <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-purple-100 text-purple-800 text-xs flex items-center justify-center font-bold">
                        4
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        Stage 4: Resources, Timeline & Benefits
                      </span>
                    </div>
                  </div>
                  <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-700">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                          Required Effort
                        </h5>
                        <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                          {stage4.requiredResources || 'None recorded'}
                        </p>
                      </div>
                      <div>
                        <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                          Delivery Timeline
                        </h5>
                        <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                          {stage4.estimatedTimeline || 'None recorded'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <h5 className="font-semibold text-slate-800 text-xs uppercase tracking-wider mb-1">
                        Expected Quantitative Return (ROI)
                      </h5>
                      <p className="p-3 bg-slate-50/80 rounded-lg border border-slate-100 whitespace-pre-wrap">
                        {stage4.expectedBenefits || 'None recorded'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: DOCUMENTS */}
        {activeTab === 'documents' && (
          <div className="space-y-6 animate-in fade-in duration-150">
            {canEdit && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
                  Upload Proposal Asset
                </h3>
                <form onSubmit={handleUploadDocument} className="flex flex-col sm:flex-row items-center gap-3">
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full sm:w-56 p-2 text-xs border border-slate-300 rounded-lg outline-none bg-white"
                  >
                    <option value="SOLUTION">Solution Document</option>
                    <option value="PROBLEM_STATEMENT">Problem Statement Document</option>
                  </select>

                  <input
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files[0])}
                    className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
                  />

                  <Button
                    type="submit"
                    size="sm"
                    disabled={isUploading || !selectedFile}
                    className="w-full sm:w-auto bg-brand-600 hover:bg-brand-700 text-white"
                  >
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
                  </Button>
                </form>
                {uploadError && <p className="text-xs text-rose-500 mt-2">{uploadError}</p>}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Problem Statement Docs */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Problem Statement Documents ({problemDocs.length}/10)
                  </h3>
                </div>

                {problemDocs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center italic">
                    No problem statement documents uploaded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {problemDocs.map((doc) => (
                      <div
                        key={doc._id}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                          <div className="truncate">
                            <p className="font-semibold text-slate-800 truncate">{doc.originalName}</p>
                            <p className="text-[10px] text-slate-400">
                              {(doc.fileSize / 1024).toFixed(0)} KB • {new Date(doc.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDownloadDocument(doc)}
                            className="p-1 text-slate-500 hover:text-brand-600 cursor-pointer"
                            title="Download document"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc._id)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="Delete document"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Solution Docs */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Solution Architecture Documents ({solutionDocs.length}/10)
                  </h3>
                </div>

                {solutionDocs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center italic">
                    No solution architecture documents uploaded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {solutionDocs.map((doc) => (
                      <div
                        key={doc._id}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate pr-2">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div className="truncate">
                            <p className="font-semibold text-slate-800 truncate">{doc.originalName}</p>
                            <p className="text-[10px] text-slate-400">
                              {(doc.fileSize / 1024).toFixed(0)} KB • {new Date(doc.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDownloadDocument(doc)}
                            className="p-1 text-slate-500 hover:text-brand-600 cursor-pointer"
                            title="Download document"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc._id)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              title="Delete document"
                            >
                              <Trash2 className="w-4 h-4" />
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
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6 animate-in fade-in duration-150">
            <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand-600" />
              <span>Discussion & Feedback Thread</span>
            </h3>

            <div className="space-y-4">
              {proposal.comments?.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 italic">
                  No comments or notes added yet.
                </div>
              ) : (
                proposal.comments.map((comment) => (
                  <div key={comment._id} className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        {comment.authorId?.name || 'Reviewer'} ({comment.authorId?.role || 'Member'})
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap">{comment.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="pt-4 border-t border-slate-100 space-y-3">
              <textarea
                rows={3}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Write feedback or notes..."
                className="w-full p-3 text-xs sm:text-sm border border-slate-200 rounded-lg outline-none focus:border-brand-500"
              />
              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingComment || !newComment.trim()}
                  className="bg-brand-600 hover:bg-brand-700 text-white"
                >
                  <Send className="w-3.5 h-3.5 mr-1" />
                  <span>{isSubmittingComment ? 'Posting...' : 'Post Comment'}</span>
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* CONFIRMATION / ACTION MODAL (Shared Modal with X header, Escape & backdrop close) */}
      <Modal
        isOpen={actionModal.isOpen}
        onClose={() =>
          setActionModal({
            isOpen: false,
            decision: '',
            title: '',
            reasonRequired: false,
            reason: '',
            isSubmitting: false,
            error: '',
          })
        }
        title={actionModal.title}
        maxWidth="max-w-md"
        hasUnsavedChanges={Boolean(actionModal.reason?.trim()) && !actionModal.isSubmitting}
      >
        <div className="space-y-4">
          {actionModal.error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
              {actionModal.error}
            </div>
          )}

          <p className="text-xs text-slate-600">
            {actionModal.decision === 'Approved'
              ? 'Are you sure you want to approve this solution proposal? This will immediately finalize the review and dispatch an approval email with PDF attachment.'
              : actionModal.decision === 'SUBMIT'
              ? 'Are you sure you want to submit this proposal for Project Manager and Admin approval review?'
              : `Please provide a detailed explanation for why this proposal is being ${actionModal.decision.toLowerCase()}.`}
          </p>

          {(actionModal.reasonRequired || actionModal.decision === 'Approved') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {actionModal.reasonRequired ? 'Reason / Explanation *' : 'Review Comments (Optional)'}
              </label>
              <textarea
                rows={4}
                value={actionModal.reason}
                onChange={(e) =>
                  setActionModal((prev) => ({ ...prev, reason: e.target.value, error: '' }))
                }
                placeholder={
                  actionModal.reasonRequired
                    ? 'Explain required revisions or justification for rejection...'
                    : 'Add any congratulatory notes or conditions...'
                }
                className="w-full p-3 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand-500"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              disabled={actionModal.isSubmitting}
              onClick={() =>
                setActionModal({
                  isOpen: false,
                  decision: '',
                  title: '',
                  reasonRequired: false,
                  reason: '',
                  isSubmitting: false,
                  error: '',
                })
              }
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={actionModal.isSubmitting}
              disabled={actionModal.isSubmitting}
              onClick={handleExecuteAction}
              className={
                actionModal.decision === 'Rejected'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : actionModal.decision === 'Revision Required'
                  ? 'bg-purple-600 hover:bg-purple-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }
            >
              {actionModal.isSubmitting ? 'Processing...' : 'Confirm Decision'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
