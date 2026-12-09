import { config } from '../../config.js';

// Error for provider failures. The message is safe to log. Provider response bodies are not included.
export class AiError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AiError';
    this.code = code;
  }
}

// Gemini REST adapter. The key is sent in a header, not the URL, so it stays out of logs.
export function createGeminiProvider({ apiKey, model }) {
  return {
    name: 'gemini',
    model,
    async generateJson(systemPrompt, userPrompt) {
      let response;
      try {
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
            }),
            signal: AbortSignal.timeout(20000),
          }
        );
      } catch {
        throw new AiError('NETWORK', 'The AI provider could not be reached.');
      }

      if (!response.ok) {
        throw new AiError('PROVIDER_STATUS', `The AI provider returned status ${response.status}.`);
      }

      const body = await response.json().catch(() => null);
      const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      if (!text.trim()) throw new AiError('EMPTY', 'The AI provider returned no content.');

      try {
        return JSON.parse(text);
      } catch {
        throw new AiError('INVALID_JSON', 'The AI provider returned text that is not JSON.');
      }
    },
  };
}

// Returns null when AI is off, so routes can answer with a clear 503.
export function getAiProvider() {
  if (config.aiProvider === 'gemini') {
    return createGeminiProvider({ apiKey: config.geminiApiKey, model: config.aiModel });
  }
  return null;
}
