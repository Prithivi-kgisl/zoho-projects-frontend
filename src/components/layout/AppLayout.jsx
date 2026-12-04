import React from 'react';
import { Outlet } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { QuickCreateModal } from '../modals/QuickCreateModal';
import { setMobileSidebarOpen } from '../../features/ui/uiSlice';

export const AppLayout = () => {
  const dispatch = useDispatch();
  const isSidebarCollapsed = useSelector((state) => state.ui.isSidebarCollapsed);
  const isMobileSidebarOpen = useSelector((state) => state.ui.isMobileSidebarOpen);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Mobile Backdrop */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 md:hidden"
          onClick={() => dispatch(setMobileSidebarOpen(false))}
        />
      )}

      {/* Sidebar */}
      <Sidebar />

      {/* Top Navbar */}
      <Navbar />

      {/* Main Content Area */}
      <main
        className={`pt-14 transition-all duration-200 flex-1 flex flex-col ${
          isSidebarCollapsed ? 'md:pl-16' : 'md:pl-60'
        }`}
      >
        <div className="p-4 sm:p-6 flex-1 max-w-7xl w-full mx-auto">
          <Outlet />
        </div>
      </main>

      {/* Global Quick Create Modal */}
      <QuickCreateModal />
    </div>
  );
};
