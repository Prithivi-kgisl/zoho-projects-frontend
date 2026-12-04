import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import {
  Search,
  Plus,
  Bell,
  ChevronDown,
  User,
  LogOut,
  FolderKanban,
  CheckSquare,
  Bug,
  Clock,
  Menu,
  ShieldAlert
} from 'lucide-react';
import { logout } from '../../features/auth/authSlice';
import { openQuickCreate, toggleMobileSidebar } from '../../features/ui/uiSlice';
import api from '../../services/api';

export const Navbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const user = useSelector((state) => state.auth.user);
  const isSidebarCollapsed = useSelector((state) => state.ui.isSidebarCollapsed);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchProjects, setSearchProjects] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [quickCreateDropdownOpen, setQuickCreateDropdownOpen] = useState(false);
  const [profileCoords, setProfileCoords] = useState({ top: 0, right: 0 });
  const [quickCreateCoords, setQuickCreateCoords] = useState({ top: 0, right: 0 });

  const searchRef = useRef(null);
  const profileRef = useRef(null);
  const quickCreateRef = useRef(null);
  const profileMenuRef = useRef(null);
  const quickCreateMenuRef = useRef(null);

  const updateDropdownPositions = () => {
    if (profileRef.current) {
      const rect = profileRef.current.getBoundingClientRect();
      setProfileCoords({
        top: rect.bottom + 6,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    }
    if (quickCreateRef.current) {
      const rect = quickCreateRef.current.getBoundingClientRect();
      setQuickCreateCoords({
        top: rect.bottom + 6,
        right: Math.max(12, window.innerWidth - rect.right),
      });
    }
  };

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target) &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target)
      ) {
        setProfileDropdownOpen(false);
      }
      if (
        quickCreateRef.current &&
        !quickCreateRef.current.contains(e.target) &&
        quickCreateMenuRef.current &&
        !quickCreateMenuRef.current.contains(e.target)
      ) {
        setQuickCreateDropdownOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setProfileDropdownOpen(false);
        setQuickCreateDropdownOpen(false);
      }
    };

    const handleResizeOrScroll = () => {
      if (profileDropdownOpen || quickCreateDropdownOpen) {
        updateDropdownPositions();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [profileDropdownOpen, quickCreateDropdownOpen]);

  const toggleProfileDropdown = () => {
    updateDropdownPositions();
    setProfileDropdownOpen((prev) => !prev);
    setQuickCreateDropdownOpen(false);
  };

  const toggleQuickCreateDropdown = () => {
    updateDropdownPositions();
    setQuickCreateDropdownOpen((prev) => !prev);
    setProfileDropdownOpen(false);
  };

  const handleLogout = async () => {
    setProfileDropdownOpen(false);
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network errors on logout
    } finally {
      dispatch(logout());
      navigate('/login');
    }
  };

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchProjects([]);
      setSearchOpen(false);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/projects?search=${encodeURIComponent(q)}&limit=5`);
        setSearchProjects(res.data || []);
        setSearchOpen(true);
      } catch {
        setSearchProjects([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchOpen(false);
      navigate(`/tasks?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Compute breadcrumb/title from pathname
  const pathParts = location.pathname.split('/').filter(Boolean);
  const currentTitle = pathParts[0]
    ? pathParts[0].charAt(0).toUpperCase() + pathParts[0].slice(1).replace('-', ' ')
    : 'Dashboard';

  return (
    <header
      className={`fixed top-0 right-0 z-[1000] h-14 bg-white border-b border-slate-200 transition-all duration-200 flex items-center justify-between px-4 sm:px-6 ${
        isSidebarCollapsed ? 'left-16' : 'left-60'
      }`}
    >
      {/* Left: Mobile Toggle & Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => dispatch(toggleMobileSidebar())}
          className="p-1.5 text-slate-500 hover:text-slate-800 rounded md:hidden"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-xs">
          <Link to="/dashboard" className="text-slate-400 hover:text-slate-600">
            ProjectHub
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-800 capitalize">
            {currentTitle}
          </span>
          {pathParts.length > 1 && (
            <>
              <span className="text-slate-300">/</span>
              <span className="text-slate-600">{pathParts[1]}</span>
            </>
          )}
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Global Search Bar */}
        <div ref={searchRef} className="relative hidden md:block">
          <form onSubmit={handleGlobalSearch} className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search key, code, project, task..."
              value={searchQuery}
              onFocus={() => { if (searchProjects.length > 0) setSearchOpen(true); }}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-100 hover:bg-slate-200/70 focus:bg-white border border-transparent focus:border-brand-500 rounded-md w-52 lg:w-72 transition-all outline-none"
            />
          </form>
          {searchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute right-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-[1100] py-1 text-xs">
              {searchProjects.length > 0 && (
                <>
                  <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400">Matching Projects</div>
                  {searchProjects.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/projects/${p._id}`);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-slate-50 flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium text-slate-800">
                        <span className="font-mono text-brand-700 mr-1.5">{p.key}</span>
                        {p.name}
                      </span>
                      {p.program?.code && (
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded shrink-0">
                          {p.program.code}
                        </span>
                      )}
                    </button>
                  ))}
                  <div className="border-t border-slate-100 my-1" />
                </>
              )}
              <button
                type="button"
                onClick={handleGlobalSearch}
                className="w-full text-left px-3 py-1.5 text-brand-600 hover:bg-brand-50 font-semibold"
              >
                Search tasks matching &ldquo;{searchQuery.trim()}&rdquo; →
              </button>
            </div>
          )}
        </div>

        {/* Quick Create Dropdown Button */}
        <div className="relative" ref={quickCreateRef}>
          <button
            type="button"
            onClick={toggleQuickCreateDropdown}
            className="flex items-center gap-1 bg-brand-600 hover:bg-brand-700 text-white px-2.5 py-1.5 rounded-md text-xs font-medium shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Create</span>
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>
        </div>

        {/* Notifications Icon */}
        <Link
          to="/notifications"
          className="relative p-1.5 text-slate-500 hover:text-slate-800 rounded-md hover:bg-slate-100 transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-brand-600 rounded-full" />
        </Link>

        {/* User Profile Dropdown Button */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={toggleProfileDropdown}
            className="flex items-center gap-2 p-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-brand-600 text-white flex items-center justify-center font-semibold text-xs shadow-xs">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="hidden sm:block text-left">
              <span className="block text-xs font-medium text-slate-700 leading-tight">
                {user?.name || 'Administrator'}
              </span>
              <span className="block text-[10px] text-slate-400 capitalize leading-tight">
                {user?.role?.replace('_', ' ') || 'Admin'}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-slate-400 hidden sm:block" />
          </button>
        </div>
      </div>

      {/* PORTAL MENUS (Rendered at document.body with z-[1200] so they are NEVER hidden) */}
      {quickCreateDropdownOpen &&
        createPortal(
          <div
            ref={quickCreateMenuRef}
            style={{
              position: 'fixed',
              top: `${quickCreateCoords.top}px`,
              right: `${quickCreateCoords.right}px`,
              zIndex: 1200,
            }}
            className="w-48 bg-white border border-slate-200 rounded-md shadow-xl py-1 text-xs animate-in fade-in zoom-in-95 duration-100"
          >
            <button
              onClick={() => {
                setQuickCreateDropdownOpen(false);
                dispatch(openQuickCreate('task'));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-brand-600" />
              <span>New Task</span>
            </button>
            <button
              onClick={() => {
                setQuickCreateDropdownOpen(false);
                dispatch(openQuickCreate('project'));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <FolderKanban className="w-3.5 h-3.5 text-indigo-600" />
              <span>New Project</span>
            </button>
            <button
              onClick={() => {
                setQuickCreateDropdownOpen(false);
                dispatch(openQuickCreate('issue'));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Bug className="w-3.5 h-3.5 text-rose-600" />
              <span>Log Bug / Issue</span>
            </button>
            <button
              onClick={() => {
                setQuickCreateDropdownOpen(false);
                dispatch(openQuickCreate('timesheet'));
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Log Time Entry</span>
            </button>
          </div>,
          document.body
        )}

      {profileDropdownOpen &&
        createPortal(
          <div
            ref={profileMenuRef}
            style={{
              position: 'fixed',
              top: `${profileCoords.top}px`,
              right: `${profileCoords.right}px`,
              zIndex: 1200,
            }}
            className="w-56 bg-white border border-slate-200 rounded-md shadow-2xl py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="px-3.5 py-2.5 border-b border-slate-100 mb-1 bg-slate-50/60">
              <p className="font-semibold text-slate-900 truncate">{user?.name || 'User'}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email || ''}</p>
              <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded border border-brand-200 font-semibold capitalize">
                <ShieldAlert className="w-3 h-3" />
                <span>{user?.role?.replace('_', ' ') || 'Member'}</span>
              </div>
            </div>

            <Link
              to="/profile"
              onClick={() => setProfileDropdownOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span>My Profile</span>
            </Link>
            <div className="border-t border-slate-100 my-1" />
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3.5 py-2 text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-500" />
              <span>Sign Out</span>
            </button>
          </div>,
          document.body
        )}
    </header>
  );
};
