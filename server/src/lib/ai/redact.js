// Removes obvious identifiers before text leaves the server. This does not detect personal names.
// Prompts also tell the model not to repeat names, but that is not a guarantee.
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;
const STUDENT_ID_RE = /\b\d{4}-\d{4,6}\b|\b\d{7,}\b/g;
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;

export function redact(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(EMAIL_RE, '[email]')
    .replace(URL_RE, '[link]')
    .replace(STUDENT_ID_RE, '[id]')
    .replace(PHONE_RE, '[number]');
}
