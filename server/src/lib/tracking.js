import { createHmac, randomInt } from 'node:crypto';
import { config } from '../config.js';

// Excludes look-alike characters (0, O, 1, I, L).
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const BODY_LENGTH = 16; // about 78 bits of entropy

// Format: CV-XXXX-XXXX-XXXX-XXXX. Shown to the student once. Never stored.
export function generateTrackingCode() {
  let body = '';
  for (let i = 0; i < BODY_LENGTH; i++) {
    body += ALPHABET[randomInt(ALPHABET.length)];
  }
  return `CV-${body.match(/.{4}/g).join('-')}`;
}

// Accepts case, spaces, dashes, and an optional CV prefix. Returns null if invalid.
export function normalizeTrackingCode(input) {
  if (typeof input !== 'string') return null;
  let cleaned = input.toUpperCase().replace(/[\s-]/g, '');
  // Only strip the prefix when the input is the prefixed length, because the body can also start with CV.
  if (cleaned.length === BODY_LENGTH + 2 && cleaned.startsWith('CV')) {
    cleaned = cleaned.slice(2);
  }
  const pattern = new RegExp(`^[${ALPHABET}]{${BODY_LENGTH}}$`);
  if (!pattern.test(cleaned)) return null;
  return `CV-${cleaned.match(/.{4}/g).join('-')}`;
}

// HMAC with a server-side pepper. A database leak alone cannot be used to recover codes.
export function hashTrackingCode(normalizedCode) {
  return createHmac('sha256', config.trackingPepper).update(normalizedCode).digest();
}

// PostgREST expects bytea as a hex string prefixed with \x.
export function toByteaHex(buffer) {
  return `\\x${buffer.toString('hex')}`;
}
