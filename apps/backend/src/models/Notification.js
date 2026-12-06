// Notifications. A row is either personal (userId) or a broadcast (audience). Read/dismissed state is per user
// in notification_reads, so a broadcast to every student is one row, not one per student.
import { supabase, must } from '../db/supabase.js';

const LIMIT = 60;
const audienceFor = (role) => (role === 'admin' ? 'all_admins' : 'all_students');

// Creating a notification must never break the action that caused it, so failures are only logged.
async function insert(row) {
  try {
    must(await supabase.from('notifications').insert({ meta: {}, body: '', ...row }));
  } catch (e) {
    console.error('[notifications] could not save notification:', e.message);
  }
}

export const notifyUser = (userId, { type, title, body, meta }) => userId && insert({ user_id: userId, type, title, body, meta });
export const notifyAllAdmins = ({ type, title, body, meta }) => insert({ audience: 'all_admins', type, title, body, meta });
export const notifyAllStudents = ({ type, title, body, meta }) => insert({ audience: 'all_students', type, title, body, meta });

// Rows this user can see (personal + their broadcast group), newest first, without the ones they dismissed.
async function visibleRows(user) {
  const rows = must(
    await supabase
      .from('notifications')
      .select('id, type, title, body, meta, created_at')
      .or(`user_id.eq.${user.id},audience.eq.${audienceFor(user.role)}`)
      .order('created_at', { ascending: false })
      .limit(LIMIT * 2)
  );
  const reads = rows.length
    ? must(await supabase.from('notification_reads').select('notification_id, dismissed_at').eq('user_id', user.id).in('notification_id', rows.map((r) => r.id)))
    : [];
  const state = new Map(reads.map((r) => [r.notification_id, r]));
  return rows.filter((r) => !state.get(r.id)?.dismissed_at).slice(0, LIMIT).map((r) => ({ row: r, read: state.has(r.id) }));
}

export async function listFor(user) {
  return (await visibleRows(user)).map(({ row, read }) => ({
    id: row.id, type: row.type, title: row.title, body: row.body, meta: row.meta, createdAt: row.created_at, read,
  }));
}

const upsertReads = async (user, ids, extra = {}) => {
  if (ids.length === 0) return;
  must(await supabase.from('notification_reads').upsert(ids.map((id) => ({ notification_id: id, user_id: user.id, ...extra })), { onConflict: 'notification_id,user_id' }));
};

export async function markRead(user, id) {
  const visible = await visibleRows(user);
  if (!visible.some(({ row }) => row.id === Number(id))) return false;
  await upsertReads(user, [Number(id)]);
  return true;
}

export async function markAllRead(user) {
  const unread = (await visibleRows(user)).filter((v) => !v.read).map((v) => v.row.id);
  await upsertReads(user, unread);
  return unread.length;
}

export async function clearAll(user) {
  const ids = (await visibleRows(user)).map((v) => v.row.id);
  await upsertReads(user, ids, { dismissed_at: new Date().toISOString() });
  return ids.length;
}
