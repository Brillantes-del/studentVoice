import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { OPEN_STATUSES, shapeSummary, staleCutoff } from '../lib/dashboard.js';

const router = Router();

router.get('/summary', async (req, res, next) => {
  try {
    const [statusRes, categoryRes, weeklyRes, resolutionRes, staleRes] = await Promise.all([
      adminClient.rpc('dashboard_status_counts'),
      adminClient.rpc('dashboard_category_counts'),
      adminClient.rpc('dashboard_weekly_volume', { weeks: 12 }),
      adminClient.rpc('dashboard_resolution_stats', { days: 30 }),
      adminClient
        .from('reports')
        .select('id', { count: 'exact', head: true })
        .in('status', OPEN_STATUSES)
        .lt('updated_at', staleCutoff()),
    ]);

    for (const result of [statusRes, categoryRes, weeklyRes, resolutionRes, staleRes]) {
      if (result.error) throw result.error;
    }

    res.json(
      shapeSummary({
        statusRows: statusRes.data,
        categoryRows: categoryRes.data,
        weeklyRows: weeklyRes.data,
        resolution: resolutionRes.data?.[0],
        staleCount: staleRes.count,
      })
    );
  } catch (err) {
    next(err);
  }
});

export default router;
