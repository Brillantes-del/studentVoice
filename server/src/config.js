import 'dotenv/config';

const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'TRACKING_PEPPER'];
const missing = required.filter((name) => !process.env[name]);

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}. ` +
      'Copy server/.env.example to server/.env and fill in the values.'
  );
}
if (process.env.TRACKING_PEPPER.length < 32) {
  throw new Error('TRACKING_PEPPER must be at least 32 characters. Generate one with: openssl rand -hex 32');
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Set to true behind a proxy (such as Render) so rate limits see the real client IP.
  trustProxy: process.env.TRUST_PROXY === 'true',
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  trackingPepper: process.env.TRACKING_PEPPER,
};
