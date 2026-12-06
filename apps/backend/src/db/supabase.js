// One Supabase client for the whole backend. It uses the service_role key, which bypasses Row Level Security,
// so it must only ever run on the server. Access control lives in the Express middleware and controllers.
import { createClient } from '@supabase/supabase-js';
import { config } from '../config/index.js';

if (!config.supabaseUrl || !config.supabaseServiceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy apps/backend/.env.example to .env and fill them in.');
  process.exit(1);
}

export const supabase = createClient(config.supabaseUrl, config.supabaseServiceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const httpError = (status, message) => Object.assign(new Error(message), { status });

// Unwraps a Supabase result: returns data, or throws an Error the errorHandler can turn into a response.
// `conflictMessage` is used when Postgres reports a unique-constraint violation (code 23505).
export function must({ data, error }, conflictMessage) {
  if (!error) return data;
  if (error.code === '23505') throw httpError(409, conflictMessage || 'That record already exists.');
  if (error.code === '23503') throw httpError(400, 'That record points to something that does not exist.');
  console.error('[supabase]', error.code, error.message);
  throw httpError(500, 'Database error. Please try again.');
}
