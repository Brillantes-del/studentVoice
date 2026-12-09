import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';

const STATUS_OPTIONS = Object.keys(STATUS_LABELS);

export default function AdminReports() {
  const [params, setParams] = useSearchParams();
  const [reports, setReports] = useState(null);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  const query = params.toString();

  useEffect(() => {
    setReports(null);
    setError(null);
    apiRequest(`/api/admin/reports${query ? `?${query}` : ''}`)
      .then(({ reports: list }) => setReports(list))
      .catch((err) => setError(err.message));
  }, [query]);

  function setFilter(name, value) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      return next;
    });
  }

  function submitSearch(event) {
    event.preventDefault();
    setFilter('q', searchText.trim());
  }

  return (
    <section className="stack">
      <h1>Reports</h1>

      <form className="filters" onSubmit={submitSearch} role="search">
        <label>
          Status
          <select value={params.get('status') ?? ''} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        <label>
          Type
          <select value={params.get('type') ?? ''} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="">All types</option>
            <option value="issue">Issues</option>
            <option value="suggestion">Suggestions</option>
          </select>
        </label>
        <label>
          Priority
          <select value={params.get('priority') ?? ''} onChange={(e) => setFilter('priority', e.target.value)}>
            <option value="">Any priority</option>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>
          Search titles
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} maxLength={100} />
        </label>
        <button type="submit">Search</button>
      </form>

      {error && <p role="alert" className="error">{error}</p>}
      {!reports && !error && <p role="status">Loading reports…</p>}
      {reports && reports.length === 0 && <p>No reports match these filters.</p>}

      {reports && reports.length > 0 && (
        <ul className="report-list">
          {reports.map((r) => (
            <li key={r.id}>
              <Link to={`/admin/reports/${r.id}`}>{r.title}</Link>
              <p className="meta">
                {TYPE_LABELS[r.type]} · <span className={`status status-${r.status}`}>{STATUS_LABELS[r.status]}</span>
                {r.priority && <> · Priority: {PRIORITY_LABELS[r.priority]}</>}
                {r.assignee && <> · Assigned to {r.assignee.display_name}</>}
                {r.privacy_mode === 'anonymous' && <> · Anonymous</>}
                {r.category && <> · {r.category.name}</>}
                <> · {formatDate(r.created_at)}</>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
