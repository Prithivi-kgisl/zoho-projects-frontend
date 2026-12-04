import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { AdminDashboard } from './AdminDashboard';
import { EmployeeDashboard } from './EmployeeDashboard';
import { LayoutDashboard, UserCheck } from 'lucide-react';

export const Dashboard = () => {
  const user = useSelector((state) => state.auth.user);
  const isManagerOrAdmin = ['super_admin', 'admin', 'project_manager'].includes(user?.role);

  const [activeView, setActiveView] = useState(isManagerOrAdmin ? 'admin' : 'employee');

  return (
    <div className="space-y-4">
      {/* View Switcher Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            {activeView === 'admin' ? 'Enterprise Operations Dashboard' : 'Personal Workspace Dashboard'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time analytics and workload tracking computed from MongoDB.
          </p>
        </div>

        {/* Toggle between Admin & Personal View if permitted */}
        {isManagerOrAdmin && (
          <div className="inline-flex rounded-md p-1 bg-slate-200/70 border border-slate-200">
            <button
              onClick={() => setActiveView('admin')}
              className={`px-3 py-1 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors ${
                activeView === 'admin'
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-brand-600" />
              Company Analytics
            </button>
            <button
              onClick={() => setActiveView('employee')}
              className={`px-3 py-1 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors ${
                activeView === 'employee'
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-brand-600" />
              My Workspace
            </button>
          </div>
        )}
      </div>

      {activeView === 'admin' ? <AdminDashboard /> : <EmployeeDashboard />}
    </div>
  );
};
