import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Flag,
  Calendar,
  Columns3,
  Clock,
  Bug,
  FileText,
  BarChart3,
  Users,
  Bell,
  Settings,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Sparkles
} from 'lucide-react';
import { toggleSidebar } from '../../features/ui/uiSlice';

export const Sidebar = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const isCollapsed = useSelector((state) => state.ui.isSidebarCollapsed);
  const user = useSelector((state) => state.auth.user);

  const navSections = [
    {
      title: 'WORKSPACE',
      items: [
        { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { name: 'Projects', path: '/projects', icon: FolderKanban },
        { name: 'Solutions', path: '/proposals', icon: Sparkles },
        { name: 'My Tasks', path: '/tasks', icon: CheckSquare },
        { name: 'Milestones', path: '/milestones', icon: Flag },
        { name: 'Calendar', path: '/calendar', icon: Calendar },
      ],
    },
    {
      title: 'TRACKING',
      items: [
        { name: 'Kanban Board', path: '/kanban', icon: Columns3 },
        { name: 'Timesheets', path: '/timesheets', icon: Clock },
        { name: 'Issues & Bugs', path: '/issues', icon: Bug },
        { name: 'Documents', path: '/documents', icon: FileText },
      ],
    },
    {
      title: 'MANAGEMENT',
      items: [
        { name: 'Reports', path: '/reports', icon: BarChart3 },
        { name: 'Users & Teams', path: '/users', icon: Users, roles: ['admin', 'super_admin', 'project_manager'] },
        { name: 'Notifications', path: '/notifications', icon: Bell },
        { name: 'Settings', path: '/settings', icon: Settings },
      ],
    },
  ];

  return (
    <aside
      className={`fixed top-0 left-0 z-40 h-screen transition-all duration-200 bg-navy-900 border-r border-slate-800 flex flex-col ${
        isCollapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`h-14 border-b border-slate-800 flex items-center ${
          isCollapsed ? 'justify-between px-2' : 'justify-between px-3.5'
        } bg-navy-950/40`}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="w-7 h-7 rounded bg-brand-600 flex items-center justify-center text-white shrink-0 shadow-sm font-bold text-xs">
            <Briefcase className="w-4 h-4 text-white" />
          </div>
          {!isCollapsed && (
            <div className="truncate">
              <span className="font-semibold text-white tracking-tight text-sm">
                Project<span className="text-brand-400">Hub</span>
              </span>
              <span className="block text-[10px] text-slate-400 font-normal uppercase tracking-wider">
                Enterprise
              </span>
            </div>
          )}
        </div>

        <button
          onClick={() => dispatch(toggleSidebar())}
          className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition-colors hidden md:block shrink-0"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <div className={`flex-1 overflow-y-auto py-3 ${isCollapsed ? 'px-1.5' : 'px-2'} space-y-5`}>
        {navSections.map((section, idx) => {
          // Filter items by role if specified
          const visibleItems = section.items.filter(
            (item) => !item.roles || (user && item.roles.includes(user.role))
          );

          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="space-y-1">
              {!isCollapsed && (
                <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  {section.title}
                </div>
              )}

              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname.startsWith(item.path);

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    data-testid={`nav-${item.path.replace('/', '')}`}
                    title={isCollapsed ? item.name : undefined}
                    className={`flex items-center ${
                      isCollapsed ? 'justify-center px-0 py-2.5' : 'gap-2.5 px-2.5 py-2'
                    } rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-600 text-white font-semibold shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.name}</span>}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Organization / User Badge */}
      <div className={`p-3 border-t border-slate-800 bg-navy-950/30 flex items-center ${isCollapsed ? 'justify-center' : 'gap-2.5'}`}>
        <div className="w-8 h-8 rounded-full bg-slate-700 text-slate-200 flex items-center justify-center font-semibold text-xs shrink-0" title={isCollapsed ? user?.name : undefined}>
          {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
        </div>
        {!isCollapsed && (
          <div className="truncate flex-1">
            <div className="text-xs font-medium text-white truncate">
              {user?.name || 'User'}
            </div>
            <div className="text-[10px] text-slate-400 capitalize truncate">
              {user?.role?.replace('_', ' ') || 'Member'}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
