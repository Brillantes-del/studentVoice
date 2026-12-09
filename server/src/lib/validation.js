const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Removes control characters, keeping tab, newline and carriage return.
// oxlint-disable-next-line no-control-regex
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function cleanText(value) {
  return typeof value === 'string' ? value.replace(CONTROL_RE, '').trim() : '';
}

export function validateText(value, min, max) {
  const cleaned = cleanText(value);
  return { ok: cleaned.length >= min && cleaned.length <= max, value: cleaned };
}

// Returns { value } on success or { errors } keyed by field name.
export function validateReportInput(body) {
  const input = body && typeof body === 'object' ? body : {};
  const errors = {};

  const type = input.type;
  if (!['issue', 'suggestion'].includes(type)) {
    errors.type = "Must be 'issue' or 'suggestion'.";
  }

  const privacyMode = input.privacy_mode;
  if (!['identified', 'anonymous'].includes(privacyMode)) {
    errors.privacy_mode = "Must be 'identified' or 'anonymous'.";
  }

  const title = validateText(input.title, 3, 120);
  if (!title.ok) errors.title = 'Must be 3 to 120 characters.';

  const description = validateText(input.description, 10, 2000);
  if (!description.ok) errors.description = 'Must be 10 to 2000 characters.';

  let categoryId = null;
  let locationId = null;

  if (type === 'issue') {
    if (isUuid(input.category_id)) categoryId = input.category_id;
    else errors.category_id = 'Choose a category.';

    if (isUuid(input.location_id)) locationId = input.location_id;
    else errors.location_id = 'Choose a location.';
  } else if (input.location_id !== undefined && input.location_id !== null && input.location_id !== '') {
    // Suggestions may name a location but never a category.
    if (isUuid(input.location_id)) locationId = input.location_id;
    else errors.location_id = 'Choose a valid location.';
  }

  if (Object.keys(errors).length > 0) return { errors };

  return {
    value: {
      type,
      privacyMode,
      title: title.value,
      description: description.value,
      categoryId,
      locationId,
    },
  };
}
