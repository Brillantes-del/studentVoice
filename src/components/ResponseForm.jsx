import { useState } from 'react';

// Shown only when staff have asked for more information.
// onSubmit(text) must return a promise and throw on failure.
export default function ResponseForm({ onSubmit }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Write a response before sending.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack">
      <label>
        Your response
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={2000}
          aria-describedby="response-help"
        />
      </label>
      <p id="response-help" className="meta">Up to 2000 characters. Staff will review your reply.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send response'}</button>
    </form>
  );
}
