import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { PRIORITY_LABELS, STATUS_LABELS, formatDate } from '../../lib/labels.js';

export default function PersonnelAssignments() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiRequest('/api/personnel/assignments')
      .then(({ assignments }) => setItems(assignments))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <section className="stack">
      <h1>Assigned work</h1>
      {error && <p role="alert" className="error">{error}</p>}
      {!items && !error && <p role="status">Loading assignments…</p>}
      {items && items.length === 0 && <p>No open assignments.</p>}
      {items && items.length > 0 && (
        <ul className="report-list">
          {items.map((a) => (
            <li key={a.id}>
              <Link to={`/personnel/assignments/${a.id}`}>{a.title}</Link>
              <p className="meta">
                <span className={`status status-${a.status}`}>{STATUS_LABELS[a.status]}</span>
                {a.priority && <> · Priority: {PRIORITY_LABELS[a.priority]}</>}
                {a.location && <> · {a.location.name}{a.location.building ? `, ${a.location.building}` : ''}</>}
                <> · Assigned {formatDate(a.created_at)}</>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
