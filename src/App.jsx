import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import RoleGuard from '@/components/layout/RoleGuard';
import ErrorBoundary from '@/components/ErrorBoundary';

const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const Dashboard = lazy(() => import('@/pages/Dashboard'));
const AgentDashboard = lazy(() => import('@/pages/AgentDashboard'));
const Companies = lazy(() => import('@/pages/Companies'));
const CompanyDetail = lazy(() => import('@/pages/CompanyDetail'));
const Leads = lazy(() => import('@/pages/Leads'));
const Campaigns = lazy(() => import('@/pages/Campaigns'));
const Interactions = lazy(() => import('@/pages/Interactions'));
const Reports = lazy(() => import('@/pages/Reports'));
const Tasks = lazy(() => import('@/pages/Tasks'));
const Team = lazy(() => import('@/pages/Team'));
const Settings = lazy(() => import('@/pages/Settings'));
const RegistrationComplete = lazy(() => import('@/pages/RegistrationComplete'));
const ClientPortal = lazy(() => import('@/pages/ClientPortal'));

const PageLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
  </div>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, user } = useAuth();
  const isAdmin = user?.role === "admin";

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<ErrorBoundary><Login /></ErrorBoundary>} />
          <Route path="/register" element={<ErrorBoundary><Register /></ErrorBoundary>} />
          <Route path="/forgot-password" element={<ErrorBoundary><ForgotPassword /></ErrorBoundary>} />
          <Route path="/reset-password" element={<ErrorBoundary><ResetPassword /></ErrorBoundary>} />
          <Route path="/register/complete" element={<ErrorBoundary><RegistrationComplete /></ErrorBoundary>} />
          <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<ErrorBoundary>{isAdmin ? <Dashboard /> : <AgentDashboard />}</ErrorBoundary>} />
              {isAdmin && (
                <>
                  <Route path="/companies" element={<ErrorBoundary><RoleGuard allow={["admin"]}><Companies /></RoleGuard></ErrorBoundary>} />
                  <Route path="/companies/:id" element={<ErrorBoundary><RoleGuard allow={["admin"]}><CompanyDetail /></RoleGuard></ErrorBoundary>} />
                  <Route path="/campaigns" element={<ErrorBoundary><RoleGuard allow={["admin"]}><Campaigns /></RoleGuard></ErrorBoundary>} />
                  <Route path="/reports" element={<ErrorBoundary><RoleGuard allow={["admin"]}><Reports /></RoleGuard></ErrorBoundary>} />
                  <Route path="/team" element={<ErrorBoundary><RoleGuard allow={["admin"]}><Team /></RoleGuard></ErrorBoundary>} />
                </>
              )}
              <Route path="/leads" element={<ErrorBoundary><Leads /></ErrorBoundary>} />
              <Route path="/interactions" element={<ErrorBoundary><Interactions /></ErrorBoundary>} />
              <Route path="/tasks" element={<ErrorBoundary><Tasks /></ErrorBoundary>} />
              <Route path="/settings" element={<ErrorBoundary><Settings /></ErrorBoundary>} />
            </Route>
            <Route path="/portal/:id" element={<ErrorBoundary><ClientPortal /></ErrorBoundary>} />
          </Route>
          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App