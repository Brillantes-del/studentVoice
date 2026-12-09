import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';

export default function AdminReports() {
  const [params, setParams] = useSearchParams();
  const [reports, setReports] = useState(null);
  const [lookups, setLookups] = useState({ categories: [], locations: [] });
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  const query = params.toString();

  useEffect(() => {
    apiRequest('/api/lookups').then(setLookups).catch(() => {});
  }, []);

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

  function clearFilters() {
    setSearchText('');
    setParams(new URLSearchParams());
  }

  const select = (name, label, options, allLabel) => (
    <label>
      {label}
      <select value={params.get(name) ?? ''} onChange={(e) => setFilter(name, e.target.value)}>
        <option value="">{allLabel}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <section className="stack">
      <h1>Reports</h1>

      <form className="filters" onSubmit={submitSearch} role="search" aria-label="Filter reports">
        {select('status', 'Status', Object.entries(STATUS_LABELS), 'All statuses')}
        {select('type', 'Type', [['issue', 'Issues'], ['suggestion', 'Suggestions']], 'All types')}
        {select('priority', 'Priority', Object.entries(PRIORITY_LABELS), 'Any priority')}
        {select('category_id', 'Category', lookups.categories.map((c) => [c.id, c.name]), 'All categories')}
        {select('location_id', 'Location', lookups.locations.map((l) => [l.id, l.building ? `${l.name}, ${l.building}` : l.name]), 'All locations')}
        {select('attention', 'Attention', [['stale', 'No change in 7 days']], 'Any')}
        <label>
          From
          <input type="date" value={params.get('from') ?? ''} onChange={(e) => setFilter('from', e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={params.get('to') ?? ''} onChange={(e) => setFilter('to', e.target.value)} />
        </label>
        <label>
          Search titles
          <input value={searchText} onChange={(e) => setSearchText(e.target.value)} maxLength={100} />
        </label>
        <div className="actions">
          <button type="submit">Search</button>
          <button type="button" className="secondary" onClick={clearFilters}>Clear filters</button>
        </div>
      </form>

      {error && <p role="alert" className="error">{error}</p>}
      {!reports && !error && <p role="status">Loading reports…</p>}
      {reports && reports.length === 0 && <p>No reports match these filters.</p>}

      {reports && reports.length > 0 && (
        <>
          <p className="meta">Showing up to 100 reports, newest first.</p>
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
        </>
      )}
    </section>
  );
}
