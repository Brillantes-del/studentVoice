import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { isUuid, validateText } from '../lib/validation.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  applyTransition,
  addNote,
  assertActiveAssignee,
  getAssignedReport,
} from '../lib/workflow.js';

const router = Router();
router.use(requireAuth, requireRole('personnel'));

const notFound = () => new HttpError(404, 'NOT_FOUND', 'Assignment not found.');
const invalid = (fields) => new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);

router.get('/assignments', async (req, res, next) => {
  try {
    const { data: links, error } = await adminClient
      .from('report_assignments')
      .select('report_id')
      .eq('assignee_id', req.user.id)
      .is('released_at', null);
    if (error) throw error;

    const ids = (links ?? []).map((row) => row.report_id);
    if (ids.length === 0) return res.json({ assignments: [] });

    const { data, error: reportError } = await adminClient
      .from('reports')
      .select('id, type, title, status, priority, created_at, category:categories(name), location:campus_locations(name, building)')
      .in('id', ids)
      .in('status', ['assigned', 'in_progress', 'resolved'])
      .order('created_at', { ascending: false });
    if (reportError) throw reportError;

    res.json({ assignments: data });
  } catch (err) {
    next(err);
  }
});

router.get('/assignments/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();
    await assertActiveAssignee(id, req.user.id);
    res.json(await getAssignedReport(id));
  } catch (err) {
    next(err);
  }
});

router.post('/assignments/:id/start', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();
    await assertActiveAssignee(id, req.user.id);
    await applyTransition({ reportId: id, to: 'in_progress', actor: req.user });
    res.json(await getAssignedReport(id));
  } catch (err) {
    next(err);
  }
});

// Completion note stands in for photo evidence until attachments are built.
router.post('/assignments/:id/complete', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();
    await assertActiveAssignee(id, req.user.id);

    const note = validateText(req.body?.note, 10, 2000);
    if (!note.ok) throw invalid({ note: 'Describe the completed work in 10 to 2000 characters.' });

    await applyTransition({ reportId: id, to: 'resolved', actor: req.user, reason: note.value });
    res.json(await getAssignedReport(id));
  } catch (err) {
    next(err);
  }
});

router.post('/assignments/:id/notes', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound();
    await assertActiveAssignee(id, req.user.id);

    const text = validateText(req.body?.body, 1, 2000);
    if (!text.ok) throw invalid({ body: 'Must be 1 to 2000 characters.' });

    await addNote({ reportId: id, body: text.value, isPublic: true, actor: req.user });
    res.json(await getAssignedReport(id));
  } catch (err) {
    next(err);
  }
});

export default router;
