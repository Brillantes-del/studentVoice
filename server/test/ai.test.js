import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'test-service-role-key';
process.env.TRACKING_PEPPER ??= 'test-pepper-0123456789abcdef0123456789';

const { app } = await import('../src/app.js');
const { redact } = await import('../src/lib/ai/redact.js');
const { parseClassification, parseThemes, AiOutputError } = await import('../src/lib/ai/schemas.js');
const { buildClassifyInput, hashInput } = await import('../src/lib/ai/classify.js');
const { getAiProvider } = await import('../src/lib/ai/providers.js');

const CATEGORIES = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Electrical and lighting' },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Water, plumbing and sanitation' },
];

test('redact removes email addresses, links, student-style IDs and phone numbers', () => {
  const out = redact('Email juan.cruz@school.edu.ph or call 0917-123-4567 about ID 2024-00123 at https://example.com/x');
  assert.ok(!out.includes('@'));
  assert.ok(!out.includes('0917'));
  assert.ok(!out.includes('2024-00123'));
  assert.ok(!out.includes('https://'));
  assert.ok(out.includes('[email]') && out.includes('[number]') && out.includes('[id]') && out.includes('[link]'));
});

test('redact leaves ordinary room references alone', () => {
  assert.equal(redact('The fan in Room 204 is loud.'), 'The fan in Room 204 is loud.');
});

test('a valid classification is accepted and matched case-insensitively', () => {
  const result = parseClassification(
    { category: '  electrical AND lighting ', priority: 'High', rationale: 'Grinding fan.', confidence: 0.812 },
    CATEGORIES
  );
  assert.equal(result.categoryId, CATEGORIES[0].id);
  assert.equal(result.priority, 'high');
  assert.equal(result.confidence, 0.81);
});

test('classifications with unknown categories, priorities or confidence are rejected', () => {
  const base = { category: 'Electrical and lighting', priority: 'low', rationale: 'ok', confidence: 0.5 };
  assert.throws(() => parseClassification({ ...base, category: 'Made up' }, CATEGORIES), AiOutputError);
  assert.throws(() => parseClassification({ ...base, priority: 'critical' }, CATEGORIES), AiOutputError);
  assert.throws(() => parseClassification({ ...base, confidence: 1.7 }, CATEGORIES), AiOutputError);
  assert.throws(() => parseClassification('not an object', CATEGORIES), AiOutputError);
});

test('extra fields in a classification are ignored and long rationales are trimmed', () => {
  const result = parseClassification(
    { category: 'Electrical and lighting', priority: 'low', rationale: 'x'.repeat(900), confidence: 0.4, role: 'admin' },
    CATEGORIES
  );
  assert.equal(result.rationale.length, 500);
  assert.equal(result.role, undefined);
});

test('themes drop out-of-range suggestion numbers and count unique items', () => {
  const themes = parseThemes(
    {
      themes: [
        { theme: 'Library hours', summary: 'Later opening.', items: [1, 2, 2, 99, -1], paraphrases: ['Open later.'] },
        { theme: 'Covered walkways', summary: 'Shelter.', items: [7], paraphrases: [] },
      ],
    },
    5
  );
  assert.equal(themes.length, 1);
  assert.equal(themes[0].count, 2);
  assert.deepEqual(themes[0].paraphrases, ['Open later.']);
});

test('themes with no valid items at all are rejected', () => {
  assert.throws(() => parseThemes({ themes: [{ theme: 'A', summary: 'B', items: [50] }] }, 3), AiOutputError);
  assert.throws(() => parseThemes({ themes: [] }, 3), AiOutputError);
});

test('classification input contains only the fields the model needs', () => {
  const input = buildClassifyInput({
    title: 'Leak from john@example.com',
    description: 'Water drips, call 0917 123 4567.',
    category: { name: 'Water, plumbing and sanitation' },
    location: { name: 'Room 204', building: 'Science Building' },
    reporter_id: 'should-never-appear',
    privacy_mode: 'identified',
  });
  assert.deepEqual(Object.keys(input).sort(), ['description', 'location', 'reporter_category', 'title']);
  assert.ok(!JSON.stringify(input).includes('john@example.com'));
  assert.equal(input.location, 'Room 204, Science Building');
});

test('input hashes are deterministic', () => {
  assert.equal(hashInput({ a: 1 }), hashInput({ a: 1 }));
  assert.notEqual(hashInput({ a: 1 }), hashInput({ a: 2 }));
});

test('AI is off unless AI_PROVIDER is set', () => {
  assert.equal(getAiProvider(), null);
});

let server;
let baseUrl;
before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
});
after(() => new Promise((resolve) => server.close(resolve)));

test('AI routes require an administrator', async () => {
  const classify = await fetch(`${baseUrl}/api/admin/ai/classify/00000000-0000-4000-8000-000000000001`, { method: 'POST' });
  assert.equal(classify.status, 401);
  const analysis = await fetch(`${baseUrl}/api/admin/ai/suggestion-analysis`, { method: 'POST' });
  assert.equal(analysis.status, 401);
});
