import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import SignIn from './pages/SignIn.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
import MyReports from './pages/student/MyReports.jsx';
import NewReport from './pages/student/NewReport.jsx';
import ReportDetail from './pages/student/ReportDetail.jsx';
import TrackReport from './pages/public/TrackReport.jsx';
import Placeholder from './pages/Placeholder.jsx';
import './App.css';

const HOME_BY_ROLE = { student: '/student', admin: '/admin', personnel: '/personnel' };

function HomeRedirect() {
  const { profile } = useAuth();
  return <Navigate to={HOME_BY_ROLE[profile.role] ?? '/sign-in'} replace />;
}

function Header() {
  const { profile, signOut, status } = useAuth();
  return (
    <header className="site-header">
      <Link to="/" className="brand">CampusVoice</Link>
      <nav className="session" aria-label="Main">
        {status === 'ready' && profile.role === 'student' && (
          <>
            <Link to="/student/new">New report</Link>
            <Link to="/student">My reports</Link>
          </>
        )}
        {status === 'ready' && profile.role === 'admin' && <Link to="/admin/users">Users</Link>}
        <Link to="/track">Track anonymous report</Link>
        {status === 'ready' && (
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
      <Header />
      <main id="main" className="content">
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route path="/track" element={<TrackReport />} />

          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomeRedirect />} />

            <Route element={<RequireAuth roles={['student']} />}>
              <Route path="/student" element={<MyReports />} />
              <Route path="/student/new" element={<NewReport />} />
              <Route path="/student/reports/:id" element={<ReportDetail />} />
            </Route>

            <Route element={<RequireAuth roles={['admin']} />}>
              <Route path="/admin" element={<Placeholder title="Admin dashboard" detail="Review and dashboards arrive in Phases 6 and 7." />} />
              <Route path="/admin/users" element={<AdminUsers />} />
            </Route>

            <Route element={<RequireAuth roles={['personnel']} />}>
              <Route path="/personnel" element={<Placeholder title="Assigned work" detail="Assignments arrive in Phase 6." />} />
            </Route>
          </Route>

          <Route path="*" element={<Placeholder title="Page not found" detail="Check the address or return home." />} />
        </Routes>
      </main>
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
