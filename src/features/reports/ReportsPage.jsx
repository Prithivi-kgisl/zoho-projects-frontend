import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Pagination } from '../../components/common/Pagination';
import {
  BarChart3,
  Download,
  Filter,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bug,
  Users,
  FolderKanban
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export const ReportsPage = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const canSeeBudget = ['super_admin', 'admin', 'project_manager'].includes(currentUser?.role);
  const [reportType, setReportType] = useState('project_progress');
  const [data, setData] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const reportOptions = [
    { id: 'project_progress', name: 'Project Progress Report', icon: FolderKanban },
    { id: 'task_completion', name: 'Task Completion Report', icon: CheckCircle2 },
    { id: 'overdue_tasks', name: 'Overdue Tasks Report', icon: AlertTriangle },
    { id: 'employee_workload', name: 'Employee Workload Report', icon: Users },
    { id: 'timesheet_report', name: 'Timesheet & Hours Report', icon: Clock },
    { id: 'bug_report', name: 'Bug & Defect Report', icon: Bug },
  ];

  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ reportType });
      if (selectedProjectId) params.append('projectId', selectedProjectId);

      const res = await api.get(`/reports?${params.toString()}`);
      setData(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await api.get('/projects?archived=false');
      setProjects(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [reportType, selectedProjectId]);

  useEffect(() => {
    fetchReports();
  }, [reportType, selectedProjectId]);

  const total = data?.length || 0;
  const displayedData = (data || []).slice((page - 1) * limit, page * limit);

  const exportToCSV = () => {
    if (!data || data.length === 0) return;

    // Convert object array to CSV
    const headers = Object.keys(data[0]).filter((k) => typeof data[0][k] !== 'object');
    const rows = data.map((row) =>
      headers.map((h) => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',')
    );

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ProjectHub_${reportType}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Executive & Operational Reports</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real database analytics on velocity, portfolio delivery, billable hours, and open defects.
          </p>
        </div>

        <Button
          size="sm"
          variant="secondary"
          icon={Download}
          onClick={exportToCSV}
          disabled={!data || data.length === 0}
        >
          Export CSV Data
        </Button>
      </div>

      {/* Report Selector Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {reportOptions.map((opt) => {
          const Icon = opt.icon;
          const isSelected = reportType === opt.id;

          return (
            <button
              key={opt.id}
              onClick={() => setReportType(opt.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors border ${
                isSelected
                  ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{opt.name}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <LoadingSpinner text="Aggregating metrics..." />
      ) : (
        <div className="space-y-4">
          {/* Chart Display for Progress / Workload */}
          {reportType === 'project_progress' && data.length > 0 && (
            <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-800 mb-4">Portfolio Progress Comparison (%)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis dataKey="key" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} domain={[0, 100]} />
                    <Tooltip
                      formatter={(val) => [`${val}%`, 'Progress']}
                      contentStyle={{ backgroundColor: '#fff', borderRadius: '6px', fontSize: '12px' }}
                    />
                    <Bar dataKey="progress" fill="#026fc7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Data Table */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                {reportOptions.find((o) => o.id === reportType)?.name} Data Records ({total})
              </h4>
            </div>

            <div className="overflow-x-auto">
              {reportType === 'project_progress' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Key</th>
                      <th className="px-4 py-2.5">Project Name</th>
                      <th className="px-4 py-2.5">Manager</th>
                      <th className="px-4 py-2.5">Progress</th>
                      <th className="px-4 py-2.5">Tasks</th>
                      <th className="px-4 py-2.5">Logged Hours</th>
                      {canSeeBudget && <th className="px-4 py-2.5">Budget</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-600">{r.key}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.name}</td>
                        <td className="px-4 py-3 text-slate-600">{r.manager}</td>
                        <td className="px-4 py-3 font-bold text-brand-600">{r.progress}%</td>
                        <td className="px-4 py-3 text-slate-600">
                          {r.completedTasks}/{r.totalTasks}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{r.loggedHours} hrs</td>
                        {canSeeBudget && (
                          <td className="px-4 py-3 text-slate-600">${Number(r.budget || 0).toLocaleString()}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reportType === 'employee_workload' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">ID</th>
                      <th className="px-4 py-2.5">Employee Name</th>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5">Designation</th>
                      <th className="px-4 py-2.5">Active Tasks</th>
                      <th className="px-4 py-2.5">Hours Logged</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-medium text-slate-500">{r.employeeId}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.name}</td>
                        <td className="px-4 py-3 text-slate-600">{r.department}</td>
                        <td className="px-4 py-3 text-slate-600">{r.designation}</td>
                        <td className="px-4 py-3 font-bold text-brand-600">{r.activeTasks}</td>
                        <td className="px-4 py-3 text-slate-600">{r.totalHoursLogged} hrs</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reportType === 'overdue_tasks' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Task ID</th>
                      <th className="px-4 py-2.5">Task Title</th>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Assignee</th>
                      <th className="px-4 py-2.5">Target Due Date</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-rose-600">{r.taskId}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.title}</td>
                        <td className="px-4 py-3 text-slate-600">{r.projectId?.name}</td>
                        <td className="px-4 py-3 text-slate-600">{r.assigneeId?.name || 'Unassigned'}</td>
                        <td className="px-4 py-3 text-rose-600 font-semibold">
                          {new Date(r.dueDate).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reportType === 'task_completion' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Task ID</th>
                      <th className="px-4 py-2.5">Task Title</th>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Assignee</th>
                      <th className="px-4 py-2.5">Priority</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Due Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-600">{r.taskId}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.title}</td>
                        <td className="px-4 py-3 text-slate-600">{r.projectId?.name}</td>
                        <td className="px-4 py-3 text-slate-600">{r.assigneeId?.name || 'Unassigned'}</td>
                        <td className="px-4 py-3">
                          <PriorityBadge priority={r.priority} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {new Date(r.dueDate).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reportType === 'timesheet_report' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Employee</th>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Task</th>
                      <th className="px-4 py-2.5">Hours</th>
                      <th className="px-4 py-2.5">Billable</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                          {new Date(r.date).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.userId?.name || 'Employee'}</td>
                        <td className="px-4 py-3 text-slate-600">{r.projectId?.name}</td>
                        <td className="px-4 py-3 text-slate-600 truncate max-w-xs">{r.taskId?.title || 'General'}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">{r.hours} hrs</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.isBillable ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                            {r.isBillable ? 'Billable' : 'Non-Billable'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {reportType === 'bug_report' && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Bug ID</th>
                      <th className="px-4 py-2.5">Title</th>
                      <th className="px-4 py-2.5">Project</th>
                      <th className="px-4 py-2.5">Reported By</th>
                      <th className="px-4 py-2.5">Assigned Developer</th>
                      <th className="px-4 py-2.5">Severity</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedData.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-rose-600">{r.issueId}</td>
                        <td className="px-4 py-3 font-semibold text-slate-800">{r.title}</td>
                        <td className="px-4 py-3 text-slate-600">{r.projectId?.name}</td>
                        <td className="px-4 py-3 text-slate-600">{r.reportedById?.name || 'QA'}</td>
                        <td className="px-4 py-3 text-slate-600">{r.assignedDeveloperId?.name || 'Unassigned'}</td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-rose-600">{r.severity}</span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Footer */}
            <Pagination
              page={page}
              limit={limit}
              total={total}
              limitOptions={[10, 20, 50, 100]}
              onPageChange={setPage}
              onLimitChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
              className="p-3.5 bg-slate-50 border-t border-slate-200"
            />
          </div>
        </div>
      )}
    </div>
  );
};
