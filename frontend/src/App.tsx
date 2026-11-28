import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { getRoleHomePath } from './utils/format';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ProfilePage } from './pages/ProfilePage';

import { ManagerDashboard } from './pages/dashboards/ManagerDashboard';
import { LeaderDashboard } from './pages/dashboards/LeaderDashboard';
import { EmployeeDashboard } from './pages/dashboards/EmployeeDashboard';

import { ProjectsPage } from './pages/modules/ProjectsPage';
import { WorkAssignmentsPage } from './pages/modules/WorkAssignmentsPage';
import { TasksPage } from './pages/modules/TasksPage';
import { DecisionsImpactPage } from './pages/modules/DecisionsImpactPage';
import { MeetingsPage } from './pages/modules/MeetingsPage';
import { OrganizationPage } from './pages/modules/OrganizationPage';
import { ReportsPage } from './pages/modules/ReportsPage';
import { AuditTrailPage } from './pages/modules/AuditTrailPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getRoleHomePath(user.role)} replace />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />

          {/* Manager Routes */}
          <Route
            path="/manager"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <ManagerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/projects"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <ProjectsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/work"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <WorkAssignmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/decisions"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <DecisionsImpactPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/meetings"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <MeetingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/organization"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <OrganizationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/users"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <OrganizationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/reports"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/audit"
            element={
              <ProtectedRoute allowedRoles={['manager']}>
                <AuditTrailPage />
              </ProtectedRoute>
            }
          />

          {/* Team Leader Routes */}
          <Route
            path="/leader"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <LeaderDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader/work"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <WorkAssignmentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader/tasks"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader/decisions"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <DecisionsImpactPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader/meetings"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <MeetingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leader/teams"
            element={
              <ProtectedRoute allowedRoles={['team_leader']}>
                <OrganizationPage />
              </ProtectedRoute>
            }
          />

          {/* Employee Routes */}
          <Route
            path="/employee"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <EmployeeDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/tasks"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/decisions"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <DecisionsImpactPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/meetings"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <MeetingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employee/projects"
            element={
              <ProtectedRoute allowedRoles={['employee']}>
                <ProjectsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
