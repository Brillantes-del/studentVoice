import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { validateText } from '../lib/validation.js';
import { normalizeTrackingCode, hashTrackingCode, toByteaHex } from '../lib/tracking.js';
import {
  fetchStudentReport,
  fetchPublicUpdates,
  recordStudentResponse,
} from '../lib/reportQueries.js';

const router = Router();

// Counts failed attempts only, so a brute-force guesser is slowed down.
const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again in a few minutes.' },
  },
});

const NOT_FOUND = () =>
  new HttpError(404, 'NOT_FOUND', 'No report matches that tracking code. Check the code and try again.');

// The code arrives in the request body, never in the URL.
async function findReportIdByCode(rawCode) {
  const code = normalizeTrackingCode(rawCode);
  if (!code) return null;

  const { data, error } = await adminClient
    .from('anonymous_tracking')
    .select('report_id')
    .eq('tracking_hash', toByteaHex(hashTrackingCode(code)))
    .maybeSingle();
  if (error) throw error;
  return data?.report_id ?? null;
}

router.use(trackLimiter);

router.post('/lookup', async (req, res, next) => {
  try {
    const reportId = await findReportIdByCode(req.body?.code);
    if (!reportId) throw NOT_FOUND();

    const report = await fetchStudentReport(reportId);
    if (!report) throw NOT_FOUND();

    res.json({ report, updates: await fetchPublicUpdates(reportId) });
  } catch (err) {
    next(err);
  }
});

router.post('/response', async (req, res, next) => {
  try {
    const reportId = await findReportIdByCode(req.body?.code);
    if (!reportId) throw NOT_FOUND();

    const text = validateText(req.body?.body, 1, 2000);
    if (!text.ok) {
      throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', {
        body: 'Must be 1 to 2000 characters.',
      });
    }

    const report = await fetchStudentReport(reportId);
    if (!report) throw NOT_FOUND();
    if (report.status !== 'needs_information') {
      throw new HttpError(409, 'INVALID_STATE', 'This report is not waiting for a response.');
    }

    await recordStudentResponse(reportId, text.value);
    res.status(201).json({
      report: await fetchStudentReport(reportId),
      updates: await fetchPublicUpdates(reportId),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
