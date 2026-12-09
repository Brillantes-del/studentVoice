import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { isUuid } from '../lib/validation.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const [list, unread] = await Promise.all([
      adminClient
        .from('notifications')
        .select('id, report_id, message, read_at, created_at')
        .eq('recipient_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(50),
      adminClient
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', req.user.id)
        .is('read_at', null),
    ]);
    if (list.error) throw list.error;
    if (unread.error) throw unread.error;
    res.json({ notifications: list.data, unread: unread.count ?? 0 });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/read', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND', 'Notification not found.');

    const { data, error } = await adminClient
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('recipient_id', req.user.id)
      .select('id');
    if (error) throw error;
    if (!data || data.length === 0) throw new HttpError(404, 'NOT_FOUND', 'Notification not found.');

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
