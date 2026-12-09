import { STATUSES } from './workflow.js';

// "Open" means someone still has to act on the report. Rejected and closed are finished.
export const OPEN_STATUSES = [
  'submitted', 'under_review', 'needs_information', 'approved',
  'assigned', 'in_progress', 'resolved',
];
export const STALE_DAYS = 7;

// Open reports with no change for STALE_DAYS need a nudge.
export function staleCutoff(now = Date.now()) {
  return new Date(now - STALE_DAYS * 86400000).toISOString();
}

// Turns raw aggregate rows into the dashboard shape. Pure, so it can be tested without a database.
// Postgres bigint values often arrive as strings, so they are converted here.
export function shapeSummary({ statusRows, categoryRows, weeklyRows, resolution, staleCount, now = new Date() }) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of statusRows ?? []) {
    if (row.status in counts) counts[row.status] = Number(row.total);
  }
  const open = OPEN_STATUSES.reduce((sum, s) => sum + counts[s], 0);

  return {
    generated_at: now.toISOString(),
    kpis: {
      open,
      needs_attention: Number(staleCount ?? 0),
      resolved_30_days: Number(resolution?.resolved_count ?? 0),
      avg_days_to_resolve: resolution?.avg_days == null ? null : Number(resolution.avg_days),
      median_days_to_resolve: resolution?.median_days == null ? null : Number(resolution.median_days),
    },
    statuses: STATUSES.map((s) => ({ status: s, count: counts[s] })),
    categories: (categoryRows ?? []).map((r) => ({
      category: r.category,
      total: Number(r.total),
      open: Number(r.open_total),
    })),
    weekly: (weeklyRows ?? []).map((r) => ({
      week_start: r.week_start,
      submitted: Number(r.submitted),
      resolved: Number(r.resolved),
    })),
  };
}
