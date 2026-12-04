import React, { useState } from 'react';
import { useNavigate , Link } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { StatusBadge } from '../../components/common/Badge';
import { Pagination } from '../../components/common/Pagination';
import { EmptyState } from '../../components/common/EmptyState';
import { SearchableDropdown } from '../../components/common/SearchableDropdown';
import { ClassificationFilterBar } from '../../components/common/ClassificationFilterBar';
import {
  canReviewProposal,
  canEditProposal,
  canDeleteProposal,
  isApproverRole,
} from '../../utils/proposalPermissions';
import {
  Search,
  Filter,
  Plus,
  FileSpreadsheet,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  UserCheck,
  Calendar,
} from 'lucide-react';

export const ProposalList = ({
  proposals = [],
  pagination,
  projects = [],
  currentUser,
  filters,
  onFilterChange,
  onPageChange,
  onLimitChange,
  onViewProposal,
  onEditProposal,
  onDeleteProposal,
  onOpenCreate,
  onExportExcel,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const isAdmin = ['admin', 'super_admin'].includes(currentUser?.role);
  const isPM = currentUser?.role === 'project_manager' || isAdmin;
  const isApprover = isApproverRole(currentUser?.role);
  const canCreate = currentUser?.role !== 'client';
  const showActionsColumn =
    isApprover ||
    proposals.some((p) => canEditProposal(currentUser, p) || canDeleteProposal(currentUser, p));

  // Inline Quick Review Action Dialog State
  const [reviewDialog, setReviewDialog] = useState({
    isOpen: false,
    proposalId: '',
    proposalTitle: '',
    decision: '', // 'Approved' | 'Rejected' | 'Revision Required'
    reason: '',
    isSubmitting: false,
    error: '',
  });

  const handleOpenReview = (proposal, decision) => {
    setReviewDialog({
      isOpen: true,
      proposalId: proposal._id,
      proposalTitle: proposal.title,
      decision,
      reason: '',
      isSubmitting: false,
      error: '',
    });
  };

  const handleExecuteReview = async () => {
    if (['Rejected', 'Revision Required'].includes(reviewDialog.decision) && !reviewDialog.reason.trim()) {
      setReviewDialog((prev) => ({
        ...prev,
        error: 'A reason or comment is required for rejection or revision requests.',
      }));
      return;
    }

    setReviewDialog((prev) => ({ ...prev, isSubmitting: true, error: '' }));

    try {
      await api.post(`/proposals/${reviewDialog.proposalId}/review`, {
        decision: reviewDialog.decision,
        comments: reviewDialog.reason,
        reason: reviewDialog.reason,
      });

      setReviewDialog({
        isOpen: false,
        proposalId: '',
        proposalTitle: '',
        decision: '',
        reason: '',
        isSubmitting: false,
        error: '',
      });

      if (onRefresh) onRefresh();
    } catch (err) {
      console.error(err);
      setReviewDialog((prev) => ({
        ...prev,
        isSubmitting: false,
        error: err.response?.data?.message || 'Failed to submit review decision.',
      }));
    }
  };

  // Dropdown options
  const projectOptions = [
    { value: '', label: 'All Projects' },
    ...projects.map((p) => ({
      value: p._id,
      label: p.key ? `${p.key} · ${p.name}` : p.name,
      sublabel: p.program?.code ? `${p.practiceGroup?.code || ''} · ${p.program.code}` : (p.key || p.clientName),
    })),
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'Draft', label: 'Draft' },
    { value: 'Pending Approval', label: 'Pending Approval' },
    { value: 'Approved', label: 'Approved' },
    { value: 'Revision Required', label: 'Revision Required' },
    { value: 'Rejected', label: 'Rejected' },
  ];

  const priorityOptions = [
    { value: '', label: 'All Priorities' },
    { value: 'Low', label: 'Low' },
    { value: 'Medium', label: 'Medium' },
    { value: 'High', label: 'High' },
    { value: 'Critical', label: 'Critical' },
  ];

  return (
    <div className="space-y-4">
      {/* Top Search & Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Proposal ID, Title, Client, or Pain Point..."
            value={filters.search || ''}
            onChange={(e) => onFilterChange('search', e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={onExportExcel}
            className="text-xs text-slate-700 hover:text-slate-900 border-slate-300"
            title="Export filtered proposals to Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            <span>Export to Excel</span>
          </Button>

          {canCreate && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenCreate ? onOpenCreate : () => navigate('/proposals/new')}
              className="bg-brand-600 hover:bg-brand-700 text-white shadow-xs"
            >
              <Plus className="w-4 h-4 mr-1" />
              <span>Create Proposal</span>
            </Button>
          )}
        </div>
      </div>

      {/* Filter Row with SearchableDropdown */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3 flex-wrap text-xs">
        <div className="flex items-center gap-1.5 text-slate-500 font-semibold">
          <Filter className="w-3.5 h-3.5 text-brand-600" />
          <span>Filter By:</span>
        </div>

        {/* Project Dropdown */}
        <div className="w-48">
          <SearchableDropdown
            options={projectOptions}
            value={filters.projectId || ''}
            onChange={(val) => onFilterChange('projectId', val)}
            placeholder="All Projects"
            searchPlaceholder="Search project..."
          />
        </div>

        {/* Status Dropdown */}
        <div className="w-44">
          <SearchableDropdown
            options={statusOptions}
            value={filters.status || ''}
            onChange={(val) => onFilterChange('status', val)}
            placeholder="All Statuses"
            searchPlaceholder="Search status..."
          />
        </div>

        {/* Priority Dropdown */}
        <div className="w-36">
          <SearchableDropdown
            options={priorityOptions}
            value={filters.priority || ''}
            onChange={(val) => onFilterChange('priority', val)}
            placeholder="All Priorities"
            searchPlaceholder="Search priority..."
          />
        </div>

        <ClassificationFilterBar
          practiceGroupCode={filters.practiceGroupCode || ''}
          functionCode={filters.functionCode || ''}
          programCode={filters.programCode || ''}
          subprojectId={filters.subprojectId || ''}
          projectId={filters.projectId || ''}
          showFunction={true}
          showSubproject={true}
          onChange={(patch) => onFilterChange('CLASSIFICATION', patch)}
        />

        {/* Clear Filters Button */}
        {(filters.search || filters.projectId || filters.practiceGroupCode || filters.functionCode || filters.programCode || filters.subprojectId || filters.status || filters.priority) && (
          <button
            type="button"
            onClick={() => onFilterChange('RESET')}
            className="text-brand-600 hover:text-brand-700 font-semibold underline ml-auto text-xs"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* STATIC TABLE VIEW CONTAINER (Fixed-height, sticky header, internal scroll) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col h-[520px]">
        {proposals.length === 0 ? (
          <EmptyState
            title="No solution proposals found"
            description="Create your first proposal draft or adjust filter parameters."
            actionText={canCreate ? 'Create Proposal' : undefined}
            onAction={canCreate ? (onOpenCreate ? onOpenCreate : () => navigate('/proposals/new')) : undefined}
          />
        ) : (
          <div className="overflow-x-auto overflow-y-auto flex-1 relative scroll-left">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 z-10 border-b border-slate-200 shadow-2xs">
                <tr className="text-slate-500 uppercase tracking-wider font-semibold whitespace-nowrap">
                  <th className="px-3.5 py-3 w-32">Proposal ID</th>
                  <th className="px-3.5 py-3 min-w-[200px]">Title</th>
                  <th className="px-3.5 py-3 w-40">Project</th>
                  <th className="px-3.5 py-3 w-36">Subproject</th>
                  <th className="px-3.5 py-3 w-32">Client</th>
                  <th className="px-3.5 py-3 w-32">Proposed By</th>
                  <th className="px-3.5 py-3 w-32">Project Manager</th>
                  <th className="px-3.5 py-3 w-28">Created Date</th>
                  <th className="px-3.5 py-3 w-36">Status</th>
                  {showActionsColumn && <th className="px-3.5 py-3 text-right w-32">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {proposals.map((p) => {
                  const canReview = canReviewProposal(currentUser, p);
                  const canEdit = canEditProposal(currentUser, p);
                  const canDelete = canDeleteProposal(currentUser, p);

                  return (
                    <tr
                      key={p._id}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer whitespace-nowrap"
                      onClick={() => onViewProposal ? onViewProposal(p._id) : navigate(`/proposals/${p._id}`)}
                    >
                      {/* Proposal ID (Clickable Link) */}
                      <td className="px-3.5 py-3 font-mono font-bold text-brand-600 hover:underline">
                        <Link
                          to={`/proposals/${p._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:underline"
                        >
                          {p.proposalId}
                        </Link>
                      </td>

                      {/* Title (Clickable Link) */}
                      <td className="px-3.5 py-3 max-w-[240px] truncate">
                        <Link
                          to={`/proposals/${p._id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-slate-800 hover:text-brand-600 block truncate"
                          title={p.title}
                        >
                          {p.title}
                        </Link>
                      </td>

                      {/* Project */}
                      <td className="px-3.5 py-3 max-w-[170px] truncate">
                        <span
                          className="font-medium text-slate-700 truncate block"
                          title={p.projectId?.key ? `${p.projectId.key} · ${p.projectId.name}` : (p.projectId?.name || 'General')}
                        >
                          {p.projectId?.key ? `${p.projectId.key} · ${p.projectId.name}` : (p.projectId?.name || 'General')}
                        </span>
                      </td>

                      {/* Subproject */}
                      <td className="px-3.5 py-3 max-w-[140px] truncate text-slate-500 font-mono text-[11px]">
                        {p.subprojectId?.name ? (
                          <span title={`${p.subprojectId.code || ''}: ${p.subprojectId.name}`} className="block truncate">
                            {p.subprojectId.code ? `${p.subprojectId.code}: ` : ''}{p.subprojectId.name}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-sans italic">—</span>
                        )}
                      </td>

                      {/* Client */}
                      <td className="px-3.5 py-3 max-w-[130px] truncate text-slate-600">
                        <span title={p.clientName || p.projectId?.clientName || '—'} className="block truncate">
                          {p.clientName || p.projectId?.clientName || '—'}
                        </span>
                      </td>

                      {/* Proposed By */}
                      <td className="px-3.5 py-3 max-w-[130px] truncate">
                        <span className="text-slate-700 block truncate" title={p.proposedById?.name || 'Unknown'}>
                          {p.proposedById?.name || 'Unknown'}
                        </span>
                      </td>

                      {/* Project Manager */}
                      <td className="px-3.5 py-3 max-w-[130px] truncate text-slate-600">
                        <span title={p.projectManagerId?.name || p.projectId?.projectManagerId?.name || 'Not assigned'} className="block truncate">
                          {p.projectManagerId?.name || p.projectId?.projectManagerId?.name || 'Not assigned'}
                        </span>
                      </td>

                      {/* Created Date */}
                      <td className="px-3.5 py-3 text-slate-500 text-[11px]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>

                      {/* Status Badge */}
                      <td className="px-3.5 py-3">
                        <StatusBadge status={p.status} />
                      </td>

                      {/* Actions Column (Review / Edit / Delete based on role & status, no eye icon) */}
                      {showActionsColumn && (
                        <td className="px-3.5 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() =>
                                  onEditProposal ? onEditProposal(p) : navigate(`/proposals/${p._id}/edit`)
                                }
                                className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                                title="Edit"
                                aria-label="Edit proposal"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canDelete && onDeleteProposal && (
                              <button
                                type="button"
                                onClick={() => onDeleteProposal(p._id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete"
                                aria-label="Delete proposal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canReview && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenReview(p, 'Approved')}
                                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                                  title="Approve Proposal"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenReview(p, 'Revision Required')}
                                  className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition-colors"
                                  title="Request Revision"
                                >
                                  <AlertTriangle className="w-4 h-4" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenReview(p, 'Rejected')}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Reject Proposal"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination Outside Table */}
      {pagination && (pagination.total > 0 || pagination.pages > 1) && (
        <div className="flex justify-end pt-1">
          <Pagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            pages={pagination.pages}
            onPageChange={onPageChange}
            onLimitChange={onLimitChange}
          />
        </div>
      )}

      {/* Confirmation / Reason Modal for Review Actions */}
      <Modal
        isOpen={reviewDialog.isOpen}
        onClose={() => setReviewDialog({ isOpen: false, proposalId: '', proposalTitle: '', decision: '', reason: '', isSubmitting: false, error: '' })}
        title={
          reviewDialog.decision === 'Approved'
            ? 'Approve Solution Proposal'
            : reviewDialog.decision === 'Revision Required'
            ? 'Request Revision'
            : 'Reject Solution Proposal'
        }
        maxWidth="max-w-md"
        hasUnsavedChanges={Boolean(reviewDialog.reason?.trim()) && !reviewDialog.isSubmitting}
      >
        <div className="space-y-4">
          {reviewDialog.error && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
              {reviewDialog.error}
            </div>
          )}

          <p className="text-xs text-slate-600">
            {reviewDialog.decision === 'Approved'
              ? `Confirm approval for "${reviewDialog.proposalTitle}". This will finalize the proposal and dispatch an email with the PDF summary.`
              : `Please provide a detailed justification for "${reviewDialog.proposalTitle}" (${reviewDialog.decision.toLowerCase()}).`}
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {reviewDialog.decision === 'Approved' ? 'Comments (Optional)' : 'Reason / Feedback *'}
            </label>
            <textarea
              rows={4}
              value={reviewDialog.reason}
              onChange={(e) => setReviewDialog((prev) => ({ ...prev, reason: e.target.value, error: '' }))}
              placeholder={
                reviewDialog.decision === 'Approved'
                  ? 'Optional congratulatory notes or conditions...'
                  : 'Detail required improvements or reason for rejection...'
              }
              className="w-full p-3 text-xs border border-slate-300 rounded-lg outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              variant="outline"
              disabled={reviewDialog.isSubmitting}
              onClick={() => setReviewDialog({ isOpen: false, proposalId: '', proposalTitle: '', decision: '', reason: '', isSubmitting: false, error: '' })}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={reviewDialog.isSubmitting}
              disabled={reviewDialog.isSubmitting}
              onClick={handleExecuteReview}
              className={
                reviewDialog.decision === 'Rejected'
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : reviewDialog.decision === 'Revision Required'
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }
            >
              {reviewDialog.isSubmitting ? 'Processing...' : 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
