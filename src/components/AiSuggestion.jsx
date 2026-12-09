import { useCallback, useEffect, useState } from 'react';
import { apiRequest, ApiError } from '../lib/api.js';
import { PRIORITY_LABELS, formatDate } from '../lib/labels.js';

// Shows the latest AI classification for an issue and the staff decision controls.
// The AI suggestion is advisory. Nothing changes until a staff member acts.
export default function AiSuggestion({ reportId, onChanged }) {
  const [assessments, setAssessments] = useState(null);
  const [lookups, setLookups] = useState({ categories: [] });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [overrideCategory, setOverrideCategory] = useState('');
  const [overridePriority, setOverridePriority] = useState('');
  const [aiOff, setAiOff] = useState(false);

  const load = useCallback(() => {
    return apiRequest(`/api/admin/ai/reports/${reportId}/assessments`)
      .then(({ assessments: list }) => setAssessments(list))
      .catch((err) => setError(err.message));
  }, [reportId]);

  useEffect(() => {
    load();
    apiRequest('/api/lookups').then(setLookups).catch(() => {});
  }, [load]);

  const pending = assessments?.find((a) => a.human_decision === 'pending');

  async function run(label, action) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      await load();
      onChanged?.();
      setNotice(label);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'AI_DISABLED') setAiOff(true);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const classify = () =>
    run('Suggestion ready. Review it below.', () =>
      apiRequest(`/api/admin/ai/classify/${reportId}`, { method: 'POST' })
    );

  const decide = (decision, extra = {}) =>
    run(
      decision === 'accepted' ? 'Suggestion applied' : decision === 'overridden' ? 'Your choice applied' : 'Suggestion dismissed',
      () => apiRequest(`/api/admin/ai/assessments/${pending.id}/decision`, { method: 'POST', body: { decision, ...extra } })
    );

  if (!assessments && !error) return <p role="status">Loading AI suggestion…</p>;

  return (
    <section className="callout stack" aria-labelledby="ai-heading">
      <h2 id="ai-heading">AI suggestion</h2>
      <p className="meta">Suggestions are advisory. Staff make the final decision, and urgent priority is never set automatically.</p>

      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      {!pending && (
        <div className="actions">
          <button type="button" disabled={busy || aiOff} onClick={classify}>
            {busy ? 'Working…' : 'Get AI suggestion'}
          </button>
          {aiOff && <span className="meta">AI is turned off on this server.</span>}
        </div>
      )}

      {pending && (
        <div className="stack">
          {pending.suggested_priority === 'urgent' && (
            <p role="alert" className="banner">
              The AI rated this urgent. Check the report now. If anyone is in danger, contact school authorities or emergency services directly.
            </p>
          )}
          <p>
            <strong>Suggested category:</strong> {pending.suggested_category?.name ?? 'None'}
            {' · '}
            <strong>Suggested priority:</strong> {PRIORITY_LABELS[pending.suggested_priority] ?? 'None'}
          </p>
          <p>{pending.rationale}</p>
          <p className="meta">
            Confidence {Math.round((pending.confidence ?? 0) * 100)}% · {pending.model_name} · {formatDate(pending.created_at)}
          </p>

          <div className="actions">
            <button type="button" disabled={busy} onClick={() => decide('accepted')}>Accept suggestion</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => decide('dismissed')}>Dismiss</button>
          </div>

          <div className="assign-row">
            <label>
              Override category
              <select value={overrideCategory} onChange={(e) => setOverrideCategory(e.target.value)}>
                <option value="">Keep current</option>
                {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>
              Override priority
              <select value={overridePriority} onChange={(e) => setOverridePriority(e.target.value)}>
                <option value="">Keep current</option>
                {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <button
              type="button"
              disabled={busy || (!overrideCategory && !overridePriority)}
              onClick={() =>
                decide('overridden', {
                  ...(overrideCategory && { category_id: overrideCategory }),
                  ...(overridePriority && { priority: overridePriority }),
                })
              }
            >
              Apply my choice
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
