import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { PRIORITY_LABELS, STATUS_LABELS, formatDate } from '../../lib/labels.js';
import Timeline from '../../components/Timeline.jsx';

export default function PersonnelAssignmentDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [completion, setCompletion] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    return apiRequest(`/api/personnel/assignments/${id}`)
      .then((result) => { setData(result); setError(null); })
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function run(successMessage, action, onSuccess) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      setData(result);
      onSuccess?.();
      setNotice(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startWork() {
    run('Work started', () => apiRequest(`/api/personnel/assignments/${id}/start`, { method: 'POST' }));
  }

  function markComplete(event) {
    event.preventDefault();
    if (completion.trim().length < 10) {
      setError('Describe the completed work in at least 10 characters.');
      return;
    }
    run(
      'Marked resolved. An administrator will confirm.',
      () => apiRequest(`/api/personnel/assignments/${id}/complete`, { method: 'POST', body: { note: completion.trim() } }),
      () => setCompletion('')
    );
  }

  function postNote(event) {
    event.preventDefault();
    run(
      'Update posted',
      () => apiRequest(`/api/personnel/assignments/${id}/notes`, { method: 'POST', body: { body: note.trim() } }),
      () => setNote('')
    );
  }

  if (error && !data) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p role="status">Loading assignment…</p>;

  const { report, updates } = data;

  return (
    <article className="stack">
      <p><Link to="/personnel">← Assigned work</Link></p>

      {report.priority === 'urgent' && (
        <p role="alert" className="banner">
          Urgent: contact school authorities or emergency services directly. This app is not an emergency response channel.
        </p>
      )}

      <h1>{report.title}</h1>
      <p className="meta">
        <span className={`status status-${report.status}`}>{STATUS_LABELS[report.status]}</span>
        {report.priority && <> · Priority: {PRIORITY_LABELS[report.priority]}</>}
        {report.location && <> · {report.location.name}{report.location.building ? `, ${report.location.building}` : ''}</>}
      </p>
      <p className="meta">Reported {formatDate(report.created_at)}{report.category && <> · {report.category}</>}</p>
      <p className="description">{report.description}</p>

      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      {report.status === 'assigned' && (
        <div>
          <button type="button" disabled={busy} onClick={startWork}>Start work</button>
        </div>
      )}

      {report.status === 'in_progress' && (
        <form onSubmit={markComplete} className="stack callout">
          <h2>Mark as resolved</h2>
          <label>
            What was done?
            <textarea value={completion} onChange={(e) => setCompletion(e.target.value)} rows={4} maxLength={2000} required />
          </label>
          <p className="meta">Describe the repair and what was checked. Photo evidence will be added in a later step.</p>
          <button type="submit" disabled={busy}>Submit for admin confirmation</button>
        </form>
      )}

      <section aria-labelledby="post-heading" className="stack">
        <h2 id="post-heading">Post an update</h2>
        <form onSubmit={postNote} className="stack">
          <label>
            Update
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={2000} required />
          </label>
          <button type="submit" disabled={busy || !note.trim()}>Post update</button>
        </form>
      </section>

      <section aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Timeline</h2>
        <Timeline updates={updates} />
      </section>
    </article>
  );
}
