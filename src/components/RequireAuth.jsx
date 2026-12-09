import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Route guard. Pass roles to restrict a section. The API enforces the same rules;
// this only controls what the interface shows.
export default function RequireAuth({ roles }) {
  const { status, profile, error, reload } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <p role="status">Loading your account…</p>;
  }

  if (status === 'signed-out') {
    return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  }

  if (status === 'error') {
    return (
      <div role="alert" className="notice">
        <p>We could not load your account. {error}</p>
        <button type="button" onClick={reload}>Try again</button>
      </div>
    );
  }

  if (roles && !roles.includes(profile.role)) {
    return (
      <div role="alert" className="notice">
        <p>You do not have access to this page.</p>
      </div>
    );
  }

  return <Outlet />;
}
