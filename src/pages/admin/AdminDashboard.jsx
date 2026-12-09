import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { STATUS_LABELS, formatDate } from '../../lib/labels.js';

function Kpi({ label, value, hint, to }) {
  const body = (
    <>
      <span className="kpi-value">{value}</span>
      <span className="kpi-label">{label}</span>
      {hint && <span className="meta">{hint}</span>}
    </>
  );
  return to ? <Link to={to} className="kpi">{body}</Link> : <div className="kpi">{body}</div>;
}

function formatWeek(isoDate) {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiRequest('/api/admin/dashboard/summary')
      .then(setSummary)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p role="alert" className="error">Could not load the dashboard. {error}</p>;
  if (!summary) return <p role="status">Loading dashboard…</p>;

  const { kpis, statuses, categories, weekly } = summary;
  const maxStatus = Math.max(1, ...statuses.map((s) => s.count));
  const maxWeek = Math.max(1, ...weekly.map((w) => Math.max(w.submitted, w.resolved)));
  const noResolutions = kpis.median_days_to_resolve == null;

  return (
    <section className="stack">
      <h1>Dashboard</h1>
      <p className="meta">Updated {formatDate(summary.generated_at)}</p>

      <div className="kpis">
        <Kpi label="Open reports" value={kpis.open} to="/admin/reports" />
        <Kpi label="Needs attention" value={kpis.needs_attention} hint="No change in 7 days" to="/admin/reports?attention=stale" />
        <Kpi label="Resolved in 30 days" value={kpis.resolved_30_days} />
        <Kpi
          label="Median days to resolve"
          value={noResolutions ? '—' : kpis.median_days_to_resolve}
          hint={noResolutions ? 'No resolutions in 30 days' : `Average ${kpis.avg_days_to_resolve}`}
        />
      </div>

      <section aria-labelledby="status-heading" className="stack">
        <h2 id="status-heading">By status</h2>
        <ul className="bars">
          {statuses.map((s) => (
            <li key={s.status}>
              <Link to={`/admin/reports?status=${s.status}`}>{STATUS_LABELS[s.status]}</Link>
              <span className="bar" aria-hidden="true">
                <span style={{ width: `${(s.count / maxStatus) * 100}%` }} />
              </span>
              <span className="count">{s.count}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="category-heading" className="stack">
        <h2 id="category-heading">Recurring concerns by category</h2>
        {categories.length === 0 ? (
          <p>No reports yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">All reports</th>
                <th scope="col">Still open</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.category}>
                  <td>{c.category}</td>
                  <td>{c.total}</td>
                  <td>{c.open}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section aria-labelledby="weekly-heading" className="stack">
        <h2 id="weekly-heading">Last 12 weeks</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Week of</th>
              <th scope="col">Submitted</th>
              <th scope="col">Resolved</th>
            </tr>
          </thead>
          <tbody>
            {weekly.map((w) => (
              <tr key={w.week_start}>
                <td>{formatWeek(w.week_start)}</td>
                <td>
                  <span className="bar" aria-hidden="true"><span style={{ width: `${(w.submitted / maxWeek) * 100}%` }} /></span>
                  {w.submitted}
                </td>
                <td>
                  <span className="bar bar-alt" aria-hidden="true"><span style={{ width: `${(w.resolved / maxWeek) * 100}%` }} /></span>
                  {w.resolved}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
