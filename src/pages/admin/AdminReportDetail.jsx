import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { PRIORITY_LABELS, STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';
import Timeline from '../../components/Timeline.jsx';
import AiSuggestion from '../../components/AiSuggestion.jsx';

export default function AdminReportDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [personnel, setPersonnel] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('');
  const [noteText, setNoteText] = useState('');
  const [notePublic, setNotePublic] = useState(false);

  const load = useCallback(async () => {
    try {
      const detail = await apiRequest(`/api/admin/reports/${id}`);
      setData(detail);
      setPriority(detail.report.priority ?? '');
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
    apiRequest('/api/admin/personnel')
      .then(({ people }) => setPersonnel(people))
      .catch(() => setPersonnel([]));
  }, [load]);

  // Each action returns the full report, so the screen updates from the response.
  async function run(successMessage, action) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      setData(result);
      setPriority(result.report.priority ?? '');
      setMessage('');
      setNotice(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function transition(to, { needsMessage = false, label = 'Status updated' } = {}) {
    if (needsMessage && !message.trim()) {
      setError('Write a message for the reporter first.');
      return;
    }
    run(label, () =>
      apiRequest(`/api/admin/reports/${id}/transition`, {
        method: 'POST',
        body: { to_status: to, reason: message.trim() || undefined },
      })
    );
  }

  function assign() {
    if (!assigneeId) {
      setError('Choose a maintenance staff member first.');
      return;
    }
    run('Assigned', () =>
      apiRequest(`/api/admin/reports/${id}/assignment`, {
        method: 'POST',
        body: { assignee_id: assigneeId, note: message.trim() || undefined },
      })
    );
  }

  function savePriority() {
    run('Priority saved', () =>
      apiRequest(`/api/admin/reports/${id}/priority`, { method: 'POST', body: { priority } })
    );
  }

  function addNote(event) {
    event.preventDefault();
    run('Note added', async () => {
      const result = await apiRequest(`/api/admin/reports/${id}/notes`, {
        method: 'POST',
        body: { body: noteText.trim(), is_public: notePublic },
      });
      setNoteText('');
      return result;
    });
  }

  if (error && !data) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p role="status">Loading report…</p>;

  const { report, reporter, assignee, updates } = data;
  const isIssue = report.type === 'issue';

  return (
    <article className="stack">
      <p><Link to="/admin/reports">← All reports</Link></p>

      {report.priority === 'urgent' && (
        <p role="alert" className="banner">
          Urgent: contact school authorities or emergency services directly. This app is not an emergency response channel.
        </p>
      )}

      <h1>{report.title}</h1>
      <p className="meta">
        {TYPE_LABELS[report.type]} · <span className={`status status-${report.status}`}>{STATUS_LABELS[report.status]}</span>
        {report.priority && <> · Priority: {PRIORITY_LABELS[report.priority]}</>}
      </p>
      <p className="meta">
        Submitted {formatDate(report.created_at)}
        {report.category && <> · {report.category}</>}
        {report.location && <> · {report.location.name}{report.location.building ? `, ${report.location.building}` : ''}</>}
      </p>
      <p className="description">{report.description}</p>

      <section className="callout" aria-labelledby="reporter-heading">
        <h2 id="reporter-heading">Reporter</h2>
        {reporter ? (
          <p>{reporter.display_name} (student ID: {reporter.school_id ?? 'not provided'})</p>
        ) : (
          <p>Anonymous to school staff. No reporter is recorded for this report.</p>
        )}
        <p className="meta">Assigned to: {assignee ? assignee.display_name : 'No one yet'}</p>
      </section>

      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      <section className="stack" aria-labelledby="actions-heading">
        <h2 id="actions-heading">Actions</h2>
        <label>
          Message to the reporter (optional for most actions, required for reject, request information and reopen)
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={1000} />
        </label>
        <p className="meta">Any message written here is shown to the reporter with the action.</p>

        <div className="actions">
          {report.status === 'submitted' && (
            <button type="button" disabled={busy} onClick={() => transition('under_review', { label: 'Review started' })}>Start review</button>
          )}

          {report.status === 'under_review' && (
            <>
              <button type="button" disabled={busy} onClick={() => transition('approved', { label: 'Approved' })}>Approve</button>
              <button type="button" disabled={busy} onClick={() => transition('rejected', { needsMessage: true, label: 'Marked not accepted' })}>Reject</button>
              <button type="button" disabled={busy} onClick={() => transition('needs_information', { needsMessage: true, label: 'Information requested' })}>Request information</button>
            </>
          )}

          {report.status === 'approved' && !isIssue && (
            <button type="button" disabled={busy} onClick={() => transition('closed', { label: 'Closed' })}>Close suggestion</button>
          )}

          {report.status === 'rejected' && (
            <button type="button" disabled={busy} onClick={() => transition('under_review', { needsMessage: true, label: 'Reopened for review' })}>Reopen for review</button>
          )}

          {report.status === 'resolved' && (
            <>
              <button type="button" disabled={busy} onClick={() => transition('closed', { label: 'Closed' })}>Confirm and close</button>
              <button type="button" disabled={busy} onClick={() => transition('in_progress', { needsMessage: true, label: 'Sent back to work' })}>Reopen work</button>
            </>
          )}
        </div>

        {isIssue && ['approved', 'assigned', 'in_progress'].includes(report.status) && (
          <div className="assign-row">
            <label>
              {report.status === 'approved' ? 'Assign to' : 'Reassign to'}
              <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
                <option value="">Choose maintenance staff</option>
                {personnel.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}
              </select>
            </label>
            <button type="button" disabled={busy || !assigneeId} onClick={assign}>
              {report.status === 'approved' ? 'Assign' : 'Reassign'}
            </button>
          </div>
        )}

        <div className="assign-row">
          <label>
            Priority
            <select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">Not set</option>
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <button type="button" disabled={busy || !priority || priority === report.priority} onClick={savePriority}>Save priority</button>
        </div>
      </section>

      {isIssue && ['submitted', 'under_review'].includes(report.status) && (
        <AiSuggestion reportId={id} onChanged={load} />
      )}

      <section aria-labelledby="notes-heading" className="stack">
        <h2 id="notes-heading">Add a note</h2>
        <form onSubmit={addNote} className="stack">
          <label>
            Note
            <textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} rows={3} maxLength={2000} required />
          </label>
          <label className="checkbox">
            <input type="checkbox" checked={notePublic} onChange={(e) => setNotePublic(e.target.checked)} />
            Visible to the reporter (leave unchecked for internal notes)
          </label>
          <button type="submit" disabled={busy || !noteText.trim()}>Add note</button>
        </form>
      </section>

      <section aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Timeline</h2>
        <Timeline updates={updates} />
      </section>
    </article>
  );
}
