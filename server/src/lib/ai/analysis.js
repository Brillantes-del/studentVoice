import { adminClient } from '../supabase.js';
import { HttpError } from '../errors.js';
import { writeAudit } from '../audit.js';
import { redact } from './redact.js';
import { parseThemes, AiOutputError } from './schemas.js';
import { THEMES_SYSTEM, THEMES_PROMPT_VERSION } from './prompts.js';
import { toAiHttpError } from './classify.js';

const MAX_SUGGESTIONS = 150;
const MIN_SUGGESTIONS = 3;
const ANALYSIS_FIELDS =
  'id, suggestion_count, date_from, date_to, themes, model_name, prompt_version, reviewed_by, reviewed_at, created_at';

export async function runSuggestionAnalysis({ from, to, actor, provider }) {
  let query = adminClient
    .from('reports')
    .select('id, title, description')
    .eq('type', 'suggestion')
    .order('created_at', { ascending: false })
    .limit(MAX_SUGGESTIONS);
  if (from) query = query.gte('created_at', `${from}T00:00:00Z`);
  if (to) query = query.lte('created_at', `${to}T23:59:59Z`);

  const { data, error } = await query;
  if (error) throw error;
  if (data.length < MIN_SUGGESTIONS) {
    throw new HttpError(422, 'VALIDATION_FAILED', 'Not enough suggestions to find themes.', {
      from: `Need at least ${MIN_SUGGESTIONS} suggestions in this range.`,
    });
  }

  // Suggestions are numbered for the model. The reply refers to numbers, never to IDs or names.
  const items = data.map((row, index) => ({
    n: index + 1,
    text: redact(`${row.title}. ${row.description}`).slice(0, 500),
  }));

  let themes;
  try {
    const raw = await provider.generateJson(THEMES_SYSTEM, JSON.stringify({ suggestions: items }));
    themes = parseThemes(raw, items.length);
  } catch (err) {
    throw toAiHttpError(err);
  }

  const { data: row, error: insertError } = await adminClient
    .from('suggestion_analyses')
    .insert({
      requested_by: actor.id,
      suggestion_count: items.length,
      date_from: from ?? null,
      date_to: to ?? null,
      themes,
      model_name: provider.model,
      prompt_version: THEMES_PROMPT_VERSION,
    })
    .select(ANALYSIS_FIELDS)
    .single();
  if (insertError) throw insertError;

  await writeAudit({
    actorId: actor.id,
    action: 'ai.theme_analysis',
    entityType: 'suggestion_analysis',
    entityId: row.id,
    details: { suggestion_count: items.length, theme_count: themes.length },
  });
  return row;
}

export async function reviewAnalysis({ analysisId, actor }) {
  const { data, error } = await adminClient
    .from('suggestion_analyses')
    .update({ reviewed_by: actor.id, reviewed_at: new Date().toISOString() })
    .eq('id', analysisId)
    .select(ANALYSIS_FIELDS)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'NOT_FOUND', 'Analysis not found.');

  await writeAudit({
    actorId: actor.id,
    action: 'ai.theme_reviewed',
    entityType: 'suggestion_analysis',
    entityId: analysisId,
    details: {},
  });
  return data;
}

export { AiOutputError };
