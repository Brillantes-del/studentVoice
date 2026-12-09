import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

// Service-role client: bypasses Row Level Security.
// Server-only. Never import this file from frontend code.
export const adminClient = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
