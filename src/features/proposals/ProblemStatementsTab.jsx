import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { PriorityBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { ClassificationFilterBar } from '../../components/common/ClassificationFilterBar';
import { ProjectClassificationSummary } from '../../components/common/ProjectClassificationSummary';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  Search,
  Plus,
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  FileText,
  AlertCircle,
  Trash2,
  Edit2,
  Upload,
  Download,
  Eye,
  FileCode,
  X,
  Layers,
} from 'lucide-react';

export const ProblemStatementsTab = ({
  projects = [],
  currentUser,
  onCreateProposalFromStatement,
}) => {
  const navigate = useNavigate();
  const [statements, setStatements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [clsFilters, setClsFilters] = useState({ practiceGroupCode: '', functionCode: '', programCode: '', subprojectId: '' });
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Selected Statement Detail Drawer / Modal
  const [selectedStatement, setSelectedStatement] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  // Modal State for New / Edit Statement
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStatement, setEditingStatement] = useState(null);
  const [subprojects, setSubprojects] = useState([]);
  const [formData, setFormData] = useState({
    projectId: '',
    subprojectId: '',
    title: '',
    description: '',
    priority: 'Medium',
    category: 'Process Inefficiency',
  });
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchStatements = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page || 1),
        limit: String(pagination.limit || 12),
      });
      if (search) params.append('search', search);
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (clsFilters.practiceGroupCode) params.append('practiceGroupCode', clsFilters.practiceGroupCode);
      if (clsFilters.functionCode) params.append('functionCode', clsFilters.functionCode);
      if (clsFilters.programCode) params.append('programCode', clsFilters.programCode);
      if (clsFilters.subprojectId) params.append('subprojectId', clsFilters.subprojectId);
      if (priorityFilter) params.append('priority', priorityFilter);
      if (statusFilter) params.append('status', statusFilter);

      const res = await api.get(`/problem-statements?${params.toString()}`);
      // Correctly unpack res.data.data
      setStatements(res.data?.data || res.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err) {
      console.error('[ProblemStatementsTab] Failed to fetch:', err);
      setStatements([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatements();
  }, [search, selectedProjectId, clsFilters, priorityFilter, statusFilter, pagination.page, pagination.limit]);

  const handleOpenDetail = async (stmt) => {
    setIsLoadingDetail(true);
    setSelectedStatement(stmt);
    try {
      const res = await api.get(`/problem-statements/${stmt._id}`);
      setSelectedStatement(res.data?.data || res.data || stmt);
    } catch (err) {
      console.error('Failed to load statement details:', err);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleProjectSelect = async (projId) => {
    setFormData((prev) => ({ ...prev, projectId: projId, subprojectId: '' }));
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

  const openCreateStatementModal = () => {
    setEditingStatement(null);
    const blank = {
      projectId: '',
      subprojectId: '',
      title: '',
      description: '',
      priority: 'Medium',
      category: 'Process Inefficiency',
    };
    setFormData(blank);
    setInitialFormSnapshot(JSON.stringify(blank));
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditStatementModal = (stmt, e) => {
    if (e) e.stopPropagation();
    setEditingStatement(stmt);
    const filled = {
      projectId: stmt.projectId?._id || stmt.projectId || '',
      subprojectId: stmt.subprojectId?._id || stmt.subprojectId || '',
      title: stmt.title || '',
      description: stmt.description || '',
      priority: stmt.priority || 'Medium',
      category: stmt.category || 'Process Inefficiency',
    };
    setFormData(filled);
    setInitialFormSnapshot(JSON.stringify(filled));
    setFormError('');
    setIsModalOpen(true);
  };

  const handleCreateStatement = async (e) => {
    e.preventDefault();
    if (!formData.projectId || !formData.title.trim() || !formData.description.trim()) {
      setFormError('Please fill in Project, Title, and Problem Description');
      return;
    }

    setIsSubmitting(true);
    setFormError('');
    try {
      if (editingStatement) {
        await api.put(`/problem-statements/${editingStatement._id}`, {
          title: formData.title.trim(),
          description: formData.description.trim(),
          priority: formData.priority,
          category: formData.category,
        });
        toast.success('Problem statement updated.');
      } else {
        await api.post('/problem-statements', formData);
        toast.success('Problem statement created.');
      }
      setIsModalOpen(false);
      setEditingStatement(null);
      await fetchStatements();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || (typeof err === 'string' ? err : 'Failed to save problem statement');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeStatementModal = () => {
    setIsModalOpen(false);
    setEditingStatement(null);
  };

  const handleCancelStatementModal = async () => {
    const isDirty = isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !isSubmitting;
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
    closeStatementModal();
  };

  const handleDeleteStatement = async (id, e) => {
    if (e) e.stopPropagation();
    const confirmed = await confirmDialog({
      title: 'Delete Problem Statement',
      message: 'Are you sure you want to delete this problem statement?',
      confirmText: 'Delete Statement',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/problem-statements/${id}`);
      notify.success('Problem statement deleted.');
      if (selectedStatement?._id === id) setSelectedStatement(null);
      fetchStatements();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete problem statement');
    }
  };

  const handleUploadDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStatement) return;

    setIsUploadingDoc(true);
    const fd = new FormData();
    fd.append('file', file);
    try {
      await api.post(`/problem-statements/${selectedStatement._id}/documents`, fd);
      const res = await api.get(`/problem-statements/${selectedStatement._id}`);
      setSelectedStatement(res.data?.data || res.data);
      notify.success(`Document "${file.name}" uploaded.`);
      fetchStatements();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to upload document');
    } finally {
      setIsUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleDownloadDoc = async (doc) => {
    try {
      const res = await api.get(`/problem-statements/${selectedStatement._id}/documents/${doc._id}/download`, {
        responseType: 'blob',
      });
      const blob = res instanceof Blob ? res : (res?.data instanceof Blob ? res.data : new Blob([res?.data || res]));
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName || 'document';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      notify.success(`Downloaded "${doc.originalName || 'document'}".`);
    } catch (err) {
      console.error('Failed to download document:', err);
      notify.error(err.response?.data?.message || err.message || 'Failed to download document');
    }
  };

  const handlePreviewPdf = async (doc) => {
    try {
      const res = await api.get(`/problem-statements/${selectedStatement._id}/documents/${doc._id}/download?inline=true`, {
        responseType: 'blob',
      });
      const blob = res instanceof Blob ? res : (res?.data instanceof Blob ? res.data : new Blob([res?.data || res], { type: 'application/pdf' }));
      const url = window.URL.createObjectURL(blob);
      setPdfPreviewUrl(url);
    } catch (err) {
      console.error('Failed to load PDF preview:', err);
      notify.error(err.response?.data?.message || err.message || 'Unable to preview document.');
    }
  };

  const isDocPdf = (name = '') => name.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Statement ID (e.g. PS-001), Title, or Description..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-brand-500 bg-slate-50 focus:bg-white transition-colors"
          />
        </div>

        {/* Filters and Add */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedProjectId}
            onChange={(e) => {
              setSelectedProjectId(e.target.value);
              setClsFilters((prev) => ({ ...prev, subprojectId: '' }));
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white outline-none focus:border-brand-500 max-w-[170px] truncate"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.key ? `${p.key} · ` : ''}{p.name}
              </option>
            ))}
          </select>

          <ClassificationFilterBar
            practiceGroupCode={clsFilters.practiceGroupCode}
            functionCode={clsFilters.functionCode}
            programCode={clsFilters.programCode}
            subprojectId={clsFilters.subprojectId}
            projectId={selectedProjectId}
            showFunction={true}
            showSubproject={true}
            onChange={(patch) => {
              setClsFilters((prev) => ({ ...prev, ...patch }));
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 bg-white outline-none focus:border-brand-500"
          >
            <option value="">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Linked to Proposal">Linked to Proposal</option>
            <option value="Closed">Closed</option>
          </select>

          <Button
            variant="primary"
            size="sm"
            onClick={openCreateStatementModal}
            icon={Plus}
          >
            Add Problem Statement
          </Button>
        </div>
      </div>

      {/* Grid of Problem Statements (3 cols desktop, 2 cols tablet, 1 col mobile) */}
      {statements.length === 0 ? (
        <EmptyState
          title="No problem statements recorded"
          description="Log key operational pain points or client bottlenecks to kickstart solution proposals."
          actionText="Add Problem Statement"
          onAction={openCreateStatementModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {statements.map((stmt) => (
            <div
              key={stmt._id}
              onClick={() => handleOpenDetail(stmt)}
              className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:shadow-md hover:border-brand-300 transition-all flex flex-col justify-between cursor-pointer"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-brand-600 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                    {stmt.statementId}
                  </span>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <PriorityBadge priority={stmt.priority} />
                    {(String(stmt.identifiedById?._id || stmt.identifiedById) === String(currentUser?._id) ||
                      ['admin', 'super_admin'].includes(currentUser?.role)) && (
                      <button
                        type="button"
                        onClick={(e) => openEditStatementModal(stmt, e)}
                        className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50"
                        title="Edit"
                        aria-label="Edit statement"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {['admin', 'super_admin'].includes(currentUser?.role) && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteStatement(stmt._id, e)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="Delete"
                        aria-label="Delete statement"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h4 className="font-semibold text-slate-800 text-sm hover:text-brand-600 transition-colors">
                  {stmt.title}
                </h4>
                <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">
                  {stmt.description}
                </p>

                <div className="text-[11px] text-slate-400 space-y-0.5 pt-2 border-t border-slate-100">
                  <p className="truncate">
                    <span className="font-medium text-slate-600">Project:</span>{' '}
                    {stmt.projectId?.key ? `${stmt.projectId.key} · ` : ''}
                    {stmt.projectId?.name || 'General'}
                    {stmt.subprojectId?.code && (
                      <span className="ml-1.5 text-[10px] font-mono bg-slate-100 text-slate-600 px-1 py-0.5 rounded">
                        {stmt.subprojectId.code}
                      </span>
                    )}
                  </p>
                  <p className="truncate">
                    <span className="font-medium text-slate-600">Client:</span> {stmt.clientName || stmt.projectId?.clientName || '—'}
                  </p>
                  {stmt.documents?.length > 0 && (
                    <p className="text-brand-600 font-medium">
                      {stmt.documents.length} document{stmt.documents.length === 1 ? '' : 's'} attached
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    stmt.status === 'Linked to Proposal'
                      ? 'bg-purple-50 text-purple-700 border border-purple-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {stmt.status}
                </span>

                <button
                  onClick={() => onCreateProposalFromStatement(stmt)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline"
                >
                  Draft Proposal
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.total > 0 && (
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          pages={pagination.pages}
          limitOptions={[12, 24, 48]}
          onPageChange={(p) => setPagination((prev) => ({ ...prev, page: p }))}
          onLimitChange={(l) => setPagination((prev) => ({ ...prev, limit: l, page: 1 }))}
        />
      )}

      {/* Detail Drawer / Modal */}
      {selectedStatement && (
        <Modal
          isOpen={Boolean(selectedStatement)}
          onClose={() => setSelectedStatement(null)}
          title={`Problem Statement: ${selectedStatement.statementId}`}
        >
          <div className="space-y-5 text-xs text-slate-700 max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="font-mono text-sm font-bold text-brand-600">
                {selectedStatement.statementId}
              </span>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={selectedStatement.priority} />
                <span className="px-2 py-0.5 text-xs font-semibold bg-slate-100 rounded-full text-slate-700 border border-slate-200">
                  {selectedStatement.status}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 mb-1">
                {selectedStatement.title}
              </h3>
              <p className="text-xs text-slate-500">
                Project: <strong className="text-slate-700">{selectedStatement.projectId?.key ? `${selectedStatement.projectId.key} · ` : ''}{selectedStatement.projectId?.name || '—'}</strong>
                {selectedStatement.subprojectId?.name && (
                  <>
                    {'  •  '}
                    Subproject: <strong className="text-slate-700">{selectedStatement.subprojectId.code ? `${selectedStatement.subprojectId.code} – ` : ''}{selectedStatement.subprojectId.name}</strong>
                  </>
                )}
                {'  •  '}
                Client: <strong className="text-slate-700">{selectedStatement.clientName || selectedStatement.projectId?.clientName || '—'}</strong>
                {'  •  '}
                Reported: <span>{new Date(selectedStatement.createdAt || Date.now()).toLocaleDateString()}</span>
              </p>
            </div>

            <ProjectClassificationSummary
              project={{
                ...(selectedStatement.projectId || {}),
                practiceGroup:
                  selectedStatement.projectId?.practiceGroup?.code
                    ? selectedStatement.projectId.practiceGroup
                    : selectedStatement.classificationSnapshot?.practiceGroupCode
                    ? {
                        code: selectedStatement.classificationSnapshot.practiceGroupCode,
                        name: selectedStatement.classificationSnapshot.practiceGroupName,
                      }
                    : undefined,
                function:
                  selectedStatement.projectId?.function?.code
                    ? selectedStatement.projectId.function
                    : selectedStatement.classificationSnapshot?.functionCode
                    ? {
                        code: selectedStatement.classificationSnapshot.functionCode,
                        name: selectedStatement.classificationSnapshot.functionName,
                      }
                    : undefined,
                program:
                  selectedStatement.projectId?.program?.code
                    ? selectedStatement.projectId.program
                    : selectedStatement.classificationSnapshot?.programCode
                    ? {
                        code: selectedStatement.classificationSnapshot.programCode,
                        name: selectedStatement.classificationSnapshot.programName,
                      }
                    : undefined,
              }}
            />

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Problem Description
              </h4>
              <p className="whitespace-pre-wrap text-slate-800 leading-relaxed text-xs sm:text-sm">
                {selectedStatement.description}
              </p>
            </div>

            {/* Linked Solution Proposals */}
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Linked Solution Proposals ({selectedStatement.linkedProposals?.length || 0})
              </h4>
              {(!selectedStatement.linkedProposals || selectedStatement.linkedProposals.length === 0) ? (
                <p className="text-slate-400 italic text-xs py-2 bg-slate-50 px-3 rounded-lg border border-slate-100">
                  No solution proposal linked yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selectedStatement.linkedProposals.map((prop) => (
                    <div
                      key={prop._id}
                      onClick={() => navigate(`/proposals/${prop._id}`)}
                      className="p-3 flex items-center justify-between hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <div>
                        <span className="font-mono font-bold text-brand-600 mr-2">{prop.proposalId}</span>
                        <span className="font-semibold text-slate-800">{prop.title}</span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">{prop.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attached Documents */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Attached Documents ({selectedStatement.documents?.length || 0})
                </h4>
                <label className="cursor-pointer px-2.5 py-1 text-xs font-semibold text-brand-600 hover:bg-brand-50 rounded-lg border border-brand-200 inline-flex items-center gap-1 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUploadingDoc ? 'Uploading...' : 'Upload Doc'}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleUploadDoc}
                    disabled={isUploadingDoc}
                  />
                </label>
              </div>

              {(!selectedStatement.documents || selectedStatement.documents.length === 0) ? (
                <p className="text-slate-400 italic text-xs py-2 bg-slate-50 px-3 rounded-lg border border-slate-100">
                  No documents attached.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedStatement.documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="p-3 bg-white rounded-lg border border-slate-200 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2 truncate pr-2">
                        <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-800 truncate" title={doc.originalName}>
                          {doc.originalName}
                        </span>
                        {doc.fileSize && (
                          <span className="text-[10px] text-slate-400">
                            ({Math.round(doc.fileSize / 1024)} KB)
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDocPdf(doc.originalName) && (
                          <button
                            onClick={() => handlePreviewPdf(doc)}
                            className="p-1.5 rounded-lg text-brand-600 hover:bg-brand-50"
                            title="Preview PDF"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDownloadDoc(doc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                          title="Download Document"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedStatement(null)}
              >
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const s = selectedStatement;
                  setSelectedStatement(null);
                  onCreateProposalFromStatement(s);
                }}
              >
                Draft Proposal from this Statement
                <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* In-App PDF Preview Modal */}
      {pdfPreviewUrl && (
        <Modal
          isOpen={Boolean(pdfPreviewUrl)}
          onClose={() => {
            window.URL.revokeObjectURL(pdfPreviewUrl);
            setPdfPreviewUrl(null);
          }}
          title="Document Preview"
        >
          <div className="w-full h-[70vh]">
            <iframe
              src={pdfPreviewUrl}
              className="w-full h-full rounded-lg border border-slate-200"
              title="PDF Preview"
            />
          </div>
        </Modal>
      )}

      {/* Create / Edit Problem Statement Modal */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={closeStatementModal}
          title={editingStatement ? `Edit Problem Statement (${editingStatement.statementId})` : 'Identify New Problem Statement'}
          hasUnsavedChanges={isModalOpen && JSON.stringify(formData) !== initialFormSnapshot && !isSubmitting}
        >
          <form onSubmit={handleCreateStatement} className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Project <span className="text-rose-500">*</span>
              </label>
              <select
                value={formData.projectId}
                disabled={Boolean(editingStatement)}
                onChange={(e) => handleProjectSelect(e.target.value)}
                className={`w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500 ${
                  editingStatement ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white'
                }`}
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

            {formData.projectId && (
              <ProjectClassificationSummary
                project={projects.find((p) => String(p._id) === String(formData.projectId))}
              />
            )}

            {subprojects.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subproject (Optional)
                </label>
                <select
                  value={formData.subprojectId}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subprojectId: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500 bg-white"
                >
                  <option value="">Select Subproject</option>
                  {subprojects.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.code}: {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Statement Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Reconciliation Delay in Batch Processing"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500 bg-white"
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
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500 bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Problem Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                placeholder="Detail the operational impact, current workaround, and why a solution is needed..."
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full border border-slate-300 rounded-lg p-2 text-xs outline-none focus:border-brand-500"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={handleCancelStatementModal}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={isSubmitting} disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : editingStatement ? 'Save Changes' : 'Save Statement'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
