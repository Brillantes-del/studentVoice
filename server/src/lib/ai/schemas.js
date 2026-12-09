import { PRIORITIES } from '../workflow.js';

// Thrown when model output does not match the expected shape. Nothing is stored in that case.
export class AiOutputError extends Error {}

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function parseClassification(raw, categories) {
  if (!isPlainObject(raw)) throw new AiOutputError('Classification is not an object.');

  const wanted = typeof raw.category === 'string' ? raw.category.trim().toLowerCase() : '';
  const category = categories.find((c) => c.name.toLowerCase() === wanted);
  if (!category) throw new AiOutputError('Category is not in the allowed list.');

  const priority = typeof raw.priority === 'string' ? raw.priority.trim().toLowerCase() : '';
  if (!PRIORITIES.includes(priority)) throw new AiOutputError('Priority is not allowed.');

  if (typeof raw.rationale !== 'string') throw new AiOutputError('Rationale is missing.');
  const rationale = raw.rationale.trim().slice(0, 500);

  const confidence = raw.confidence;
  if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    throw new AiOutputError('Confidence must be between 0 and 1.');
  }

  return {
    categoryId: category.id,
    priority,
    rationale,
    confidence: Math.round(confidence * 100) / 100,
  };
}

// maxItem: the highest suggestion number that was sent. Numbers outside 1..maxItem are dropped.
export function parseThemes(raw, maxItem) {
  if (!isPlainObject(raw) || !Array.isArray(raw.themes) || raw.themes.length === 0) {
    throw new AiOutputError('Themes are missing.');
  }

  const themes = raw.themes.slice(0, 10).map((item) => {
    if (!isPlainObject(item)) throw new AiOutputError('A theme is not an object.');

    const theme = typeof item.theme === 'string' ? item.theme.trim().slice(0, 80) : '';
    const summary = typeof item.summary === 'string' ? item.summary.trim().slice(0, 300) : '';
    if (!theme || !summary) throw new AiOutputError('A theme is missing its name or summary.');

    const valid = Array.isArray(item.items)
      ? [...new Set(item.items.filter((n) => Number.isInteger(n) && n >= 1 && n <= maxItem))]
      : [];
    if (valid.length === 0) return null;

    const paraphrases = Array.isArray(item.paraphrases)
      ? item.paraphrases
          .filter((p) => typeof p === 'string' && p.trim().length > 0)
          .slice(0, 3)
          .map((p) => p.trim().slice(0, 200))
      : [];

    // The count is computed here, not taken from the model, which cannot count reliably.
    return { theme, summary, count: valid.length, paraphrases };
  });

  const usable = themes.filter(Boolean);
  if (usable.length === 0) throw new AiOutputError('No theme referred to a valid suggestion.');
  return usable;
}
