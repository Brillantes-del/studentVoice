import { useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../../lib/api.js';
import { formatDate } from '../../lib/labels.js';

export default function AiThemes() {
  const [analyses, setAnalyses] = useState(null);
  const [selected, setSelected] = useState(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [aiOff, setAiOff] = useState(false);

  async function loadList() {
    const { analyses: list } = await apiRequest('/api/admin/ai/suggestion-analysis');
    setAnalyses(list);
    return list;
  }

  useEffect(() => {
    loadList()
      .then((list) => list[0] && open(list[0].id))
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(id) {
    setError(null);
    try {
      const { analysis } = await apiRequest(`/api/admin/ai/suggestion-analysis/${id}`);
      setSelected(analysis);
    } catch (err) {
      setError(err.message);
    }
  }

  async function analyze(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { analysis } = await apiRequest('/api/admin/ai/suggestion-analysis', {
        method: 'POST',
        body: { from: from || undefined, to: to || undefined },
      });
      await loadList();
      setSelected(analysis);
      setNotice('Analysis ready. Review the themes before acting on them.');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_DISABLED') setAiOff(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function markReviewed() {
    setBusy(true);
    setError(null);
    try {
      const { analysis } = await apiRequest(`/api/admin/ai/suggestion-analysis/${selected.id}/review`, { method: 'POST' });
      setSelected((current) => ({ ...current, reviewed_at: analysis.reviewed_at }));
      await loadList();
      setNotice('Marked as reviewed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stack">
      <h1>Suggestion themes</h1>
      <p className="meta">AI groups suggestions into themes. Themes need human review before anyone acts on them. Suggestions are shown only as paraphrases and counts.</p>

      <form onSubmit={analyze} className="filters" aria-label="Run a theme analysis">
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || aiOff}>{busy ? 'Analyzing…' : 'Analyze suggestions'}</button>
        {aiOff && <span className="meta">AI is turned off on this server.</span>}
      </form>

      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      {analyses && analyses.length > 0 && (
        <label>
          Analysis
          <select value={selected?.id ?? ''} onChange={(e) => open(e.target.value)}>
            {analyses.map((a) => (
              <option key={a.id} value={a.id}>
                {formatDate(a.created_at)} · {a.suggestion_count} suggestions{a.reviewed_at ? ' · reviewed' : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      {analyses && analyses.length === 0 && <p>No analyses yet. Run one above once there are at least three suggestions.</p>}

      {selected && (
        <article className="stack">
          <p className="meta">
            {selected.suggestion_count} suggestions · {selected.model_name} · {formatDate(selected.created_at)}
            {selected.reviewed_at ? ` · Reviewed ${formatDate(selected.reviewed_at)}` : ' · Not yet reviewed'}
          </p>

          <ul className="report-list">
            {selected.themes.map((t, i) => (
              <li key={`${t.theme}-${i}`}>
                <h2>{t.theme} <span className="tag">{t.count} suggestions</span></h2>
                <p>{t.summary}</p>
                {t.paraphrases?.length > 0 && (
                  <ul>
                    {t.paraphrases.map((p, j) => <li key={j} className="meta">{p}</li>)}
                  </ul>
                )}
              </li>
            ))}
          </ul>

          {!selected.reviewed_at && (
            <div>
              <button type="button" disabled={busy} onClick={markReviewed}>Mark as reviewed</button>
            </div>
          )}
        </article>
      )}
    </section>
  );
}
