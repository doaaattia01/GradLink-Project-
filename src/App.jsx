import { Routes, Route, Navigate } from 'react-router-dom';
import { useApp } from './context/AppContext.jsx';
import LandingPage from './pages/LandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import RecruiterLayout from './layouts/RecruiterLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import DashboardPage from './pages/dashboard/DashboardPage.jsx';
import CVAnalysisPage from './pages/dashboard/CVAnalysisPage.jsx';
import SkillGapsPage from './pages/dashboard/SkillGapsPage.jsx';
import SkillRoadmapPage from './pages/dashboard/SkillRoadmapPage.jsx';
import LearningPathsPage from './pages/dashboard/LearningPathsPage.jsx';
import CVEnhancePage from './pages/dashboard/CVEnhancePage.jsx';
import GrowthPage from './pages/dashboard/GrowthPage.jsx';
import SettingsPage from './pages/dashboard/SettingsPage.jsx';
import JobBoardPage from './pages/dashboard/JobBoardPage.jsx';
import JobDetailPage from './pages/dashboard/JobDetailPage.jsx';
import InterviewPage from './pages/dashboard/InterviewPage.jsx';
import CandidateInboxPage from './pages/dashboard/RecruiterInboxPage.jsx';
import CommunityPage from './pages/community/CommunityPage.jsx';
import RecruiterDashboardPage from './pages/recruiter/RecruiterDashboardPage.jsx';
import PostJobPage from './pages/recruiter/PostJobPage.jsx';
import MyJobsPage from './pages/recruiter/MyJobsPage.jsx';
import JobApplicantsPage from './pages/recruiter/JobApplicantsPage.jsx';
import RecruiterInboxPage from './pages/recruiter/RecruiterInboxPage.jsx';
import RecruiterApplicantDetailPage from './pages/recruiter/RecruiterApplicantDetailPage.jsx';
import ChatWidget from './components/ChatWidget.jsx';
import ToastContainer from './components/ToastContainer.jsx';

// Admin pages (lazy-loaded for performance)
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import UserManagementPage from './pages/admin/UserManagementPage.jsx';
import UserDetailPage from './pages/admin/UserDetailPage.jsx';
import JobManagementPage from './pages/admin/JobManagementPage.jsx';
import MatchingControlPage from './pages/admin/MatchingControlPage.jsx';
import InterviewControlPage from './pages/admin/InterviewControlPage.jsx';
import AnalyticsPage from './pages/admin/AnalyticsPage.jsx';
import ContentManagementPage from './pages/admin/ContentManagementPage.jsx';
import NotificationsPage from './pages/admin/NotificationsPage.jsx';
import AuditLogPage from './pages/admin/AuditLogPage.jsx';
import SystemConfigPage from './pages/admin/SystemConfigPage.jsx';

function ProtectedRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}><div className="spin" style={{ width: 32, height: 32, border: '3px solid var(--surface-3)', borderTopColor: 'var(--primary-500)', borderRadius: '50%' }} /></div>;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  // Recruiters must use /recruiter routes, not /dashboard
  if (state.user?.role === 'recruiter') return <Navigate to="/recruiter" replace />;
  // Admins use /admin routes
  if (['admin', 'super_admin'].includes(state.user?.role)) return <Navigate to="/admin" replace />;
  if (!state.user?.onboardingComplete) return <Navigate to="/onboarding" replace />;
  return children;
}

function RecruiterRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}><div className="spin" style={{ width: 32, height: 32, border: '3px solid var(--surface-3)', borderTopColor: 'var(--primary-500)', borderRadius: '50%' }} /></div>;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (state.user?.role !== 'recruiter') return <Navigate to="/dashboard" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}><div className="spin" style={{ width: 32, height: 32, border: '3px solid var(--surface-3)', borderTopColor: 'var(--primary-500)', borderRadius: '50%' }} /></div>;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  if (!['admin', 'super_admin'].includes(state.user?.role)) return <Navigate to="/dashboard" replace />;
  return children;
}

function OnboardingGuard({ children }) {
  const { state } = useApp();
  if (state.authLoading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg-primary)' }}><div className="spin" style={{ width: 32, height: 32, border: '3px solid var(--surface-3)', borderTopColor: 'var(--primary-500)', borderRadius: '50%' }} /></div>;
  if (!state.isAuthenticated) return <Navigate to="/auth" replace />;
  return children;
}

export default function App() {
  const { state } = useApp();

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/onboarding"
          element={
            <OnboardingGuard>
              <OnboardingPage />
            </OnboardingGuard>
          }
        />
        {/* Candidate Dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="cv-analysis" element={<CVAnalysisPage />} />
          <Route path="skill-gaps" element={<SkillGapsPage />} />
          <Route path="roadmap" element={<SkillRoadmapPage />} />
          <Route path="learning" element={<LearningPathsPage />} />
          <Route path="cv-enhance" element={<CVEnhancePage />} />
          <Route path="cv-export" element={<Navigate to="/dashboard/cv-enhance" replace />} />
          <Route path="growth" element={<GrowthPage />} />
          <Route path="jobs" element={<JobBoardPage />} />
          <Route path="jobs/:jobId" element={<JobDetailPage />} />
          <Route path="jobs/:jobId/interview" element={<InterviewPage />} />
          <Route path="inbox" element={<CandidateInboxPage />} />
          <Route path="community" element={<CommunityPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        {/* Recruiter Dashboard */}
        <Route
          path="/recruiter"
          element={
            <RecruiterRoute>
              <RecruiterLayout />
            </RecruiterRoute>
          }
        >
          <Route index element={<RecruiterDashboardPage />} />
          <Route path="post-job" element={<PostJobPage />} />
          <Route path="my-jobs" element={<MyJobsPage />} />
          <Route path="my-jobs/:jobId/applicants" element={<JobApplicantsPage />} />
          <Route path="my-jobs/:jobId/applicants/:appId" element={<RecruiterApplicantDetailPage />} />
          <Route path="inbox" element={<RecruiterInboxPage />} />
          <Route path="community" element={<CommunityPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
        {/* Admin Dashboard */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <AdminLayout />
            </AdminRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="users" element={<UserManagementPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="jobs" element={<JobManagementPage />} />
          <Route path="matching" element={<MatchingControlPage />} />
          <Route path="interviews" element={<InterviewControlPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="content" element={<ContentManagementPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="logs" element={<AuditLogPage />} />
          <Route path="settings" element={<SystemConfigPage />} />
        </Route>
      </Routes>
      {state.user?.role !== 'recruiter' && !['admin', 'super_admin'].includes(state.user?.role) && <ChatWidget />}
      <ToastContainer />
    </>
  );
}
