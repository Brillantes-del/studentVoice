import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { writeAudit } from '../lib/audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

const ROLES = ['student', 'admin', 'personnel'];
const STATUSES = ['active', 'suspended'];

// Every admin route requires a signed-in administrator.
router.use(requireAuth, requireRole('admin'));

router.get('/users', async (req, res, next) => {
  try {
    const { data, error } = await adminClient
      .from('profiles')
      .select('id, display_name, school_id, role, account_status, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    res.json({ users: data });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role, account_status: accountStatus } = req.body ?? {};

    const fields = {};
    if (role === undefined && accountStatus === undefined) {
      fields.body = 'Provide role or account_status.';
    }
    if (role !== undefined && !ROLES.includes(role)) {
      fields.role = `Must be one of: ${ROLES.join(', ')}.`;
    }
    if (accountStatus !== undefined && !STATUSES.includes(accountStatus)) {
      fields.account_status = `Must be one of: ${STATUSES.join(', ')}.`;
    }
    if (Object.keys(fields).length > 0) {
      throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);
    }

    if (id === req.user.id) {
      throw new HttpError(409, 'SELF_CHANGE_NOT_ALLOWED', 'Administrators cannot change their own role or status.');
    }

    const { data: before, error: readError } = await adminClient
      .from('profiles')
      .select('role, account_status')
      .eq('id', id)
      .maybeSingle();
    if (readError) throw readError;
    if (!before) throw new HttpError(404, 'NOT_FOUND', 'User not found.');

    const update = {};
    if (role !== undefined) update.role = role;
    if (accountStatus !== undefined) update.account_status = accountStatus;

    const { data: user, error } = await adminClient
      .from('profiles')
      .update(update)
      .eq('id', id)
      .select('id, display_name, school_id, role, account_status')
      .single();
    if (error) throw error;

    // Audit contains only the changed fields, never personal details.
    await writeAudit({
      actorId: req.user.id,
      action: 'user.updated',
      entityType: 'profile',
      entityId: id,
      details: { before, after: update },
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
