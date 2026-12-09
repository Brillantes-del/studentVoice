import { createHash } from 'node:crypto';
import { adminClient } from '../supabase.js';
import { HttpError } from '../errors.js';
import { writeAudit } from '../audit.js';
import { PRIORITIES, getStaffReport } from '../workflow.js';
import { redact } from './redact.js';
import { parseClassification, AiOutputError } from './schemas.js';
import { AiError } from './providers.js';
import { CLASSIFY_SYSTEM, CLASSIFY_PROMPT_VERSION } from './prompts.js';

// Only the fields the model needs. No reporter, no tracking data, no IDs.
export function buildClassifyInput(report) {
  return {
    title: redact(report.title).slice(0, 120),
    description: redact(report.description).slice(0, 2000),
    reporter_category: report.category?.name ?? null,
    location: report.location
      ? [report.location.name, report.location.building].filter(Boolean).join(', ')
      : null,
  };
}

export function hashInput(input) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

// Maps provider failures to user-safe errors. Nothing is stored when this runs.
export function toAiHttpError(err) {
  if (err instanceof AiOutputError) {
    return new HttpError(502, 'AI_OUTPUT_INVALID', 'The AI response could not be used. Set the category and priority manually.');
  }
  if (err instanceof AiError) {
    return new HttpError(502, 'AI_UNAVAILABLE', 'The AI service is unavailable right now. Set the category and priority manually.');
  }
  return err;
}

export async function classifyReport({ reportId, actor, provider }) {
  const { data: report, error } = await adminClient
    .from('reports')
    .select('id, type, status, title, description, category:categories(name), location:campus_locations(name, building)')
    .eq('id', reportId)
    .maybeSingle();
  if (error) throw error;
  if (!report) throw new HttpError(404, 'NOT_FOUND', 'Report not found.');
  if (report.type !== 'issue') throw new HttpError(409, 'INVALID_STATE', 'Only issues can be classified.');
  if (!['submitted', 'under_review'].includes(report.status)) {
    throw new HttpError(409, 'INVALID_STATE', 'Classification is available only before approval.');
  }

  const { data: categories, error: categoryError } = await adminClient
    .from('categories')
    .select('id, name')
    .eq('is_active', true);
  if (categoryError) throw categoryError;

  const input = buildClassifyInput(report);
  let suggestion;
  try {
    const raw = await provider.generateJson(
      CLASSIFY_SYSTEM,
      JSON.stringify({ allowed_categories: categories.map((c) => c.name), report: input })
    );
    suggestion = parseClassification(raw, categories);
  } catch (err) {
    throw toAiHttpError(err);
  }

  const { data: row, error: insertError } = await adminClient
    .from('ai_assessments')
    .insert({
      report_id: reportId,
      suggested_category_id: suggestion.categoryId,
      suggested_priority: suggestion.priority,
      rationale: suggestion.rationale,
      confidence: suggestion.confidence,
      model_name: provider.model,
      prompt_version: CLASSIFY_PROMPT_VERSION,
      input_hash: hashInput(input),
    })
    .select('id, suggested_category_id, suggested_priority, rationale, confidence, human_decision, model_name, created_at')
    .single();
  if (insertError) throw insertError;

  await writeAudit({
    actorId: actor.id,
    action: 'ai.classified',
    entityType: 'report',
    entityId: reportId,
    details: { assessment_id: row.id, model: provider.model },
  });
  return row;
}

// Accepting applies the suggestion. Overriding applies the admin's choice. Dismissing changes nothing.
export async function decideAssessment({ assessmentId, decision, overrideCategoryId, overridePriority, actor }) {
  const { data: assessment, error } = await adminClient
    .from('ai_assessments')
    .select('id, report_id, human_decision, suggested_category_id, suggested_priority')
    .eq('id', assessmentId)
    .maybeSingle();
  if (error) throw error;
  if (!assessment) throw new HttpError(404, 'NOT_FOUND', 'Suggestion not found.');
  if (assessment.human_decision !== 'pending') {
    throw new HttpError(409, 'ALREADY_DECIDED', 'This suggestion has already been decided.');
  }

  let categoryId = null;
  let priority = null;

  if (decision === 'accepted') {
    categoryId = assessment.suggested_category_id;
    priority = assessment.suggested_priority;
  } else if (decision === 'overridden') {
    const fields = {};
    if (overrideCategoryId) {
      const { data: category, error: categoryError } = await adminClient
        .from('categories').select('id').eq('id', overrideCategoryId).eq('is_active', true).maybeSingle();
      if (categoryError) throw categoryError;
      if (category) categoryId = category.id;
      else fields.category_id = 'Choose an active category.';
    }
    if (overridePriority) {
      if (PRIORITIES.includes(overridePriority)) priority = overridePriority;
      else fields.priority = 'Choose low, medium, high or urgent.';
    }
    if (!categoryId && !priority && Object.keys(fields).length === 0) {
      fields.decision = 'Choose a category or priority to override with.';
    }
    if (Object.keys(fields).length > 0) {
      throw new HttpError(422, 'VALIDATION_FAILED', 'One or more fields are invalid.', fields);
    }
  }

  // Apply the report change first. If the decision update then fails, the suggestion stays
  // pending and a retry is harmless.
  const { data: current, error: currentError } = await adminClient
    .from('reports').select('category_id, priority').eq('id', assessment.report_id).maybeSingle();
  if (currentError) throw currentError;

  const update = {};
  if (categoryId && categoryId !== current.category_id) update.category_id = categoryId;
  if (priority && priority !== current.priority) update.priority = priority;

  if (Object.keys(update).length > 0) {
    const { error: updateError } = await adminClient.from('reports').update(update).eq('id', assessment.report_id);
    if (updateError) throw updateError;

    const { error: noteError } = await adminClient.from('report_updates').insert({
      report_id: assessment.report_id,
      author_id: actor.id,
      author_role: actor.role,
      kind: 'note',
      body: `Classification updated by staff (${decision}).`,
      is_public: false,
    });
    if (noteError) throw noteError;
  }

  const { data: marked, error: markError } = await adminClient
    .from('ai_assessments')
    .update({ human_decision: decision, decided_by: actor.id, decided_at: new Date().toISOString() })
    .eq('id', assessmentId)
    .eq('human_decision', 'pending')
    .select('id');
  if (markError) throw markError;
  if (!marked || marked.length === 0) {
    throw new HttpError(409, 'ALREADY_DECIDED', 'This suggestion has already been decided.');
  }

  await writeAudit({
    actorId: actor.id,
    action: 'ai.decision',
    entityType: 'ai_assessment',
    entityId: assessmentId,
    details: {
      decision,
      category_changed: Boolean(update.category_id),
      priority_changed: Boolean(update.priority),
    },
  });

  return { reportId: assessment.report_id };
}

export { getStaffReport };
