import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate } from '../lib/labels.js';

const DETAIL_PATH = {
  student: '/student/reports',
  admin: '/admin/reports',
  personnel: '/personnel/assignments',
};

export default function Notifications() {
  const { profile } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiRequest('/api/notifications')
      .then(({ notifications }) => setItems(notifications))
      .catch((err) => setError(err.message));
  }, []);

  async function markRead(id) {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
      setItems((current) => current.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n)));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="stack">
      <h1>Notifications</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {!items && !error && <p role="status">Loading notifications…</p>}
      {items && items.length === 0 && <p>You have no notifications.</p>}
      {items && items.length > 0 && (
        <ul className="report-list">
          {items.map((n) => {
            const base = DETAIL_PATH[profile.role];
            return (
              <li key={n.id} className={n.read_at ? '' : 'unread'}>
                <p>
                  {!n.read_at && <span className="tag">New</span>} {n.message}
                </p>
                <p className="meta">{formatDate(n.created_at)}</p>
                <div className="actions">
                  {n.report_id && base && <Link to={`${base}/${n.report_id}`}>Open report</Link>}
                  {!n.read_at && <button type="button" onClick={() => markRead(n.id)}>Mark as read</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
