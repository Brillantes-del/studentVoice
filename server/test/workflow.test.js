import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.TRACKING_PEPPER ??= 'test-pepper-0123456789abcdef0123456789';

const { app } = await import('../src/app.js');
const { findTransition, sanitizeSearch, isAssignableStatus } = await import('../src/lib/workflow.js');

const issue = (status) => ({ type: 'issue', status });
const suggestion = (status) => ({ type: 'suggestion', status });

test('admin can start review of a submitted issue', () => {
  assert.ok(findTransition(issue('submitted'), 'under_review', 'admin'));
});

test('students and personnel cannot approve a report', () => {
  assert.equal(findTransition(issue('under_review'), 'approved', 'student'), null);
  assert.equal(findTransition(issue('under_review'), 'approved', 'personnel'), null);
});

test('rejecting and requesting information require a message', () => {
  assert.equal(findTransition(issue('under_review'), 'rejected', 'admin').reason, true);
  assert.equal(findTransition(issue('under_review'), 'needs_information', 'admin').reason, true);
});

test('suggestions cannot be assigned but can be closed after approval', () => {
  assert.equal(findTransition(suggestion('approved'), 'assigned', 'admin'), null);
  assert.ok(findTransition(suggestion('approved'), 'closed', 'admin'));
});

test('issues cannot be closed straight from approval', () => {
  assert.equal(findTransition(issue('approved'), 'closed', 'admin'), null);
});

test('only the assigned personnel role can start and complete work', () => {
  assert.ok(findTransition(issue('assigned'), 'in_progress', 'personnel'));
  assert.equal(findTransition(issue('assigned'), 'in_progress', 'admin'), null);
  const complete = findTransition(issue('in_progress'), 'resolved', 'personnel');
  assert.ok(complete);
  assert.equal(complete.reason, true);
});

test('admins can reopen resolved work and close it', () => {
  assert.ok(findTransition(issue('resolved'), 'in_progress', 'admin'));
  assert.ok(findTransition(issue('resolved'), 'closed', 'admin'));
});

test('impossible jumps are refused', () => {
  assert.equal(findTransition(issue('submitted'), 'resolved', 'admin'), null);
  assert.equal(findTransition(issue('closed'), 'under_review', 'admin'), null);
});

test('in-progress reports can be reassigned, resolved or closed ones cannot', () => {
  assert.equal(isAssignableStatus('approved'), true);
  assert.equal(isAssignableStatus('assigned'), true);
  assert.equal(isAssignableStatus('in_progress'), true);
  assert.equal(isAssignableStatus('resolved'), false);
  assert.equal(isAssignableStatus('closed'), false);
});

test('search text loses wildcard and filter characters', () => {
  assert.equal(sanitizeSearch('fan%_(broken),'), 'fan broken');
  assert.equal(sanitizeSearch('   '), null);
  assert.equal(sanitizeSearch(['array']), null);
});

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

test('admin report routes require authentication', async () => {
  const res = await fetch(`${baseUrl}/api/admin/reports`);
  assert.equal(res.status, 401);
});

test('personnel assignment routes require authentication', async () => {
  const res = await fetch(`${baseUrl}/api/personnel/assignments`);
  assert.equal(res.status, 401);
});

test('notifications require authentication', async () => {
  const res = await fetch(`${baseUrl}/api/notifications`);
  assert.equal(res.status, 401);
});

test('admin transition route requires authentication', async () => {
  const res = await fetch(`${baseUrl}/api/admin/reports/00000000-0000-0000-0000-000000000001/transition`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to_status: 'approved' }),
  });
  assert.equal(res.status, 401);
});
