import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import {
  FolderKanban,
  CheckSquare,
  AlertTriangle,
  Clock,
  Users,
  Flag,
  ArrowRight,
  TrendingUp,
  PieChart as PieIcon,
  BarChart2
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend
} from 'recharts';

export const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await api.get('/dashboard/admin');
        setData(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMetrics();
    const onProjectUpdated = () => fetchMetrics();
    window.addEventListener('projecthub:project-updated', onProjectUpdated);
    return () => window.removeEventListener('projecthub:project-updated', onProjectUpdated);
  }, []);

  if (isLoading) {
    return <LoadingSpinner text="Computing enterprise analytics from MongoDB..." fullPage={true} />;
  }

  const { metrics, charts, recentProjects, upcomingMilestones } = data || {};

  const STATUS_COLORS = {
    Active: '#026fc7',
    Planning: '#0e8ce9',
    Completed: '#10b981',
    'On Hold': '#f59e0b',
    Cancelled: '#ef4444',
  };

  const TASK_COLORS = {
    Open: '#3b82f6',
    'In Progress': '#026fc7',
    'In Review': '#8b5cf6',
    Completed: '#10b981',
    'On Hold': '#nf59e0b',
    Closed: '#64748b',
  };

  return (
    <div className="space-y-6">
      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Projects</span>
            <FolderKanban className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.totalProjects || 0}</div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
            {metrics?.activeProjects || 0} active now
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Tasks</span>
            <CheckSquare className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.totalTasks || 0}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
            {metrics?.completedTasks || 0} completed
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Overdue Tasks</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-600">{metrics?.overdueTasks || 0}</div>
          <div className="text-[11px] text-rose-500 font-medium mt-0.5">Needs attention</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Active Staff</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.totalEmployees || 0}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">Across 7 departments</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Logged Hours</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.totalWorkingHours || 0} hrs</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">Approved & submitted</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Delayed Projects</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-amber-600">{metrics?.delayedProjects || 0}</div>
          <div className="text-[11px] text-slate-400 font-medium mt-0.5">Past target end date</div>
        </div>
      </div>

      {/* Analytics Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Project Status Distribution */}
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Project Status Distribution</h3>
              <p className="text-xs text-slate-500">Live breakdown of active portfolio initiatives</p>
            </div>
            <PieIcon className="w-4 h-4 text-slate-400" />
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts?.projectStatus || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {charts?.projectStatus?.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={STATUS_COLORS[entry.name] || '#94a3b8'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '11px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Task Status Distribution */}
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Task Completion & Statuses</h3>
              <p className="text-xs text-slate-500">Active distribution of company-wide task items</p>
            </div>
            <BarChart2 className="w-4 h-4 text-slate-400" />
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts?.taskStatus || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#fff',
                    borderColor: '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" fill="#026fc7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department Workload & Upcoming Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Department Workload */}
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Department Workload</h3>
              <p className="text-xs text-slate-500">Active open tasks allocated per division</p>
            </div>
            <Users className="w-4 h-4 text-slate-400" />
          </div>

          <div className="space-y-3">
            {charts?.departmentWorkload?.map((dept) => {
              const maxTasks = 50;
              const pct = Math.min(100, Math.round((dept.activeTasks / maxTasks) * 100));

              return (
                <div key={dept.code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {dept.name} ({dept.code})
                    </span>
                    <span className="text-slate-500 font-semibold">{dept.activeTasks} tasks</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-brand-600 h-2 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Milestone Deadlines */}
        <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Upcoming Milestones</h3>
              <p className="text-xs text-slate-500">Critical deliverables approaching due dates</p>
            </div>
            <Link to="/milestones" className="text-xs text-brand-600 font-medium hover:underline flex items-center gap-1">
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {upcomingMilestones?.map((m) => (
              <div key={m._id} className="py-2.5 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-slate-800">{m.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    {m.projectId?.name} ({m.projectId?.key})
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-medium text-slate-600 block">
                    {new Date(m.dueDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  <StatusBadge status={m.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Projects Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">Recent Projects Overview</h3>
          <Link to="/projects" className="text-xs text-brand-600 font-medium hover:underline flex items-center gap-1">
            All Projects <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-2.5">Project Name</th>
                <th className="px-4 py-2.5">Key</th>
                <th className="px-4 py-2.5">Manager</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Priority</th>
                <th className="px-4 py-2.5">End Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentProjects?.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    <Link to={`/projects/${p._id}`} className="hover:text-brand-600">
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 font-bold">{p.key}</td>
                  <td className="px-4 py-3 text-slate-600">{p.projectManagerId?.name || 'Unassigned'}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3">
                    <PriorityBadge priority={p.priority} />
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {new Date(p.endDate).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
