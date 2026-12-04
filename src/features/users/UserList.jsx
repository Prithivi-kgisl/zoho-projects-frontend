import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { Drawer } from '../../components/common/Drawer';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { notify } from '../../components/common/Toast';
import {
  Users,
  Search,
  Plus,
  Filter,
  MoreVertical,
  Mail,
  Phone,
  Briefcase,
  Building,
  CheckCircle,
  XCircle,
  Edit2
} from 'lucide-react';

export const UserList = () => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const isAdmin = ['super_admin', 'admin'].includes(currentUser?.role);

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [teams, setTeams] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });

  // Filters
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals / Drawers
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false);

  // Form State for Add/Edit
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    designation: '',
    departmentId: '',
    teamId: '',
    role: 'employee',
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (search) params.append('search', search);
      if (departmentFilter) params.append('departmentId', departmentFilter);
      if (roleFilter) params.append('role', roleFilter);
      if (statusFilter) params.append('status', statusFilter);

      const res = await api.get(`/users?${params.toString()}`);
      setUsers(res.data || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFilters = async () => {
    try {
      const [deptRes, teamRes] = await Promise.all([
        api.get('/departments'),
        api.get('/departments/teams/all'),
      ]);
      setDepartments(deptRes.data);
      setTeams(teamRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchFilters();
  }, []);

  useEffect(() => {
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [search, departmentFilter, roleFilter, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [pagination.page, pagination.limit, search, departmentFilter, roleFilter, statusFilter]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      await api.post('/users', formData);
      setIsAddModalOpen(false);
      setFormData({
        name: '',
        email: '',
        phone: '',
        designation: '',
        departmentId: '',
        teamId: '',
        role: 'employee',
      });
      fetchUsers();
    } catch (err) {
      setFormError(typeof err === 'string' ? err : err.message || 'Creation failed');
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      await api.put(`/users/${selectedUser._id}`, formData);
      setIsEditDrawerOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (err) {
      setFormError(typeof err === 'string' ? err : err.message || 'Update failed');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await api.patch(`/users/${user._id}/status`);
      notify.success(`User "${user.name}" status updated.`);
      fetchUsers();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to update status'));
    }
  };

  const openEditDrawer = (user) => {
    setSelectedUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      designation: user.designation,
      departmentId: user.departmentId?._id || '',
      teamId: user.teamId?._id || '',
      role: user.role,
    });
    setFormError('');
    setIsEditDrawerOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Users & Employees</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage organization team members, roles, designations, and department assignments.
          </p>
        </div>

        {isAdmin && (
          <Button icon={Plus} size="sm" onClick={() => setIsAddModalOpen(true)}>
            Add Employee
          </Button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, ID, or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPagination((p) => ({ ...p, page: 1 }));
              }}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
            />
          </div>

          {/* Department Filter */}
          <select
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>

          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
          >
            <option value="">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="project_manager">Project Manager</option>
            <option value="team_lead">Team Lead</option>
            <option value="employee">Employee</option>
            <option value="qa_tester">QA Tester</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination((p) => ({ ...p, page: 1 }));
            }}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing <span className="font-semibold text-slate-700">{users.length}</span> of{' '}
          <span className="font-semibold text-slate-700">{pagination.total}</span> employees
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {isLoading ? (
          <LoadingSpinner text="Loading employees directory..." fullPage={false} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees found"
            description="No employees matched your search or filters."
            actionLabel="Reset filters"
            onAction={() => {
              setSearch('');
              setDepartmentFilter('');
              setRoleFilter('');
              setStatusFilter('');
            }}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold flex items-center justify-center shrink-0">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="truncate">
                          <span className="font-semibold text-slate-800 block truncate">
                            {u.name}
                          </span>
                          <span className="text-[11px] text-slate-400 block truncate">
                            {u.employeeId} • {u.email}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <Badge variant="primary" size="xs">
                        {u.role.replace('_', ' ')}
                      </Badge>
                    </td>

                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-700">
                        {u.departmentId?.name || '—'}
                      </span>
                      {u.departmentId?.code && (
                        <span className="text-[10px] text-slate-400 block">
                          {u.departmentId.code}
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-slate-600 font-medium truncate max-w-[180px]">
                      {u.designation}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
                          u.accountStatus === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                            u.accountStatus === 'active' ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {u.accountStatus === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => openEditDrawer(u)}
                            title="Edit"
                            aria-label="Edit user"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-slate-600" />
                          </Button>
                          <Button
                            variant={u.accountStatus === 'active' ? 'ghost' : 'outline'}
                            size="xs"
                            onClick={() => handleToggleStatus(u)}
                            title={u.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                          >
                            {u.accountStatus === 'active' ? (
                              <XCircle className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600" />
                            ) : (
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          pages={pagination.pages}
          limitOptions={[10, 20, 50, 100]}
          onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
          onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
          isLoading={isLoading}
          className="p-3.5 bg-slate-50 border-t border-slate-200"
        />
      </div>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add New Employee"
        subtitle="Provision a corporate team member in ProjectHub"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Maya Krishnan"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Corporate Email *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="maya.k@projecthub.com"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Designation *
              </label>
              <input
                type="text"
                required
                value={formData.designation}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                placeholder="e.g. Senior Frontend Engineer"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department
              </label>
              <select
                value={formData.departmentId}
                onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="">Select Department</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Role
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              >
                <option value="employee">Employee</option>
                <option value="team_lead">Team Lead</option>
                <option value="project_manager">Project Manager</option>
                <option value="qa_tester">QA Tester</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Default password will be initialized to <code>password123</code>. The employee can change it upon first login.
          </p>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading}>
              Save Employee
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Employee Drawer */}
      <Drawer
        isOpen={isEditDrawerOpen}
        onClose={() => setIsEditDrawerOpen(false)}
        title="Edit Employee Information"
        subtitle={`Editing ${selectedUser?.name} (${selectedUser?.employeeId})`}
      >
        <form onSubmit={handleUpdateUser} className="space-y-4">
          {formError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Designation
            </label>
            <input
              type="text"
              required
              value={formData.designation}
              onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Department
            </label>
            <select
              value={formData.departmentId}
              onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              System Role
            </label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            >
              <option value="employee">Employee</option>
              <option value="team_lead">Team Lead</option>
              <option value="project_manager">Project Manager</option>
              <option value="qa_tester">QA Tester</option>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setIsEditDrawerOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading}>
              Save Changes
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
};
