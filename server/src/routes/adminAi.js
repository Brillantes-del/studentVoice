import { Router } from 'express';
import { adminClient } from '../lib/supabase.js';
import { HttpError } from '../lib/errors.js';
import { isUuid } from '../lib/validation.js';
import { getAiProvider } from '../lib/ai/providers.js';
import { classifyReport, decideAssessment, getStaffReport } from '../lib/ai/classify.js';
import { runSuggestionAnalysis, reviewAnalysis } from '../lib/ai/analysis.js';

const router = Router();
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DECISIONS = ['accepted', 'overridden', 'dismissed'];

const notFound = (what) => new HttpError(404, 'NOT_FOUND', `${what} not found.`);
const invalid = (fields) => new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);

function requireProvider() {
  const provider = getAiProvider();
  if (!provider) {
    throw new HttpError(503, 'AI_DISABLED', 'AI features are turned off. Set AI_PROVIDER to enable them.');
  }
  return provider;
}

router.get('/reports/:id/assessments', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound('Report');

    const { data, error } = await adminClient
      .from('ai_assessments')
      .select('id, suggested_priority, rationale, confidence, human_decision, model_name, created_at, suggested_category:categories!suggested_category_id(name)')
      .eq('report_id', id)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    res.json({ assessments: data });
  } catch (err) {
    next(err);
  }
});

router.post('/classify/:reportId', async (req, res, next) => {
  try {
    const { reportId } = req.params;
    if (!isUuid(reportId)) throw notFound('Report');
    const provider = requireProvider();

    const assessment = await classifyReport({ reportId, actor: req.user, provider });
    res.status(201).json({ assessment });
  } catch (err) {
    next(err);
  }
});

router.post('/assessments/:id/decision', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound('Suggestion');

    const decision = req.body?.decision;
    if (!DECISIONS.includes(decision)) {
      throw invalid({ decision: "Choose 'accepted', 'overridden' or 'dismissed'." });
    }

    const overrideCategoryId = req.body?.category_id || undefined;
    if (overrideCategoryId !== undefined && !isUuid(overrideCategoryId)) {
      throw invalid({ category_id: 'Invalid category.' });
    }

    const { reportId } = await decideAssessment({
      assessmentId: id,
      decision,
      overrideCategoryId,
      overridePriority: req.body?.priority || undefined,
      actor: req.user,
    });
    res.json(await getStaffReport(reportId));
  } catch (err) {
    next(err);
  }
});

const ANALYSIS_LIST_FIELDS = 'id, suggestion_count, date_from, date_to, reviewed_at, created_at';

router.get('/suggestion-analysis', async (req, res, next) => {
  try {
    const { data, error } = await adminClient
      .from('suggestion_analyses')
      .select(ANALYSIS_LIST_FIELDS)
      .order('created_at', { ascending: false })
      .limit(20);
    if (error) throw error;
    res.json({ analyses: data });
  } catch (err) {
    next(err);
  }
});

router.get('/suggestion-analysis/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound('Analysis');

    const { data, error } = await adminClient
      .from('suggestion_analyses')
      .select('id, suggestion_count, date_from, date_to, themes, model_name, prompt_version, reviewed_at, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw notFound('Analysis');
    res.json({ analysis: data });
  } catch (err) {
    next(err);
  }
});

router.post('/suggestion-analysis', async (req, res, next) => {
  try {
    const from = req.body?.from || undefined;
    const to = req.body?.to || undefined;
    const fields = {};
    if (from && !DATE_RE.test(from)) fields.from = 'Use YYYY-MM-DD.';
    if (to && !DATE_RE.test(to)) fields.to = 'Use YYYY-MM-DD.';
    if (Object.keys(fields).length > 0) throw invalid(fields);

    const provider = requireProvider();
    const analysis = await runSuggestionAnalysis({ from, to, actor: req.user, provider });
    res.status(201).json({ analysis });
  } catch (err) {
    next(err);
  }
});

router.post('/suggestion-analysis/:id/review', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isUuid(id)) throw notFound('Analysis');
    const analysis = await reviewAnalysis({ analysisId: id, actor: req.user });
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
});

export default router;
