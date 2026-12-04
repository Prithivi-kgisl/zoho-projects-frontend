import React, { useState } from 'react';
import { UserList } from './UserList';
import { DepartmentList } from './DepartmentList';
import { TeamList } from './TeamList';
import { Users, Building, Layers } from 'lucide-react';

export const UserManagementPage = () => {
  const [activeTab, setActiveTab] = useState('employees');

  return (
    <div className="space-y-4">
      {/* Tab Switcher */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-6">
          <button
            onClick={() => setActiveTab('employees')}
            className={`py-2 px-1 border-b-2 text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'employees'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Users className="w-4 h-4" />
            Employees Directory
          </button>
          <button
            onClick={() => setActiveTab('departments')}
            className={`py-2 px-1 border-b-2 text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'departments'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Building className="w-4 h-4" />
            Departments & Divisions
          </button>
          <button
            onClick={() => setActiveTab('teams')}
            className={`py-2 px-1 border-b-2 text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'teams'
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
            Teams & Squads
          </button>
        </nav>
      </div>

      {activeTab === 'employees' && <UserList />}
      {activeTab === 'departments' && <DepartmentList />}
      {activeTab === 'teams' && <TeamList />}
    </div>
  );
};
