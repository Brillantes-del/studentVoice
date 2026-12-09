import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { isUuid, cleanText, validateText } from '../lib/validation.js';
import { OPEN_STATUSES, staleCutoff } from '../lib/dashboard.js';
import {
  applyTransition,
  assignReport,
  setPriority,
  addNote,
  getStaffReport,
  activeAssignees,
  sanitizeSearch,
  STATUSES,
  PRIORITIES,
} from '../lib/workflow.js';

const router = Router();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const LIST_FIELDS =
  'id, type, title, status, priority, privacy_mode, created_at, updated_at, ' +
  'category:categories(name), location:campus_locations(name, building)';

const invalid = (fields) => new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);
const notFound = () => new HttpError(404, 'NOT_FOUND', 'Report not found.');

function optionalText(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const text = cleanText(value);
  if (text.length > 1000) throw invalid({ [field]: 'Must be 1000 characters or fewer.' });
  return text || null;
}

router.get('/', async (req, res, next) => {
  try {
    const { status, type, priority, category_id, location_id, from, to, q } = req.query;

    const fields = {};
    if (status && !STATUSES.includes(status)) fields.status = 'Unknown status.';
    if (type && !['issue', 'suggestion'].includes(type)) fields.type = 'Unknown type.';
    if (priority && !PRIORITIES.includes(priority)) fields.priority = 'Unknown priority.';
    if (category_id && !isUuid(category_id)) fields.category_id = 'Invalid category.';
    if (location_id && !isUuid(location_id)) fields.location_id = 'Invalid location.';
    if (from && !DATE_RE.test(from)) fields.from = 'Use YYYY-MM-DD.';
    if (to && !DATE_RE.test(to)) fields.to = 'Use YYYY-MM-DD.';
    if (req.query.attention && req.query.attention !== 'stale') fields.attention = 'Unknown attention filter.';
    if (Object.keys(fields).length > 0) throw invalid(fields);

    let query = adminClient.from('reports').select(LIST_FIELDS).order('created_at', { ascending: false }).limit(100);
    if (status) query = query.eq('status', status);
    if (type) query = query.eq('type', type);
    if (priority) query = query.eq('priority', priority);
    if (category_id) query = query.eq('category_id', category_id);
    if (location_id) query = query.eq('location_id', location_id);
    if (from) query = query.gte('created_at', `${from}T00:00:00Z`);
    if (to) query = query.lte('created_at', `${to}T23:59:59Z`);
    const search = sanitizeSearch(q);
    if (search) query = query.ilike('title', `%${search}%`);
    if (req.query.attention === 'stale') {
      query = query.in('status', OPEN_STATUSES).lt('updated_at', staleCutoff());
    }

    const { data, error } = await query;
    if (error) throw error;

    const assignees = await activeAssignees(data.map((r) => r.id));
    res.json({ reports: data.map((r) => ({ ...r, assignee: assignees[r.id] ?? null })) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!isUuid(req.params.id)) throw notFound();
    res.json(await getStaffReport(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/transition', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();

    const to = req.body?.to_status;
    if (!STATUSES.includes(to) || to === 'assigned') {
      throw invalid({ to_status: 'Choose a valid status. Use the assignment action to assign a report.' });
    }

    await applyTransition({
      reportId: id,
      to,
      actor: req.user,
      reason: optionalText(req.body?.reason, 'reason'),
    });
    res.json(await getStaffReport(id));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/assignment', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();

    const assigneeId = req.body?.assignee_id;
    if (!isUuid(assigneeId)) throw invalid({ assignee_id: 'Choose a maintenance staff member.' });

    await assignReport({
      reportId: id,
      assigneeId,
      actor: req.user,
      note: optionalText(req.body?.note, 'note'),
    });
    res.json(await getStaffReport(id));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/priority', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();

    const priority = req.body?.priority;
    if (!PRIORITIES.includes(priority)) throw invalid({ priority: 'Choose low, medium, high or urgent.' });

    await setPriority({ reportId: id, priority, actor: req.user });
    res.json(await getStaffReport(id));
  } catch (err) {
    next(err);
  }
});

router.post('/:id/notes', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();

    const text = validateText(req.body?.body, 1, 2000);
    if (!text.ok) throw invalid({ body: 'Must be 1 to 2000 characters.' });

    await addNote({
      reportId: id,
      body: text.value,
      isPublic: req.body?.is_public === true,
      actor: req.user,
    });
    res.json(await getStaffReport(id));
  } catch (err) {
    next(err);
  }
});

export default router;
