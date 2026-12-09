import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// Set placeholder config before the app loads. Tests never reach Supabase.
process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.TRACKING_PEPPER ??= 'test-pepper-0123456789abcdef0123456789';

const { app } = await import('../src/app.js');
const { requireRole } = await import('../src/middleware/auth.js');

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

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('health endpoint is public', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
});

test('GET /api/me without a token returns 401', async () => {
  const res = await fetch(`${baseUrl}/api/me`);
  const body = await res.json();
  assert.equal(res.status, 401);
  assert.equal(body.error.code, 'UNAUTHENTICATED');
});

test('a Bearer header with no token returns 401', async () => {
  const res = await fetch(`${baseUrl}/api/me`, { headers: { Authorization: 'Bearer ' } });
  assert.equal(res.status, 401);
});

test('admin user list requires authentication', async () => {
  const res = await fetch(`${baseUrl}/api/admin/users`);
  assert.equal(res.status, 401);
});

test('admin role change requires authentication', async () => {
  const res = await fetch(`${baseUrl}/api/admin/users/00000000-0000-0000-0000-000000000001`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  });
  assert.equal(res.status, 401);
});

test('malformed JSON returns a clean 400', async () => {
  const res = await fetch(`${baseUrl}/api/me`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{not json',
  });
  const body = await res.json();
  assert.equal(res.status, 400);
  assert.equal(body.error.code, 'INVALID_JSON');
});

test('unknown routes return 404 JSON', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

test('requireRole blocks a student from an admin-only route', () => {
  let forwarded;
  requireRole('admin')({ user: { role: 'student' } }, {}, (err) => {
    forwarded = err;
  });
  assert.equal(forwarded.status, 403);
  assert.equal(forwarded.code, 'FORBIDDEN');
});

test('requireRole allows a listed role', () => {
  let forwarded = 'not-called';
  requireRole('admin', 'personnel')({ user: { role: 'personnel' } }, {}, (err) => {
    forwarded = err;
  });
  assert.equal(forwarded, undefined);
});

test('requireRole returns 401 when no user is attached', () => {
  let forwarded;
  requireRole('admin')({}, {}, (err) => {
    forwarded = err;
  });
  assert.equal(forwarded.status, 401);
});
