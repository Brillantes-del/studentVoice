import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { writeAudit } from '../lib/audit.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import adminReportsRouter from './adminReports.js';
import adminDashboardRouter from './adminDashboard.js';
import adminAiRouter from './adminAi.js';

const router = Router();

const ROLES = ['student', 'admin', 'personnel'];
const STATUSES_ACCOUNT = ['active', 'suspended'];

// Every admin route requires a signed-in administrator.
router.use(requireAuth, requireRole('admin'));
router.use('/reports', adminReportsRouter);
router.use('/dashboard', adminDashboardRouter);
router.use('/ai', adminAiRouter);

router.get('/personnel', async (req, res, next) => {
  try {
    const { data, error } = await adminClient
      .from('profiles')
      .select('id, display_name, school_id')
      .eq('role', 'personnel')
      .eq('account_status', 'active')
      .order('display_name');
    if (error) throw error;
    res.json({ people: data });
  } catch (err) {
    next(err);
  }
});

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
    if (accountStatus !== undefined && !STATUSES_ACCOUNT.includes(accountStatus)) {
      fields.account_status = `Must be one of: ${STATUSES_ACCOUNT.join(', ')}.`;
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

    const removingRole = role !== undefined && role !== before.role;
    const suspending = accountStatus === 'suspended';

    // Never leave the system without an active administrator.
    if (before.role === 'admin' && ((removingRole && role !== 'admin') || suspending)) {
      const { count, error: countError } = await adminClient
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
        .eq('account_status', 'active')
        .neq('id', id);
      if (countError) throw countError;
      if (!count) {
        throw new HttpError(409, 'LAST_ADMIN', 'At least one active administrator must remain.');
      }
    }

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

    // Staff who lose the personnel role or are suspended lose their open assignments.
    // Their reports stay in place and need reassigning.
    let releasedReportIds = [];
    if (before.role === 'personnel' && (removingRole || suspending)) {
      const { data: released, error: releaseError } = await adminClient
        .from('report_assignments')
        .update({ released_at: new Date().toISOString() })
        .eq('assignee_id', id)
        .is('released_at', null)
        .select('report_id');
      if (releaseError) throw releaseError;
      releasedReportIds = (released ?? []).map((r) => r.report_id);
    }

    // Audit holds only the changed fields and report IDs, never personal details.
    await writeAudit({
      actorId: req.user.id,
      action: 'user.updated',
      entityType: 'profile',
      entityId: id,
      details: { before, after: update, released_report_ids: releasedReportIds },
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

export default router;
