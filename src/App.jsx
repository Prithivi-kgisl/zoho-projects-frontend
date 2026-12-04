import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ToastContainer } from './components/common/Toast';
import { ConfirmDialogHost } from './components/common/ConfirmDialog';

// Auth Screens
import { Login } from './features/auth/Login';
import { ForgotPassword } from './features/auth/ForgotPassword';
import { ResetPassword } from './features/auth/ResetPassword';
import { Profile } from './features/auth/Profile';

// App Modules
import { Dashboard } from './features/dashboard/Dashboard';
import { ProjectList } from './features/projects/ProjectList';
import { ProjectWorkspace } from './features/projects/ProjectWorkspace';
import { TaskList } from './features/tasks/TaskList';
import { KanbanBoard } from './features/kanban/KanbanBoard';
import { MilestoneList } from './features/milestones/MilestoneList';
import { CalendarView } from './features/calendar/CalendarView';
import { TimesheetPage } from './features/timesheets/TimesheetPage';
import { IssueList } from './features/issues/IssueList';
import { DocumentLibrary } from './features/documents/DocumentLibrary';
import { UserManagementPage } from './features/users/UserManagementPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { NotificationList } from './features/notifications/NotificationList';
import { SettingsPage } from './features/settings/SettingsPage';
import { ProposalsPage } from './features/proposals/ProposalsPage';
import { ProposalCreatePage } from './features/proposals/ProposalCreatePage';
import { ProposalDetailPage } from './features/proposals/ProposalDetailPage';
import { ProblemStatementCreatePage } from './features/proposals/ProblemStatementCreatePage';

export function App() {
  return (
    <>
      <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Protected App Routes */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="projects" element={<ProjectList />} />
        <Route path="projects/:id" element={<ProjectWorkspace />} />
        <Route path="proposals" element={<ProposalsPage />} />
        <Route path="solution-proposals" element={<ProposalsPage />} />
        <Route path="proposals/new" element={<ProposalCreatePage />} />
        <Route path="solution-proposals/new" element={<ProposalCreatePage />} />
        <Route path="proposals/:id" element={<ProposalDetailPage />} />
        <Route path="solution-proposals/:id" element={<ProposalDetailPage />} />
        <Route path="proposals/:id/edit" element={<ProposalCreatePage />} />
        <Route path="solution-proposals/:id/edit" element={<ProposalCreatePage />} />
        <Route path="problem-statements/new" element={<ProblemStatementCreatePage />} />
        <Route path="tasks" element={<TaskList />} />
        <Route path="kanban" element={<KanbanBoard />} />
        <Route path="milestones" element={<MilestoneList />} />
        <Route path="calendar" element={<CalendarView />} />
        <Route path="timesheets" element={<TimesheetPage />} />
        <Route path="issues" element={<IssueList />} />
        <Route path="documents" element={<DocumentLibrary />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route
          path="users"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'admin', 'project_manager']}>
              <UserManagementPage />
            </ProtectedRoute>
          }
        />
        <Route path="notifications" element={<NotificationList />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <ToastContainer />
      <ConfirmDialogHost />
    </>
  );
}

export default App;
