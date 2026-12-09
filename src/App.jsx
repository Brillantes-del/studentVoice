import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, Link, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import SignIn from './pages/SignIn.jsx';
import Notifications from './pages/Notifications.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import AdminReports from './pages/admin/AdminReports.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AiThemes from './pages/admin/AiThemes.jsx';
import AdminReportDetail from './pages/admin/AdminReportDetail.jsx';
import PersonnelAssignments from './pages/personnel/PersonnelAssignments.jsx';
import PersonnelAssignmentDetail from './pages/personnel/PersonnelAssignmentDetail.jsx';
import MyReports from './pages/student/MyReports.jsx';
import NewReport from './pages/student/NewReport.jsx';
import ReportDetail from './pages/student/ReportDetail.jsx';
import TrackReport from './pages/public/TrackReport.jsx';
import Placeholder from './pages/Placeholder.jsx';
import PrivacyNotice from './pages/PrivacyNotice.jsx';
import './App.css';

// Page titles, matched in order. The first match wins.
const TITLES = [
  [/^\/sign-in/, 'Sign in'],
  [/^\/track/, 'Track a report'],
  [/^\/privacy/, 'Privacy notice'],
  [/^\/student\/new/, 'New report'],
  [/^\/student\/reports\//, 'Report'],
  [/^\/student/, 'My reports'],
  [/^\/admin\/reports\//, 'Report'],
  [/^\/admin\/reports/, 'Reports'],
  [/^\/admin\/themes/, 'Suggestion themes'],
  [/^\/admin\/users/, 'Users'],
  [/^\/admin/, 'Dashboard'],
  [/^\/personnel\/assignments\//, 'Assignment'],
  [/^\/personnel/, 'Assigned work'],
  [/^\/notifications/, 'Notifications'],
];

// On each page change: update the document title and move focus to the page heading,
// so screen-reader users hear that the page changed.
function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    const match = TITLES.find(([pattern]) => pattern.test(pathname));
    document.title = match ? `${match[1]} · CampusVoice` : 'CampusVoice';
    const heading = document.querySelector('#main h1');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    }
  }, [pathname]);
  return null;
}

const HOME_BY_ROLE = { student: '/student', admin: '/admin', personnel: '/personnel' };

function HomeRedirect() {
  const { profile } = useAuth();
  return <Navigate to={HOME_BY_ROLE[profile.role] ?? '/sign-in'} replace />;
}

function Header() {
  const { profile, signOut, status } = useAuth();
  const ready = status === 'ready';
  return (
    <header className="site-header">
      <Link to="/" className="brand">CampusVoice</Link>
      <nav className="session" aria-label="Main">
        {ready && profile.role === 'student' && (
          <>
            <Link to="/student/new">New report</Link>
            <Link to="/student">My reports</Link>
          </>
        )}
        {ready && profile.role === 'admin' && (
          <>
            <Link to="/admin">Dashboard</Link>
            <Link to="/admin/reports">Reports</Link>
            <Link to="/admin/themes">Suggestion themes</Link>
            <Link to="/admin/users">Users</Link>
          </>
        )}
        {ready && profile.role === 'personnel' && <Link to="/personnel">Assigned work</Link>}
        {ready && <Link to="/notifications">Notifications</Link>}
        <Link to="/track">Track anonymous report</Link>
        {ready && (
          <>
            <span>{profile.display_name} ({profile.role})</span>
            <button type="button" onClick={signOut}>Sign out</button>
          </>
        )}
      </nav>
    </header>
  );
}

function Shell() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <RouteEffects />
      <Header />
      <main id="main" className="content">
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/track" element={<TrackReport />} />
          <Route path="/privacy" element={<PrivacyNotice />} />

          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/notifications" element={<Notifications />} />

            <Route element={<RequireAuth roles={['student']} />}>
              <Route path="/student" element={<MyReports />} />
              <Route path="/student/new" element={<NewReport />} />
              <Route path="/student/reports/:id" element={<ReportDetail />} />
            </Route>

            <Route element={<RequireAuth roles={['admin']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route path="/admin/reports/:id" element={<AdminReportDetail />} />
              <Route path="/admin/themes" element={<AiThemes />} />
              <Route path="/admin/users" element={<AdminUsers />} />
            </Route>

            <Route element={<RequireAuth roles={['personnel']} />}>
              <Route path="/personnel" element={<PersonnelAssignments />} />
              <Route path="/personnel/assignments/:id" element={<PersonnelAssignmentDetail />} />
            </Route>
          </Route>

          <Route path="*" element={<Placeholder title="Page not found" detail="Check the address or return home." />} />
        </Routes>
      </main>
      <footer className="site-footer">
        <Link to="/privacy">Privacy notice</Link>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AuthProvider>
  );
}
