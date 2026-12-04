import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { ProposalDashboard } from './ProposalDashboard';
import { ProposalList } from './ProposalList';
import { ProblemStatementsTab } from './ProblemStatementsTab';
import {
  FileText,
  LayoutDashboard,
  Layers,
  AlertCircle,
  Clock,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { isApproverRole } from '../../utils/proposalPermissions';

export const ProposalsPage = () => {
  const navigate = useNavigate();
  const currentUser = useSelector((state) => state.auth.user);
  const isApprover = isApproverRole(currentUser?.role);

  // Active section/tab: 'overview', 'all', 'statements', 'my', 'pending'
  const [activeSection, setActiveSection] = useState('overview');

  // Proposals Data & Stats
  const [proposals, setProposals] = useState([]);
  const [stats, setStats] = useState(null);
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Filters State
  const [filters, setFilters] = useState({
    search: '',
    projectId: '',
    practiceGroupCode: '',
    functionCode: '',
    programCode: '',
    subprojectId: '',
    status: '',
    priority: '',
    limit: 10,
    page: 1,
  });
  const [statsGroupBy, setStatsGroupBy] = useState('project');

  const fetchMeta = async () => {
    try {
      const res = await api.get('/projects?archived=false&limit=100');
      setProjects(res.data?.data || res.data || []);
    } catch (err) {
      console.warn('[ProposalsPage] Projects meta failed to load:', err.message);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const params = new URLSearchParams({ groupBy: statsGroupBy });
      if (filters.projectId) params.append('projectId', filters.projectId);
      if (filters.practiceGroupCode) params.append('practiceGroupCode', filters.practiceGroupCode);
      if (filters.functionCode) params.append('functionCode', filters.functionCode);
      if (filters.programCode) params.append('programCode', filters.programCode);
      if (filters.subprojectId) params.append('subprojectId', filters.subprojectId);
      const res = await api.get(`/proposals/stats?${params.toString()}`);
      setStats(res.data?.data || res.data);
    } catch (err) {
      console.warn('[ProposalsPage] Proposal stats failed to load:', err.message);
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchProposals = async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const params = new URLSearchParams({
        page: String(filters.page || 1),
        limit: String(filters.limit || 10),
      });

      if (filters.search) params.append('search', filters.search);
      if (filters.projectId) params.append('projectId', filters.projectId);
      if (filters.practiceGroupCode) params.append('practiceGroupCode', filters.practiceGroupCode);
      if (filters.functionCode) params.append('functionCode', filters.functionCode);
      if (filters.programCode) params.append('programCode', filters.programCode);
      if (filters.subprojectId) params.append('subprojectId', filters.subprojectId);
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);

      // Section-specific overrides
      if (activeSection === 'my') {
        params.append('proposedById', currentUser._id);
      } else if (activeSection === 'pending') {
        params.append('status', 'Pending Approval');
      }

      const res = await api.get(`/proposals?${params.toString()}`);
      setProposals(res.data?.data || res.data || []);
      if (res.data?.pagination || res.pagination) {
        setPagination(res.data?.pagination || res.pagination);
      }
    } catch (err) {
      console.error('[ProposalsPage] Failed to fetch proposals:', err);
      setHasError(true);
      setErrorMessage(err.response?.data?.message || 'Failed to load proposals');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMeta();
    const onProjectUpdated = () => {
      fetchMeta();
      fetchStats();
      fetchProposals();
    };
    window.addEventListener('projecthub:project-updated', onProjectUpdated);
    return () => window.removeEventListener('projecthub:project-updated', onProjectUpdated);
  }, []);

  useEffect(() => {
    fetchStats();
  }, [statsGroupBy, filters.projectId, filters.practiceGroupCode, filters.functionCode, filters.programCode, filters.subprojectId]);

  useEffect(() => {
    fetchProposals();
  }, [filters, activeSection]);

  const handleFilterChange = (key, value) => {
    if (key === 'RESET') {
      setFilters({
        search: '',
        projectId: '',
        practiceGroupCode: '',
        functionCode: '',
        programCode: '',
        subprojectId: '',
        status: '',
        priority: '',
        limit: 10,
        page: 1,
      });
      return;
    }
    if (key === 'CLASSIFICATION' && value && typeof value === 'object') {
      setFilters((prev) => ({
        ...prev,
        ...value,
        page: 1,
      }));
      return;
    }
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === 'projectId' ? { subprojectId: '' } : {}),
      page: key === 'page' ? value : 1,
    }));
  };

  const handleRefreshAll = () => {
    fetchStats();
    fetchProposals();
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.projectId) params.append('projectId', filters.projectId);
      if (filters.practiceGroupCode) params.append('practiceGroupCode', filters.practiceGroupCode);
      if (filters.functionCode) params.append('functionCode', filters.functionCode);
      if (filters.programCode) params.append('programCode', filters.programCode);
      if (filters.subprojectId) params.append('subprojectId', filters.subprojectId);
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);
      if (activeSection === 'my') params.append('proposedById', currentUser._id);
      else if (activeSection === 'pending') params.append('status', 'Pending Approval');

      const res = await api.get(`/proposals/export-excel?${params.toString()}`, {
        responseType: 'blob',
      });

      const blob = res instanceof Blob ? res : (res?.data instanceof Blob ? res.data : new Blob([res?.data || res], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }));
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Solution_Proposals_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
      notify.success('Excel export downloaded.');
    } catch (err) {
      console.error('[ProposalsPage] Failed to export proposals to Excel:', err);
      notify.error(err.response?.data?.message || err.message || 'Failed to generate Excel export. Please check connection and try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleViewProposal = (id) => {
    navigate(`/proposals/${id}`);
  };

  const handleEditProposal = (proposal) => {
    navigate(`/proposals/${proposal._id}/edit`);
  };

  const handleDeleteProposal = async (id) => {
    const confirmed = await confirmDialog({
      title: 'Delete Draft Proposal',
      message: 'Are you sure you want to delete this draft proposal?',
      confirmText: 'Delete Proposal',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/proposals/${id}`);
      notify.success('Draft proposal deleted.');
      handleRefreshAll();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete proposal');
    }
  };

  const handleOpenCreate = () => {
    navigate('/proposals/new');
  };

  const handleCreateFromStatement = (stmt) => {
    navigate(`/proposals/new?statementId=${stmt._id}`);
  };

  const pendingCount = stats?.pendingReviewCount || 0;

  return (
    <div className="space-y-6">
      {/* Top Banner & Module Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
        {/* Row 1: Title and Description */}
        <div>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="w-5 h-5 text-brand-600" />
            Problem Statements & Solutions 
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Enterprise proposal development with unified PM & Admin approval lifecycle and full audit tracking.
          </p>
        </div>

        {/* Row 2: Full-width dedicated Tab Row with Pending Approvals at top right */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {/* Main Left Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold overflow-x-auto">
            {[
              { id: 'overview', label: 'Overview', icon: LayoutDashboard },
              { id: 'all', label: 'All Proposals', icon: FileText },
              { id: 'statements', label: 'Problem Statements', icon: Layers },
              { id: 'my', label: 'My Proposals', icon: UserCheck },
            ].map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  data-testid={`proposals-tab-${sec.id}`}
                  onClick={() => {
                    setActiveSection(sec.id);
                    setFilters((prev) => ({ ...prev, page: 1 }));
                  }}
                  className={`py-1.5 px-3 rounded-lg flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-brand-600 shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Pending Approvals (Admin and PM only) */}
          {isApprover && (
            <div className="flex items-center">
              <button
                data-testid="proposals-tab-pending"
                onClick={() => {
                  setActiveSection('pending');
                  setFilters((prev) => ({ ...prev, page: 1 }));
                }}
                className={`py-1.5 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border whitespace-nowrap ${
                  activeSection === 'pending'
                    ? 'bg-amber-500 text-white border-amber-600 shadow-xs font-bold'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Pending Approvals</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                    activeSection === 'pending'
                      ? 'bg-white text-amber-800'
                      : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {pendingCount}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner with Retry */}
      {hasError && (
        <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl flex items-center justify-between text-xs text-rose-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage || 'Failed to retrieve proposal records. Please try again.'}</span>
          </div>
          <button
            onClick={handleRefreshAll}
            className="px-3 py-1 font-semibold bg-white border border-rose-300 rounded-lg hover:bg-rose-100 transition-colors inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* SECTION 1: OVERVIEW (DASHBOARD + ONE UNIFIED PROPOSAL TABLE) */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <ProposalDashboard
            stats={stats}
            isLoading={statsLoading}
            onRefresh={handleRefreshAll}
            onViewProposal={handleViewProposal}
            groupBy={statsGroupBy}
            onGroupByChange={setStatsGroupBy}
          />

          <div className="pt-2">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-brand-600" />
                Active Solution Proposals Portfolio
              </h3>
            </div>

            <ProposalList
              proposals={proposals}
              pagination={pagination}
              projects={projects}
              currentUser={currentUser}
              filters={filters}
              onFilterChange={handleFilterChange}
              onPageChange={(p) => handleFilterChange('page', p)}
              onLimitChange={(l) => handleFilterChange('limit', l)}
              onViewProposal={handleViewProposal}
              onEditProposal={handleEditProposal}
              onDeleteProposal={handleDeleteProposal}
              onOpenCreate={handleOpenCreate}
              onExportExcel={handleExportExcel}
              onRefresh={handleRefreshAll}
            />
          </div>
        </div>
      )}

      {/* SECTION 2: ALL PROPOSALS / MY PROPOSALS / PENDING APPROVALS */}
      {['all', 'my', 'pending'].includes(activeSection) && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-sm">
              {activeSection === 'all'
                ? 'All Solution Proposals'
                : activeSection === 'my'
                ? 'My Authored Proposals'
                : 'Proposals Awaiting Your Approval'}
            </h3>
          </div>

          <ProposalList
            proposals={proposals}
            pagination={pagination}
            projects={projects}
            currentUser={currentUser}
            filters={filters}
            onFilterChange={handleFilterChange}
            onPageChange={(p) => handleFilterChange('page', p)}
            onLimitChange={(l) => handleFilterChange('limit', l)}
            onViewProposal={handleViewProposal}
            onEditProposal={handleEditProposal}
            onDeleteProposal={handleDeleteProposal}
            onOpenCreate={handleOpenCreate}
            onExportExcel={handleExportExcel}
            onRefresh={handleRefreshAll}
          />
        </div>
      )}

      {/* SECTION 3: PROBLEM STATEMENTS */}
      {activeSection === 'statements' && (
        <ProblemStatementsTab
          projects={projects}
          currentUser={currentUser}
          onCreateProposalFromStatement={handleCreateFromStatement}
        />
      )}
    </div>
  );
};
