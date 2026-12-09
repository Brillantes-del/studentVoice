import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { apiRequest, ApiError } from '../../lib/api.js';

const INITIAL = {
  type: 'issue',
  privacy_mode: 'identified',
  title: '',
  description: '',
  category_id: '',
  location_id: '',
};

export default function NewReport() {
  const navigate = useNavigate();
  const [lookups, setLookups] = useState(null);
  const [form, setForm] = useState(INITIAL);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);
  const [codeSaved, setCodeSaved] = useState(false);

  useEffect(() => {
    apiRequest('/api/lookups')
      .then(setLookups)
      .catch((err) => setFormError(`Could not load categories and locations. ${err.message}`));
  }, []);

  const isIssue = form.type === 'issue';

  function update(name) {
    return (event) => setForm((current) => ({ ...current, [name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const payload = {
      type: form.type,
      privacy_mode: form.privacy_mode,
      title: form.title,
      description: form.description,
      ...(isIssue && { category_id: form.category_id, location_id: form.location_id }),
      ...(!isIssue && form.location_id && { location_id: form.location_id }),
    };

    try {
      const result = await apiRequest('/api/reports', { method: 'POST', body: payload });
      if (result.tracking_code) {
        setCreated(result);
      } else {
        navigate(`/student/reports/${result.report.id}`, { state: { created: true } });
      }
    } catch (err) {
      if (err instanceof ApiError && err.fields) setFieldErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (created) {
    return (
      <section className="stack">
        <h1>Report received</h1>
        <p>
          Your report is saved, but it is not linked to your account. Staff cannot see who sent it.
          Use the code below to check its progress on the tracking page.
        </p>
        <p className="code" aria-label="Tracking code">{created.tracking_code}</p>
        <p role="alert" className="notice">
          This code is shown once. If you lose it, you cannot track this report. Copy it now.
        </p>
        <label className="checkbox">
          <input type="checkbox" checked={codeSaved} onChange={(e) => setCodeSaved(e.target.checked)} />
          I have saved this code somewhere safe.
        </label>
        <div>
          <button type="button" disabled={!codeSaved} onClick={() => navigate('/track')}>
            Go to the tracking page
          </button>
        </div>
      </section>
    );
  }

  if (!lookups && !formError) return <p role="status">Loading form…</p>;

  return (
    <section>
      <h1>Submit a report</h1>
      <form onSubmit={handleSubmit} className="stack" noValidate>
        <fieldset>
          <legend>What is this about?</legend>
          <label className="radio">
            <input type="radio" name="type" value="issue" checked={form.type === 'issue'} onChange={update('type')} />
            A problem to fix (facility, equipment, safety)
          </label>
          <label className="radio">
            <input type="radio" name="type" value="suggestion" checked={form.type === 'suggestion'} onChange={update('type')} />
            An idea to improve the school
          </label>
        </fieldset>

        <fieldset>
          <legend>Who should see your name?</legend>
          <label className="radio">
            <input type="radio" name="privacy_mode" value="identified" checked={form.privacy_mode === 'identified'} onChange={update('privacy_mode')} />
            Identified: linked to my account, so staff can follow up and I can track it in My reports.
          </label>
          <label className="radio">
            <input type="radio" name="privacy_mode" value="anonymous" checked={form.privacy_mode === 'anonymous'} onChange={update('privacy_mode')} />
            Anonymous to school staff: staff will not see my name. You get a tracking code, shown once.
          </label>
          <p className="meta">
            Anonymous means hidden from school report viewers. The platform still keeps security logs, and the law may require disclosure in some cases. <Link to="/privacy">Read the privacy notice</Link>.
          </p>
        </fieldset>

        {isIssue && lookups && (
          <>
            <label>
              Category
              <select name="category_id" value={form.category_id} onChange={update('category_id')} required aria-invalid={Boolean(fieldErrors.category_id)} aria-describedby={fieldErrors.category_id ? 'category-error' : undefined}>
                <option value="">Choose a category</option>
                {lookups.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {fieldErrors.category_id && <span id="category-error" className="error">{fieldErrors.category_id}</span>}
            </label>
          </>
        )}

        {lookups && (
          <label>
            {isIssue ? 'Location' : 'Location (optional)'}
            <select name="location_id" value={form.location_id} onChange={update('location_id')} aria-invalid={Boolean(fieldErrors.location_id)} aria-describedby={fieldErrors.location_id ? 'location-error' : undefined}>
              <option value="">{isIssue ? 'Choose a location' : 'No specific location'}</option>
              {lookups.locations.map((l) => (
                <option key={l.id} value={l.id}>{l.building ? `${l.name}, ${l.building}` : l.name}</option>
              ))}
            </select>
            {fieldErrors.location_id && <span id="location-error" className="error">{fieldErrors.location_id}</span>}
          </label>
        )}

        <label>
          Title
          <input name="title" value={form.title} onChange={update('title')} maxLength={120} required aria-invalid={Boolean(fieldErrors.title)} aria-describedby={fieldErrors.title ? 'title-error' : undefined} />
          {fieldErrors.title && <span id="title-error" className="error">{fieldErrors.title}</span>}
        </label>

        <label>
          Description
          <textarea name="description" value={form.description} onChange={update('description')} rows={6} maxLength={2000} required aria-invalid={Boolean(fieldErrors.description)} aria-describedby="description-help description-error" />
          <span id="description-help" className="meta">{form.description.length} of 2000 characters. Say what happened, where, and how it affects students.</span>
          {fieldErrors.description && <span id="description-error" className="error">{fieldErrors.description}</span>}
        </label>

        {formError && <p role="alert" className="error">{formError}</p>}

        <button type="submit" disabled={submitting || !lookups}>
          {submitting ? 'Submitting…' : 'Submit report'}
        </button>
      </form>
    </section>
  );
}
