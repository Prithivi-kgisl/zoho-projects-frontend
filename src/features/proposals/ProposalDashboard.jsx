import React, { useState } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  FolderKanban,
  Send,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { StatusBadge } from '../../components/common/Badge';
import {
  PROPOSAL_STATUS_ORDER,
  PROPOSAL_STATUS_CONFIG,
  getStatusConfig,
} from '../../utils/statusStyles';

export const ProposalDashboard = ({
  stats,
  isLoading,
  onRefresh,
  onViewProposal,
  groupBy = 'project',
  onGroupByChange,
}) => {
  const [activeTooltip, setActiveTooltip] = useState(null);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12">
        <RefreshCw className="w-8 h-8 text-brand-600 animate-spin mb-3" />
        <span className="text-xs text-slate-500">Loading overview statistics...</span>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
        <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-700">Unable to load dashboard statistics</p>
        <button
          onClick={onRefresh}
          className="mt-3 px-4 py-1.5 text-xs font-semibold text-brand-600 bg-brand-50 border border-brand-200 rounded-lg hover:bg-brand-100 transition-colors inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const { byStatus = {}, byProject = [], recentSubmitted = [], recentApproved = [] } = stats;

  const pendingCount =
    (byStatus['Pending Approval'] || 0) +
    (byStatus['Pending PM Approval'] || 0) +
    (byStatus['Pending Admin Approval'] || 0);

  // 6 KPI Cards: Total, Draft, Pending Approval, Approved, Revision Required, Rejected
  const kpis = [
    {
      label: 'Total Proposals',
      value: byStatus.Total || 0,
      icon: FileText,
      accentBorder: 'border-t-2 border-t-brand-600',
      iconColor: 'text-brand-600',
      iconBg: 'bg-brand-50',
    },
    {
      label: 'Draft',
      value: byStatus.Draft || 0,
      icon: FileText,
      accentBorder: 'border-t-2 border-t-slate-400',
      iconColor: 'text-slate-600',
      iconBg: 'bg-slate-100',
    },
    {
      label: 'Pending Approval',
      value: pendingCount,
      icon: Clock,
      accentBorder: 'border-t-2 border-t-amber-500',
      iconColor: 'text-amber-600',
      iconBg: 'bg-amber-50',
    },
    {
      label: 'Approved',
      value: byStatus.Approved || 0,
      icon: CheckCircle2,
      accentBorder: 'border-t-2 border-t-emerald-600',
      iconColor: 'text-emerald-600',
      iconBg: 'bg-emerald-50',
    },
    {
      label: 'Revision Required',
      value: byStatus['Revision Required'] || 0,
      icon: AlertCircle,
      accentBorder: 'border-t-2 border-t-purple-600',
      iconColor: 'text-purple-600',
      iconBg: 'bg-purple-50',
    },
    {
      label: 'Rejected',
      value: byStatus.Rejected || 0,
      icon: XCircle,
      accentBorder: 'border-t-2 border-t-rose-600',
      iconColor: 'text-rose-600',
      iconBg: 'bg-rose-50',
    },
  ];

  // Calculate top 8 projects + "Others" bucket
  const topProjectsSum = byProject.reduce((acc, p) => acc + (p.count || 0), 0);
  const othersCount = Math.max(0, (byStatus.Total || 0) - topProjectsSum);

  const displayProjects = [...byProject];
  if (othersCount > 0) {
    displayProjects.push({
      projectId: 'others',
      name: 'Other Projects',
      key: 'OTH',
      count: othersCount,
      byStatus: {
        Draft: 0,
        'Pending Approval': othersCount,
        Approved: 0,
        'Revision Required': 0,
        Rejected: 0,
      },
    });
  }

  return (
    <div className="space-y-6">
      {/* 6 Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className={`bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between transition-all ${kpi.accentBorder}`}
            >
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  {kpi.label}
                </p>
                <p className="text-xl font-bold text-slate-800 mt-1">
                  {kpi.value}
                </p>
              </div>
              <div className={`p-2 rounded-lg ${kpi.iconBg} ${kpi.iconColor}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid: Proposals by Project Portfolio & Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Proposals by Project / Portfolio (Stacked Bar Chart) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
                <FolderKanban className="w-4 h-4 text-brand-600" />
                <span>Proposals by {groupBy === 'practiceGroup' ? 'Practice Group' : groupBy === 'program' ? 'Program' : 'Project / Portfolio'}</span>
              </h3>
              {onGroupByChange ? (
                <select
                  value={groupBy}
                  onChange={(e) => onGroupByChange(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-200 rounded-md bg-slate-50 text-slate-700 outline-none focus:border-brand-500"
                  aria-label="Group portfolio proposals by"
                >
                  <option value="project">Group by Project</option>
                  <option value="practiceGroup">Group by Practice Group</option>
                  <option value="program">Group by Program</option>
                </select>
              ) : (
                <span className="text-xs text-slate-400">Top Projects & Distribution</span>
              )}
            </div>

            {/* Shared Legend */}
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5 mb-4 text-[11px] text-slate-600 pb-2.5 border-b border-slate-100">
              {PROPOSAL_STATUS_ORDER.map((st) => {
                const cfg = PROPOSAL_STATUS_CONFIG[st];
                return (
                  <div key={st} className="flex items-center gap-1.5 font-medium">
                    <span
                      className="w-2.5 h-2.5 rounded-xs inline-block shrink-0"
                      style={{ backgroundColor: cfg.color }}
                    />
                    <span>{cfg.label}</span>
                  </div>
                );
              })}
            </div>

            {displayProjects.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No project proposals recorded yet.</p>
            ) : (
              <div className="space-y-3.5">
                {displayProjects.map((p) => {
                  const totalCount = p.count || 0;
                  const projectStatusBreakdown = p.byStatus || {
                    Draft: 0,
                    'Pending Approval': totalCount,
                    Approved: 0,
                    'Revision Required': 0,
                    Rejected: 0,
                  };

                  return (
                    <div key={p.projectId} className="space-y-1">
                      <div className="flex justify-between items-center text-xs">
                        <span
                          className="font-medium text-slate-700 truncate max-w-[280px]"
                          title={`${p.key ? `[${p.key}] ` : ''}${p.name || 'General Project'}`}
                        >
                          {p.key ? `[${p.key}] ` : ''}{p.name || 'General Project'}
                        </span>
                        <span className="text-slate-500 font-semibold text-[11px] shrink-0 ml-2">
                          {totalCount} {totalCount === 1 ? 'proposal' : 'proposals'}
                        </span>
                      </div>

                      {/* Stacked Progress Bar */}
                      <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden flex shadow-inner">
                        {PROPOSAL_STATUS_ORDER.map((statusKey) => {
                          const segCount = projectStatusBreakdown[statusKey] || 0;
                          if (segCount === 0 || totalCount === 0) return null;
                          const widthPct = Math.max(3, (segCount / totalCount) * 100);
                          const cfg = PROPOSAL_STATUS_CONFIG[statusKey];

                          return (
                            <div
                              key={statusKey}
                              className="h-full transition-all duration-300 relative group cursor-pointer first:rounded-l-full last:rounded-r-full"
                              style={{
                                width: `${widthPct}%`,
                                backgroundColor: cfg.color,
                              }}
                              title={`${p.name || 'Project'} • ${cfg.label}: ${segCount} (${Math.round((segCount / totalCount) * 100)}%)`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Status-by-Count Distribution Card */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-sm">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Approval Status Distribution</span>
              </h3>
              <span className="text-xs text-slate-400">Total: {byStatus.Total || 0}</span>
            </div>

            <p className="text-xs text-slate-500 mb-4">
              Real-time proposal volume categorized by unified approval lifecycle stages.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {PROPOSAL_STATUS_ORDER.map((statusKey) => {
                const cfg = PROPOSAL_STATUS_CONFIG[statusKey];
                const count =
                  statusKey === 'Pending Approval'
                    ? pendingCount
                    : byStatus[statusKey] || 0;

                const pct =
                  byStatus.Total > 0
                    ? Math.round((count / byStatus.Total) * 100)
                    : 0;

                return (
                  <div
                    key={statusKey}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between shadow-2xs hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-slate-700 truncate">
                        {cfg.label}
                      </span>
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: cfg.color }}
                      />
                    </div>

                    <div className="mt-3 flex items-baseline justify-between">
                      <span className="text-2xl font-bold tracking-tight text-slate-800">
                        {count}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cards: Recently Submitted & Recently Approved (Pure Light Theme, No Eye Icon) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Submitted */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2 text-sm">
            <Send className="w-4 h-4 text-blue-600" />
            <span>Recently Submitted for Review</span>
          </h3>
          {recentSubmitted.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No proposals awaiting review.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentSubmitted.slice(0, 5).map((item) => (
                <div
                  key={item._id}
                  className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                  onClick={() => onViewProposal(item._id)}
                >
                  <div className="space-y-0.5 truncate pr-2">
                    <p
                      className="font-semibold text-slate-800 hover:text-brand-600 truncate"
                      title={item.title}
                    >
                      <span className="font-mono text-brand-600 mr-1.5">{item.proposalId}</span>
                      {item.title}
                    </p>
                    <p className="text-slate-400 text-[11px] truncate">
                      {item.projectId?.name || 'General Project'} • By {item.proposedById?.name || 'Author'}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={item.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recently Approved */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2 text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Recently Approved Proposals</span>
          </h3>
          {recentApproved.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No proposals approved yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentApproved.slice(0, 5).map((item) => (
                <div
                  key={item._id}
                  className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer"
                  onClick={() => onViewProposal(item._id)}
                >
                  <div className="space-y-0.5 truncate pr-2">
                    <p
                      className="font-semibold text-slate-800 hover:text-emerald-600 truncate"
                      title={item.title}
                    >
                      <span className="font-mono text-brand-600 mr-1.5">{item.proposalId}</span>
                      {item.title}
                    </p>
                    <p className="text-slate-400 text-[11px] truncate">
                      {item.projectId?.name || 'General Project'} • By {item.proposedById?.name || 'Author'}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status="Approved" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
