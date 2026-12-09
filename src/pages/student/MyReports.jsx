import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';

export default function MyReports() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiRequest('/api/reports/mine')
      .then(({ reports: list }) => setReports(list))
      .catch((err) => setError(err.message));
  }, []);

  return (
    <section className="stack">
      <div className="row">
        <h1>My reports</h1>
        <Link to="/student/new" className="button-link">New report</Link>
      </div>

      {error && <p role="alert" className="error">Could not load your reports. {error}</p>}
      {!reports && !error && <p role="status">Loading your reports…</p>}

      {reports && reports.length === 0 && (
        <p>You have not submitted any identified reports yet. Anonymous reports are tracked on the <Link to="/track">tracking page</Link>.</p>
      )}

      {reports && reports.length > 0 && (
        <ul className="report-list">
          {reports.map((report) => (
            <li key={report.id}>
              <Link to={`/student/reports/${report.id}`}>{report.title}</Link>
              <p className="meta">
                {TYPE_LABELS[report.type]} · <span className={`status status-${report.status}`}>{STATUS_LABELS[report.status]}</span> · Submitted {formatDate(report.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
