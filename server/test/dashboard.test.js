import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.TRACKING_PEPPER ??= 'test-pepper-0123456789abcdef0123456789';

const { app } = await import('../src/app.js');
const { shapeSummary, staleCutoff, OPEN_STATUSES } = await import('../src/lib/dashboard.js');

test('staleCutoff is seven days before the given time', () => {
  assert.equal(staleCutoff(Date.UTC(2026, 11, 9)), '2026-12-02T00:00:00.000Z');
});

test('open count covers awaiting-action statuses only', () => {
  assert.ok(OPEN_STATUSES.includes('resolved'));
  assert.ok(!OPEN_STATUSES.includes('closed'));
  assert.ok(!OPEN_STATUSES.includes('rejected'));
});

test('shapeSummary zero-fills every status and sums open reports', () => {
  const summary = shapeSummary({
    statusRows: [
      { status: 'submitted', total: '3' },
      { status: 'in_progress', total: '2' },
      { status: 'closed', total: '5' },
    ],
    categoryRows: [],
    weeklyRows: [],
    resolution: null,
    staleCount: 0,
    now: new Date('2026-12-09T00:00:00Z'),
  });
  assert.equal(summary.statuses.length, 9);
  assert.equal(summary.statuses.find((s) => s.status === 'rejected').count, 0);
  assert.equal(summary.kpis.open, 5);
  assert.equal(summary.statuses.find((s) => s.status === 'closed').count, 5);
});

test('shapeSummary converts string numbers and handles missing resolution data', () => {
  const summary = shapeSummary({
    statusRows: [],
    categoryRows: [{ category: 'Water, plumbing and sanitation', total: '7', open_total: '4' }],
    weeklyRows: [{ week_start: '2026-12-07', submitted: '2', resolved: '1' }],
    resolution: { resolved_count: '3', avg_days: '2.5', median_days: '2.0' },
    staleCount: '1',
    now: new Date('2026-12-09T00:00:00Z'),
  });
  assert.deepEqual(summary.categories[0], { category: 'Water, plumbing and sanitation', total: 7, open: 4 });
  assert.deepEqual(summary.weekly[0], { week_start: '2026-12-07', submitted: 2, resolved: 1 });
  assert.equal(summary.kpis.needs_attention, 1);
  assert.equal(summary.kpis.avg_days_to_resolve, 2.5);
  assert.equal(summary.kpis.median_days_to_resolve, 2);

  const empty = shapeSummary({ statusRows: null, resolution: undefined, staleCount: undefined });
  assert.equal(empty.kpis.avg_days_to_resolve, null);
  assert.equal(empty.kpis.open, 0);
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

test('dashboard summary requires an administrator', async () => {
  const res = await fetch(`${baseUrl}/api/admin/dashboard/summary`);
  assert.equal(res.status, 401);
});
