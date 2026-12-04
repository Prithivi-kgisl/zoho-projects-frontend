import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { notify, toast } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { ProjectFormModal } from './ProjectFormModal';
import {
  canManageProject as canManageProjectHelper,
  canDeleteProject as canDeleteProjectHelper,
  canSeeProjectBudget,
} from '../../utils/projectPermissions';
import {
  FolderKanban,
  CheckSquare,
  Columns3,
  Flag,
  Calendar,
  Clock,
  Bug,
  FileText,
  Users,
  MessageSquare,
  Link as LinkIcon,
  Plus,
  ArrowLeft,
  Edit2,
  Trash2,
  UserPlus,
} from 'lucide-react';

// Sub-components / views
import { TaskList } from '../tasks/TaskList';
import { KanbanBoard } from '../kanban/KanbanBoard';
import { MilestoneList } from '../milestones/MilestoneList';
import { TimesheetPage } from '../timesheets/TimesheetPage';
import { IssueList } from '../issues/IssueList';
import { DocumentLibrary } from '../documents/DocumentLibrary';
import { CalendarView } from '../calendar/CalendarView';
import { ProjectCommentsTab } from './ProjectCommentsTab';
import { ProjectDependenciesTab } from './ProjectDependenciesTab';

export const ProjectWorkspace = () => {
  const { id } = useParams();
  const { user: currentUser } = useSelector((state) => state.auth);
  const [project, setProject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Team role edit / add member modal state
  const [allUsers, setAllUsers] = useState([]);
  const [memberModal, setMemberModal] = useState({
    isOpen: false,
    mode: 'add', // 'add' | 'edit'
    userId: '',
    userName: '',
    roleInProject: 'Member',
    saving: false,
  });

  const fetchProject = async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    try {
      const res = await api.get(`/projects/${id}`);
      setProject(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      if (showLoading) setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProject();
  }, [id]);

  const navigate = useNavigate();
  const canManageProject = Boolean(project && canManageProjectHelper(currentUser, project));
  const canDeleteProj = Boolean(project && canDeleteProjectHelper(currentUser, project));
  const canSeeBudget = canSeeProjectBudget(currentUser);

  const handleDeleteCurrentProject = async () => {
    if (!project) return;
    const confirmed = await confirmDialog({
      title: 'Delete Project',
      message: `Are you sure you want to permanently delete project "${project.name}" and all its tasks?`,
      confirmText: 'Delete Project',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/projects/${project._id}`);
      notify.success(`Project "${project.name}" deleted.`);
      window.dispatchEvent(new CustomEvent('projecthub:project-updated'));
      navigate('/projects');
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Delete failed');
    }
  };

  const openAddMemberModal = async () => {
    if (allUsers.length === 0) {
      try {
        const res = await api.get('/users?limit=100');
        setAllUsers(res.data || []);
      } catch (e) {
        console.error(e);
      }
    }
    setMemberModal({
      isOpen: true,
      mode: 'add',
      userId: '',
      userName: '',
      roleInProject: 'Member',
      saving: false,
    });
  };

  const openEditMemberModal = (member, currentRole) => {
    setMemberModal({
      isOpen: true,
      mode: 'edit',
      userId: member._id,
      userName: member.name,
      roleInProject: currentRole || 'Member',
      saving: false,
    });
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!memberModal.userId) return;
    setMemberModal((p) => ({ ...p, saving: true }));
    try {
      if (memberModal.mode === 'edit') {
        await api.patch(`/projects/${project._id}/members/${memberModal.userId}`, {
          roleInProject: memberModal.roleInProject,
        });
        toast.success('Member project role updated.');
      } else {
        await api.post(`/projects/${project._id}/members`, {
          userId: memberModal.userId,
          roleInProject: memberModal.roleInProject,
        });
        toast.success('Team member added to project.');
      }
      setMemberModal({ isOpen: false, mode: 'add', userId: '', userName: '', roleInProject: 'Member', saving: false });
      await fetchProject(false);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Failed to update team member');
      setMemberModal((p) => ({ ...p, saving: false }));
    }
  };

  const handleRemoveMember = async (member) => {
    const confirmed = await confirmDialog({
      title: 'Remove Project Member',
      message: `Remove ${member.name} from this project? Any tasks assigned to them will remain assigned.`,
      confirmText: 'Remove Member',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      const res = await api.delete(`/projects/${project._id}/members/${member._id}`);
      notify.success(`${member.name} removed from project.`);
      if (res.warnings?.length) {
        notify.warning(res.warnings.join(' '));
      }
      await fetchProject(false);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to remove member');
    }
  };

  if (isLoading) {
    return <LoadingSpinner text="Opening Project Workspace..." fullPage={true} />;
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <h2 className="text-sm font-semibold text-slate-800">Project Not Found</h2>
        <Link to="/projects" className="text-xs text-brand-600 underline mt-2 block">
          Return to Projects Portfolio
        </Link>
      </div>
    );
  }

  const { stats } = project;

  // Final Tab Order per specification: Overview, Tasks, Board, Milestones, Calendar, Timesheets, Issues, Documents, Team, Comments, Dependencies
  const tabs = [
    { id: 'overview', label: 'Overview', icon: FolderKanban },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, badge: stats?.totalTasks },
    { id: 'board', label: 'Board', icon: Columns3 },
    { id: 'milestones', label: 'Milestones', icon: Flag, badge: stats?.milestonesCount },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'timesheets', label: 'Timesheets', icon: Clock },
    { id: 'issues', label: 'Issues & Bugs', icon: Bug, badge: stats?.openBugs },
    { id: 'documents', label: 'Documents', icon: FileText, badge: stats?.documentsCount },
    { id: 'team', label: 'Team', icon: Users, badge: project.members?.length },
    { id: 'comments', label: 'Comments', icon: MessageSquare },
    { id: 'dependencies', label: 'Dependencies', icon: LinkIcon },
  ];

  return (
    <div className="space-y-4">
      {/* Workspace Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Link
                to="/projects"
                className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 transition-colors"
                title="Back to portfolio"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                {project.key}
              </span>
              <PriorityBadge priority={project.priority} />
              <StatusBadge status={project.status} />
            </div>

            <h1 className="text-xl font-bold text-slate-800 tracking-tight">{project.name}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {project.practiceGroup?.code
                ? `${project.practiceGroup.code} – ${project.practiceGroup.name} › ${project.function?.code} – ${project.function?.name} › ${project.program?.code} – ${project.program?.name}`
                : 'Legacy Unclassified Project'}
            </p>
            {project.description && (
              <p className="text-xs text-slate-500 mt-0.5">{project.description}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Client</span>
              <span className="font-medium text-slate-800">
                {project.clientName || '—'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Project Manager</span>
              <span className="font-medium text-slate-800">
                {project.projectManagerId?.name || 'Unassigned'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Target Delivery</span>
              <span className="font-medium text-slate-800">
                {new Date(project.endDate).toLocaleDateString()}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Progress</span>
              <span className="font-semibold text-brand-600">{stats?.progress || 0}%</span>
            </div>
            {canManageProject && (
              <Button
                size="xs"
                variant="secondary"
                icon={Edit2}
                onClick={() => setIsEditModalOpen(true)}
              >
                Edit Project
              </Button>
            )}
            {canDeleteProj && (
              <Button
                size="xs"
                variant="danger"
                icon={Trash2}
                onClick={handleDeleteCurrentProject}
              >
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* 11 Navigation Tabs */}
        <div className="border-t border-slate-100 mt-4 pt-3">
          <nav
            className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto py-1 scrollbar-none"
            aria-label="Workspace Tabs"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  data-testid={`workspace-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap transition-all shrink-0 ${isActive
                    ? 'bg-brand-50 text-brand-700 border border-brand-200 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent'
                    }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`ml-0.5 text-[10px] px-1.5 py-0.2 rounded-full font-bold ${isActive ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab Content Panes */}
      <div className="transition-all">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Quick Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                <span className="text-[11px] text-slate-400 uppercase font-medium">Total Tasks</span>
                <div className="text-xl font-bold text-slate-800">{stats?.totalTasks}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats?.completedTasks} completed
                </div>
              </div>
              <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                <span className="text-[11px] text-slate-400 uppercase font-medium">Logged Hours</span>
                <div className="text-xl font-bold text-slate-800">{stats?.actualLoggedHours} hrs</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  of {project.plannedHours || 0} planned hrs
                </div>
              </div>
              <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                <span className="text-[11px] text-slate-400 uppercase font-medium">Open Bugs</span>
                <div className="text-xl font-bold text-rose-600">{stats?.openBugs}</div>
                <div className="text-[11px] text-rose-500 mt-0.5">Active issues</div>
              </div>
              {canSeeBudget && (
                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 uppercase font-medium">Project Budget</span>
                  <div className="text-xl font-bold text-slate-800">
                    ${Number(project.budget || 0).toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Client: {project.clientName || '—'}</div>
                </div>
              )}
            </div>

            {/* Quick Actions & Recent Scope */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">Project Execution Roadmap</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Project initialized on{' '}
                  <span className="font-semibold text-slate-800">
                    {new Date(project.startDate).toLocaleDateString()}
                  </span>
                  . Milestone checkpoints are tracked across development phases.
                </p>

                <div className="pt-2 flex flex-wrap gap-2">
                  <Button size="xs" onClick={() => setActiveTab('tasks')}>
                    View All Tasks
                  </Button>
                  <Button size="xs" variant="secondary" onClick={() => setActiveTab('board')}>
                    Open Kanban Board
                  </Button>
                  <Button size="xs" variant="secondary" onClick={() => setActiveTab('dependencies')}>
                    Manage Dependencies
                  </Button>
                </div>
              </div>

              {/* Assigned Project Team */}
              <div className="bg-white p-5 rounded-lg border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">Project Team Members</h3>
                <div className="space-y-2">
                  {project.members?.map((m) => (
                    <div
                      key={m._id}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px]">
                          {m.name?.charAt(0)}
                        </div>
                        <span className="font-medium text-slate-800">{m.name}</span>
                      </div>
                      <span className="text-slate-500">{m.designation}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub Projects & Client / Governance Details */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Sub Projects ({project.subprojects?.length || 0})
                  </h3>
                  {canManageProject && (
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(true)}
                      className="text-xs font-medium text-brand-600 hover:underline"
                    >
                      Manage
                    </button>
                  )}
                </div>
                {!project.subprojects || project.subprojects.length === 0 ? (
                  <p className="text-xs text-slate-400">No sub projects defined for this project.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {project.subprojects.map((sp) => (
                      <div key={sp._id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded mr-2">
                            {sp.code || '—'}
                          </span>
                          <span className="font-medium text-slate-800">{sp.name}</span>
                        </div>
                        <StatusBadge status={sp.status || 'Active'} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-2.5 text-xs">
                <h3 className="text-sm font-semibold text-slate-800">Classification</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Practice Group</span>
                    <span className="font-medium text-slate-800">
                      {project.practiceGroup?.code ? `${project.practiceGroup.code} – ${project.practiceGroup.name}` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Function</span>
                    <span className="font-medium text-slate-800">
                      {project.function?.code ? `${project.function.code} – ${project.function.name}` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 block">Program</span>
                    <span className="font-medium text-slate-800">
                      {project.program?.code ? `${project.program.code} – ${project.program.name}` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'tasks' && <TaskList initialProjectId={project._id} />}
        {activeTab === 'board' && <KanbanBoard initialProjectId={project._id} />}
        {activeTab === 'milestones' && <MilestoneList initialProjectId={project._id} />}
        {activeTab === 'calendar' && <CalendarView initialProjectId={project._id} />}
        {activeTab === 'timesheets' && <TimesheetPage initialProjectId={project._id} />}
        {activeTab === 'issues' && <IssueList initialProjectId={project._id} />}
        {activeTab === 'documents' && <DocumentLibrary initialProjectId={project._id} />}
        {activeTab === 'team' && (
          <div className="bg-white p-6 rounded-lg border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-800">Project Staffing & Membership</h3>
                <p className="text-xs text-slate-500 mt-0.5">Manage assigned project team roles and membership</p>
              </div>
              {canManageProject && (
                <Button size="xs" icon={UserPlus} onClick={openAddMemberModal}>
                  Add Member
                </Button>
              )}
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="px-4 py-2.5">Member</th>
                    <th className="px-4 py-2.5">Designation</th>
                    <th className="px-4 py-2.5">Project Role</th>
                    {canManageProject && <th className="px-4 py-2.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {project.members?.map((m) => {
                    const pmRecord = (project.projectMembers || []).find(
                      (pm) => String(pm.userId?._id || pm.userId) === String(m._id)
                    );
                    const isPM = String(project.projectManagerId?._id || project.projectManagerId) === String(m._id);
                    const roleInProject = pmRecord?.roleInProject || (isPM ? 'Manager' : 'Member');

                    return (
                      <tr key={m._id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center font-bold text-[11px] shrink-0">
                              {m.name?.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 block truncate">{m.name}</span>
                              <span className="text-[11px] text-slate-400 block truncate">{m.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{m.designation || '—'}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {roleInProject}
                          </span>
                        </td>
                        {canManageProject && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditMemberModal(m, roleInProject)}
                                title="Edit role"
                                aria-label="Edit role"
                                className="p-1.5 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              {!isPM && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(m)}
                                  title="Remove member"
                                  aria-label="Remove member"
                                  className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {activeTab === 'comments' && <ProjectCommentsTab projectId={project._id} />}
        {activeTab === 'dependencies' && <ProjectDependenciesTab projectId={project._id} />}
      </div>

      {/* Edit Project Modal */}
      <ProjectFormModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        project={project}
        onSuccess={() => fetchProject(false)}
      />

      {/* Add / Edit Team Member Role Modal */}
      <Modal
        isOpen={memberModal.isOpen}
        onClose={() => setMemberModal((p) => ({ ...p, isOpen: false }))}
        title={memberModal.mode === 'edit' ? `Edit Role: ${memberModal.userName}` : 'Add Team Member'}
        subtitle="Assign member access role within this project"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMember} className="space-y-4">
          {memberModal.mode === 'add' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Select User *</label>
              <select
                required
                value={memberModal.userId}
                onChange={(e) => setMemberModal((p) => ({ ...p, userId: e.target.value }))}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="">Choose a user...</option>
                {allUsers
                  .filter((u) => !(project.members || []).some((m) => String(m._id) === String(u._id)))
                  .map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.designation || u.role})
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role in Project *</label>
            <select
              value={memberModal.roleInProject}
              onChange={(e) => setMemberModal((p) => ({ ...p, roleInProject: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
            >
              <option value="Manager">Manager</option>
              <option value="Lead">Lead</option>
              <option value="Member">Member</option>
              <option value="Viewer">Viewer</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setMemberModal((p) => ({ ...p, isOpen: false }))}
              disabled={memberModal.saving}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={memberModal.saving} disabled={memberModal.saving}>
              {memberModal.saving ? 'Saving…' : 'Save Role'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
