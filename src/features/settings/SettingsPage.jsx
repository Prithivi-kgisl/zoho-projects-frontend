import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Button } from '../../components/common/Button';
import { Settings, Building, Clock, ShieldCheck, Globe, Save, Layers, ArrowRight } from 'lucide-react';

export const SettingsPage = () => {
  const user = useSelector((state) => state.auth.user);
  const [orgName, setOrgName] = useState('TechCorp Global Solutions');
  const [workHours, setWorkHours] = useState(8);
  const [timeZone, setTimeZone] = useState('Asia/Kolkata (UTC +05:30)');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Organization Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure company profile, work week policies, time zones, and security standards.
          </p>
        </div>
        <Button type="button" onClick={handleSave} size="sm" icon={Save}>
          Save Preferences
        </Button>
      </div>

      {savedSuccess && (
        <div className="p-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md shadow-xs">
          Settings updated successfully!
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Responsive Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          {/* Card 1: Company Details */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <Building className="w-4 h-4 text-brand-600" />
              Company Details
            </h3>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Organization Name
                </label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Primary Domain
                </label>
                <input
                  type="text"
                  disabled
                  value="techcorp.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 bg-slate-50 text-slate-500 rounded outline-none"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Work Week & Timesheet Policies */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              Work Week & Timesheet Policies
            </h3>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Daily Work Hours
                  </label>
                  <input
                    type="number"
                    min="4"
                    max="12"
                    value={workHours}
                    onChange={(e) => setWorkHours(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    System Time Zone
                  </label>
                  <input
                    type="text"
                    value={timeZone}
                    onChange={(e) => setTimeZone(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Standard Business Days
                </label>
                <div className="flex flex-wrap gap-2 text-xs">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day) => (
                    <span
                      key={day}
                      className="px-2.5 py-1 bg-slate-100 text-slate-700 border border-slate-200 rounded font-medium"
                    >
                      {day}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Security Standards */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Security & Permissions
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              Enterprise role-based access control (RBAC) is active. Super Admins and Admins manage users,
              Project Managers lead assigned projects, and Team Leads review submitted timesheets.
            </p>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Current Account Role:</span>
              <span className="font-semibold text-slate-800 capitalize bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {user?.role?.replace('_', ' ') || 'Member'}
              </span>
            </div>
          </div>

          {/* Card 4: Platform & Environment Information */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-semibold text-slate-800 border-b border-slate-100 pb-2.5 flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              Platform Environment
            </h3>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Application Version</span>
                <span className="font-mono font-medium text-slate-700">v1.0.0 (Enterprise)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Database Engine</span>
                <span className="font-medium text-slate-700">MongoDB 7.0 Enterprise</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">API Gateway</span>
                <span className="font-medium text-emerald-600">Operational (/api/v1)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex justify-end pt-2">
          <Button type="submit" size="sm" icon={Save}>
            Save Preferences
          </Button>
        </div>
      </form>
    </div>
  );
};
