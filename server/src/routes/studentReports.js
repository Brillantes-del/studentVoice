import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isUuid, validateReportInput, validateText } from '../lib/validation.js';
import {
  generateTrackingCode,
  normalizeTrackingCode,
  hashTrackingCode,
  toByteaHex,
} from '../lib/tracking.js';
import {
  fetchStudentReport,
  fetchPublicUpdates,
  recordStudentResponse,
  toStudentReport,
} from '../lib/reportQueries.js';

const router = Router();
const studentOnly = [requireAuth, requireRole('student')];

// Limits per user, not per IP, so students on one campus network are not blocked together.
const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: {
    error: { code: 'RATE_LIMITED', message: 'You have submitted many reports recently. Please wait before submitting again.' },
  },
});

async function assertLookupsActive({ categoryId, locationId }) {
  const fields = {};
  if (categoryId) {
    const { data, error } = await adminClient
      .from('categories').select('id').eq('id', categoryId).eq('is_active', true).maybeSingle();
    if (error) throw error;
    if (!data) fields.category_id = 'Choose an active category.';
  }
  if (locationId) {
    const { data, error } = await adminClient
      .from('campus_locations').select('id').eq('id', locationId).eq('is_active', true).maybeSingle();
    if (error) throw error;
    if (!data) fields.location_id = 'Choose an active location.';
  }
  if (Object.keys(fields).length > 0) {
    throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);
  }
}

// Returns the report only if this student is its identified reporter. Otherwise 404,
// so the endpoint does not reveal whether someone else's report exists.
async function assertOwnedReport(reportId, userId) {
  const { data: link, error } = await adminClient
    .from('report_reporters')
    .select('report_id')
    .eq('report_id', reportId)
    .eq('reporter_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!link) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');

  const report = await fetchStudentReport(reportId);
  if (!report) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');
  return report;
}

router.post('/', ...studentOnly, createLimiter, async (req, res, next) => {
  try {
    const { value, errors } = validateReportInput(req.body);
    if (errors) throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', errors);
    await assertLookupsActive(value);

    const isAnonymous = value.privacyMode === 'anonymous';
    const { data: row, error } = await adminClient
      .from('reports')
      .insert({
        type: value.type,
        title: value.title,
        description: value.description,
        category_id: value.categoryId,
        location_id: value.locationId,
        privacy_mode: value.privacyMode,
        status: 'submitted',
      })
      .select('id')
      .single();
    if (error) throw error;

    let trackingCode = null;
    try {
      if (isAnonymous) {
        // Anonymous: no reporter link is written. Only the hash of the code is stored.
        trackingCode = generateTrackingCode();
        const { error: trackError } = await adminClient.from('anonymous_tracking').insert({
          report_id: row.id,
          tracking_hash: toByteaHex(hashTrackingCode(normalizeTrackingCode(trackingCode))),
        });
        if (trackError) throw trackError;
      } else {
        const { error: linkError } = await adminClient
          .from('report_reporters')
          .insert({ report_id: row.id, reporter_id: req.user.id });
        if (linkError) throw linkError;
      }
    } catch (linkErr) {
      // No transactions over the REST client, so remove the report if its link failed.
      await adminClient.from('reports').delete().eq('id', row.id);
      throw linkErr;
    }

    const report = await fetchStudentReport(row.id);
    res.status(201).json({
      report,
      tracking_code: trackingCode,
      tracking_notice: trackingCode
        ? 'Save this code now. It is shown once and cannot be recovered.'
        : null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', ...studentOnly, async (req, res, next) => {
  try {
    const { data: links, error } = await adminClient
      .from('report_reporters')
      .select('report_id')
      .eq('reporter_id', req.user.id);
    if (error) throw error;

    const ids = (links ?? []).map((row) => row.report_id);
    if (ids.length === 0) return res.json({ reports: [] });

    const { data: rows, error: reportError } = await adminClient
      .from('reports')
      .select('id, type, title, description, status, privacy_mode, created_at, updated_at, category:categories(name), location:campus_locations(name, building)')
      .in('id', ids)
      .order('created_at', { ascending: false });
    if (reportError) throw reportError;

    res.json({ reports: rows.map(toStudentReport) });
  } catch (err) {
    next(err);
  }
});

router.get('/mine/:id', ...studentOnly, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');

    const report = await assertOwnedReport(id, req.user.id);
    const updates = await fetchPublicUpdates(id);
    res.json({ report, updates });
  } catch (err) {
    next(err);
  }
});

router.post('/mine/:id/response', ...studentOnly, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');

    const text = validateText(req.body?.body, 1, 2000);
    if (!text.ok) {
      throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', {
        body: 'Must be 1 to 2000 characters.',
      });
    }

    const report = await assertOwnedReport(id, req.user.id);
    if (report.status !== 'needs_information') {
      throw new HttpError(409, 'INVALID_STATE', 'This report is not waiting for a response.');
    }

    await recordStudentResponse(id, text.value);
    res.status(201).json({
      report: await fetchStudentReport(id),
      updates: await fetchPublicUpdates(id),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
