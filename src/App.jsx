import { BrowserRouter, Navigate, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import RequireAuth from './components/RequireAuth.jsx';
import SignIn from './pages/SignIn.jsx';
import AdminUsers from './pages/AdminUsers.jsx';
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
      {status === 'ready' && (
        <div className="session">
          <span>{profile.display_name} ({profile.role})</span>
          {profile.role === 'admin' && <Link to="/admin/users">Users</Link>}
          <button type="button" onClick={signOut}>Sign out</button>
        </div>
      )}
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

          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomeRedirect />} />

            <Route element={<RequireAuth roles={['student']} />}>
              <Route path="/student" element={<Placeholder title="Student dashboard" detail="Reporting arrives in Phase 5." />} />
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
