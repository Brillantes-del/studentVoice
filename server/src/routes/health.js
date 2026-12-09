import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';

const router = Router();

// Liveness: the process is running. No database call.
router.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'campusvoice-api', time: new Date().toISOString() });
});

// Readiness: confirms the API can query the database. Remove or protect before production.
router.get('/health/db', async (req, res) => {
  const { error } = await adminClient.from('profiles').select('id', { count: 'exact', head: true });
  if (error) {
    return res.status(503).json({
      status: 'error',
      database: 'unavailable',
      hint: 'Check SUPABASE_URL, the service-role key, and that docs/schema.sql has been run.',
      code: error.code ?? null,
    });
  }
  res.json({ status: 'ok', database: 'reachable' });
});

export default router;
