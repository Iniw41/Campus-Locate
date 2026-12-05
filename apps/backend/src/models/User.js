// Users live in the Supabase `users` table (students, faculty, admins).
// When the school database is connected, sync or replace that table; the rest of the backend only uses these functions.
import { supabase, must } from '../db/supabase.js';

const PUBLIC_COLS = 'id, login_id, email, name, role, program, year_level, office, is_active';
const SAFE_ID = /^[A-Za-z0-9@._+-]{1,100}$/; // student numbers and emails only

export const toPublic = (row) => ({
  id: row.id,
  loginId: row.login_id,
  email: row.email,
  name: row.name,
  role: row.role,
  program: row.program,
  yearLevel: row.year_level,
  office: row.office,
});

// Sign-in accepts the student number / admin email, or the school email.
export async function findByLoginId(loginId) {
  const value = String(loginId || '').trim();
  if (!SAFE_ID.test(value)) return null;
  for (const column of ['login_id', 'email']) {
    const rows = must(await supabase.from('users').select(`${PUBLIC_COLS}, password_hash`).eq(column, value).limit(1));
    if (rows[0]) return { ...toPublic(rows[0]), isActive: rows[0].is_active, passwordHash: rows[0].password_hash };
  }
  return null;
}

export async function findById(id) {
  const rows = must(await supabase.from('users').select(PUBLIC_COLS).eq('id', id).eq('is_active', true).limit(1));
  return rows[0] ? toPublic(rows[0]) : null;
}
