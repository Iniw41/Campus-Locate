// Audit trail helpers shared by Lost & Found, Events, Announcements and Consultations.
// Each of those has its own *_history table: (parent id, action, actor_name, created_at).
import { supabase, must } from './supabase.js';
import { historyOf } from './format.js';

export async function addHistory(table, fk, parentId, action, actorName) {
  must(await supabase.from(table).insert({ [fk]: parentId, action, actor_name: actorName || 'Admin' }));
}

// Returns Map(parentId -> [{ action, name, date, time }]) for the given parents in one query.
export async function historyFor(table, fk, ids) {
  const map = new Map(ids.map((id) => [id, []]));
  if (ids.length === 0) return map;
  const rows = must(await supabase.from(table).select(`${fk}, action, actor_name, created_at`).in(fk, ids));
  const grouped = new Map();
  for (const r of rows) {
    if (!grouped.has(r[fk])) grouped.set(r[fk], []);
    grouped.get(r[fk]).push(r);
  }
  for (const [id, list] of grouped) map.set(id, historyOf(list));
  return map;
}
