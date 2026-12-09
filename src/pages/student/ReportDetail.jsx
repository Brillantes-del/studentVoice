import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { apiRequest } from '../../lib/api.js';
import { STATUS_LABELS, TYPE_LABELS, formatDate } from '../../lib/labels.js';
import Timeline from '../../components/Timeline.jsx';
import ResponseForm from '../../components/ResponseForm.jsx';

export default function ReportDetail() {
  const { id } = useParams();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    apiRequest(`/api/reports/mine/${id}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [id]);

  async function sendResponse(text) {
    const result = await apiRequest(`/api/reports/mine/${id}/response`, { method: 'POST', body: { body: text } });
    setData(result);
  }

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p role="status">Loading report…</p>;

  const { report, updates } = data;

  return (
    <article className="stack">
      <p><Link to="/student">← My reports</Link></p>
      {location.state?.created && <p role="status" className="notice">Your report was submitted.</p>}

      <h1>{report.title}</h1>
      <p className="meta">
        {TYPE_LABELS[report.type]} · <span className={`status status-${report.status}`}>{STATUS_LABELS[report.status]}</span>
      </p>
      <p className="meta">
        Submitted {formatDate(report.created_at)}
        {report.category && <> · {report.category}</>}
        {report.location && <> · {report.location.name}{report.location.building ? `, ${report.location.building}` : ''}</>}
      </p>
      <p className="description">{report.description}</p>

      {report.status === 'needs_information' && (
        <section aria-labelledby="respond-heading" className="callout">
          <h2 id="respond-heading">Staff need more information</h2>
          <p>Check the latest update below, then reply.</p>
          <ResponseForm onSubmit={sendResponse} />
        </section>
      )}

      <section aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Updates</h2>
        <Timeline updates={updates} />
      </section>
    </article>
  );
}
