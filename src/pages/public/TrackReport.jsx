import { useState } from 'react';
import { apiRequest, ApiError } from '../../lib/api.js';
import { STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';
import Timeline from '../../components/Timeline.jsx';
import ResponseForm from '../../components/ResponseForm.jsx';

// The code is kept in component state and sent in request bodies. It never goes in the URL.
export default function TrackReport() {
  const [code, setCode] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function lookup(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setData(await apiRequest('/api/track/lookup', { method: 'POST', body: { code } }));
    } catch (err) {
      setData(null);
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function sendResponse(text) {
    const result = await apiRequest('/api/track/response', { method: 'POST', body: { code, body: text } });
    setData(result);
  }

  return (
    <section className="stack">
      <h1>Track an anonymous report</h1>
      <p>Enter the tracking code you saved when you submitted your report.</p>

      <form onSubmit={lookup} className="stack">
        <label>
          Tracking code
          <input
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="CV-XXXX-XXXX-XXXX-XXXX"
            required
          />
        </label>
        <button type="submit" disabled={busy || !code.trim()}>{busy ? 'Checking…' : 'Check status'}</button>
      </form>

      {error && <p role="alert" className="error">{error}</p>}

      {data && (
        <article className="stack">
          <h2>{data.report.title}</h2>
          <p className="meta">
            {TYPE_LABELS[data.report.type]} · <span className={`status status-${data.report.status}`}>{STATUS_LABELS[data.report.status]}</span> · Submitted {formatDate(data.report.created_at)}
          </p>
          <p className="description">{data.report.description}</p>

          {data.report.status === 'needs_information' && (
            <section aria-labelledby="track-respond" className="callout">
              <h3 id="track-respond">Staff need more information</h3>
              <ResponseForm onSubmit={sendResponse} />
            </section>
          )}

          <section aria-labelledby="track-timeline">
            <h3 id="track-timeline">Updates</h3>
            <Timeline updates={data.updates} />
          </section>
        </article>
      )}
    </section>
  );
}
