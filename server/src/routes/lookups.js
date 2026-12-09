import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Categories and locations for forms. Any signed-in user may read active entries.
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [categories, locations] = await Promise.all([
      adminClient.from('categories').select('id, name').eq('is_active', true).order('sort_order'),
      adminClient.from('campus_locations').select('id, name, building').eq('is_active', true).order('name'),
    ]);
    if (categories.error) throw categories.error;
    if (locations.error) throw locations.error;
    res.json({ categories: categories.data, locations: locations.data });
  } catch (err) {
    next(err);
  }
});

export default router;
