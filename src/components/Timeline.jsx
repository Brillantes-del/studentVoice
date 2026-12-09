import { ROLE_LABELS, STATUS_LABELS, formatDate } from '../lib/labels.js';

export default function Timeline({ updates }) {
  if (updates.length === 0) {
    return <p>No updates yet.</p>;
  }

  return (
    <ol className="timeline">
      {updates.map((update, index) => (
        <li key={`${update.created_at}-${index}`}>
          <p className="meta">
            <time dateTime={update.created_at}>{formatDate(update.created_at)}</time>
            {' · '}
            {update.author_role ? ROLE_LABELS[update.author_role] : 'System'}
          </p>
          {update.to_status && <p><strong>{STATUS_LABELS[update.to_status]}</strong></p>}
          {update.body && <p className="update-body">{update.body}</p>}
        </li>
      ))}
    </ol>
  );
}
