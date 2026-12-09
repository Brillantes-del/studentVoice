import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.TRACKING_PEPPER ??= 'test-pepper-0123456789abcdef0123456789';

const { app } = await import('../src/app.js');
const { validateReportInput } = await import('../src/lib/validation.js');
const { generateTrackingCode, normalizeTrackingCode, hashTrackingCode } = await import(
  '../src/lib/tracking.js'
);

const CATEGORY = '3f0c8e1a-2b7d-4c55-9a10-6d2e4f8b1a01';
const LOCATION = 'a7d4b9e2-1c3f-4e88-8b6a-0f5d2c9e7b12';

let server;
let baseUrl;
before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});
after(() => new Promise((resolve) => server.close(resolve)));

test('a valid issue passes validation', () => {
  const result = validateReportInput({
    type: 'issue', privacy_mode: 'anonymous', title: 'Broken fan',
    description: 'The fan grinds loudly.', category_id: CATEGORY, location_id: LOCATION,
  });
  assert.ok(result.value);
  assert.equal(result.value.privacyMode, 'anonymous');
});

test('an issue without a category or location is rejected with field errors', () => {
  const result = validateReportInput({
    type: 'issue', privacy_mode: 'identified', title: 'Broken fan', description: 'The fan grinds loudly.',
  });
  assert.ok(result.errors.category_id);
  assert.ok(result.errors.location_id);
});

test('a suggestion ignores any category and allows no location', () => {
  const result = validateReportInput({
    type: 'suggestion', privacy_mode: 'identified', title: 'Longer library hours',
    description: 'Open later during exam weeks.', category_id: CATEGORY,
  });
  assert.equal(result.value.categoryId, null);
  assert.equal(result.value.locationId, null);
});

test('short titles, bad privacy modes and bad types are rejected', () => {
  const result = validateReportInput({
    type: 'complaint', privacy_mode: 'public', title: 'Hi', description: 'Long enough description.',
  });
  assert.ok(result.errors.type);
  assert.ok(result.errors.privacy_mode);
  assert.ok(result.errors.title);
});

test('control characters are stripped from text', () => {
  const result = validateReportInput({
    type: 'suggestion', privacy_mode: 'identified', title: 'Clean\u0000title',
    description: 'Description with\u0007 a bell character.',
  });
  assert.equal(result.value.title, 'Cleantitle');
  assert.equal(result.value.description, 'Description with a bell character.');
});

test('tracking codes have the expected format and are unique', () => {
  const pattern = /^CV-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}(-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{4}){3}$/;
  const codes = new Set();
  for (let i = 0; i < 500; i++) {
    const code = generateTrackingCode();
    assert.match(code, pattern);
    codes.add(code);
  }
  assert.equal(codes.size, 500);
});

test('normalizeTrackingCode accepts casing, spaces and missing dashes', () => {
  assert.equal(normalizeTrackingCode('cv 7kq3m9xh2tvdb6rw'), 'CV-7KQ3-M9XH-2TVD-B6RW');
  assert.equal(normalizeTrackingCode('7KQ3-M9XH-2TVD-B6RW'), 'CV-7KQ3-M9XH-2TVD-B6RW');
});

test('normalizeTrackingCode does not strip a body that starts with CV', () => {
  assert.equal(normalizeTrackingCode('CVABCDEFGHJKMNPQ'), 'CV-CVAB-CDEF-GHJK-MNPQ');
});

test('normalizeTrackingCode rejects look-alike characters and wrong lengths', () => {
  assert.equal(normalizeTrackingCode('CV-0000-0000-0000-0000'), null);  // zeros are excluded
  assert.equal(normalizeTrackingCode('CV-7KQ3-M9XH'), null);            // too short
  assert.equal(normalizeTrackingCode(12345), null);
});

test('tracking hashes are deterministic and differ between codes', () => {
  const a = hashTrackingCode('CV-7KQ3-M9XH-2TVD-B6RW');
  const b = hashTrackingCode('CV-7KQ3-M9XH-2TVD-B6RW');
  const c = hashTrackingCode('CV-7KQ3-M9XH-2TVD-B6RX');
  assert.ok(a.equals(b));
  assert.ok(!a.equals(c));
  assert.equal(a.length, 32);
});

test('creating a report requires authentication', async () => {
  const res = await fetch(`${baseUrl}/api/reports`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  assert.equal(res.status, 401);
});

test('the student report list requires authentication', async () => {
  const res = await fetch(`${baseUrl}/api/reports/mine`);
  assert.equal(res.status, 401);
});

test('lookups require authentication', async () => {
  const res = await fetch(`${baseUrl}/api/lookups`);
  assert.equal(res.status, 401);
});

test('an invalid tracking code gets a generic 404 without a database call', async () => {
  const res = await fetch(`${baseUrl}/api/track/lookup`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'not-a-code' }),
  });
  const body = await res.json();
  assert.equal(res.status, 404);
  assert.equal(body.error.code, 'NOT_FOUND');
});

test('tracking codes are not accepted in the URL', async () => {
  const res = await fetch(`${baseUrl}/api/track/CV-7KQ3-M9XH-2TVD-B6RW`);
  assert.equal(res.status, 404);
});
