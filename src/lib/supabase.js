import { createClient } from '@supabase/supabase-js';

// Browser client: uses only the public URL and publishable key.
// Never put the service-role key in a VITE_ variable.
const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.');
}

export const supabase = createClient(url, publishableKey);
