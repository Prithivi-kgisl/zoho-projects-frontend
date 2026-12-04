import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import {
  CheckSquare,
  Clock,
  AlertTriangle,
  FolderKanban,
  Bell,
  Calendar,
  ArrowRight,
  CheckCircle2
} from 'lucide-react';

export const EmployeeDashboard = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchEmployeeMetrics = async () => {
      try {
        const res = await api.get('/dashboard/employee');
        setData(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchEmployeeMetrics();
  }, []);

  if (isLoading) {
    return <LoadingSpinner text="Loading personal dashboard metrics..." fullPage={true} />;
  }

  const { metrics, myProjects, upcomingDeadlines, recentNotifications } = data || {};

  return (
    <div className="space-y-6">
      {/* Employee Quick Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">My Assigned Tasks</span>
            <CheckSquare className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.myAssignedTasks || 0}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">Active backlog</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Due Today</span>
            <Calendar className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-indigo-600">{metrics?.todayTasks || 0}</div>
          <div className="text-[11px] text-indigo-500 font-medium mt-0.5">Scheduled for today</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Overdue Tasks</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-600">{metrics?.overdueTasks || 0}</div>
          <div className="text-[11px] text-rose-500 font-medium mt-0.5">Past deadline</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Completed Tasks</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-600">{metrics?.completedTasks || 0}</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">Delivered successfully</div>
        </div>

        <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-sm col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">My Logged Hours</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{metrics?.myLoggedHours || 0} hrs</div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">Recorded timesheet</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Upcoming Deadlines & My Projects */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Deadlines */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">My Upcoming Deadlines</h3>
                <p className="text-xs text-slate-500">Tasks requiring immediate focus and delivery</p>
              </div>
              <Link to="/tasks" className="text-xs text-brand-600 font-medium hover:underline flex items-center gap-1">
                View all tasks <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {upcomingDeadlines?.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                No upcoming task deadlines scheduled.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingDeadlines?.map((t) => (
                  <div key={t._id} className="py-3 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-800 hover:text-brand-600">
                        {t.title}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {t.projectId?.key ? `${t.projectId.key} · ` : ''}{t.projectId?.name} • Due{' '}
                        {new Date(t.dueDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={t.priority} />
                      <StatusBadge status={t.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* My Projects */}
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">My Active Projects</h3>
                <p className="text-xs text-slate-500">Projects where you are an active member</p>
              </div>
              <Link to="/projects" className="text-xs text-brand-600 font-medium hover:underline flex items-center gap-1">
                Browse projects <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {myProjects?.map((proj) => (
                <Link
                  key={proj._id}
                  to={`/projects/${proj._id}`}
                  className="p-3 border border-slate-200 rounded-lg hover:border-brand-400 hover:bg-slate-50/50 transition-all block"
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                      {proj.key}
                    </span>
                    <StatusBadge status={proj.status} />
                  </div>
                  <h4 className="font-semibold text-slate-800 text-xs truncate">{proj.name}</h4>
                  <p className="text-[11px] text-slate-400 mt-1 truncate">
                    Manager: {proj.projectManagerId?.name || 'Assigned'}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Notifications Feed */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Recent Notifications</h3>
                <p className="text-xs text-slate-500">Activity and system alerts</p>
              </div>
              <Link to="/notifications" className="text-xs text-brand-600 font-medium hover:underline flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100">
              {recentNotifications?.map((n) => (
                <div key={n._id} className="py-2.5">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-semibold text-slate-800 truncate">{n.title}</h5>
                    <span className="text-[10px] text-slate-400">
                      {new Date(n.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
