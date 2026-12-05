// Announcements in Supabase (announcements + announcement_history). Admin-only authoring; visible to every signed-in user.
import { supabase, must } from '../db/supabase.js';
import { addHistory, historyFor } from '../db/history.js';
import { hhmm } from '../db/format.js';

const TABLE = 'announcements';
const HISTORY = 'announcement_history';

const toAnnouncement = (r, history = []) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  date: r.post_date,
  time: hhmm(r.post_time),
  durationMinutes: r.duration_minutes,
  venue: r.venue,
  audienceType: r.audience_type,
  audienceTargets: r.audience_targets,
  image: r.image,
  source: r.source,
  category: r.category,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  history,
});

const toColumns = (f) => ({
  title: f.title,
  description: f.description,
  post_date: f.date,
  post_time: f.time,
  duration_minutes: f.durationMinutes,
  venue: f.venue,
  audience_type: f.audienceType,
  audience_targets: f.audienceTargets,
  image: f.image,
});

async function withHistory(rows) {
  const history = await historyFor(HISTORY, 'announcement_id', rows.map((r) => r.id));
  return rows.map((r) => toAnnouncement(r, history.get(r.id)));
}

export async function getAllAnnouncements() {
  return withHistory(must(await supabase.from(TABLE).select('*').order('id', { ascending: false })));
}

export async function getAnnouncementById(id) {
  const rows = must(await supabase.from(TABLE).select('*').eq('id', id).limit(1));
  return rows[0] ? (await withHistory(rows))[0] : null;
}

export async function createAnnouncement(fields, { source, category, createdBy, creatorName }) {
  const [row] = must(await supabase.from(TABLE).insert({ ...toColumns(fields), source, category, created_by: createdBy }).select());
  await addHistory(HISTORY, 'announcement_id', row.id, 'Announcement posted', creatorName);
  return getAnnouncementById(row.id);
}

export async function updateAnnouncement(id, fields, { source, category }, editorName) {
  const rows = must(await supabase.from(TABLE).update({ ...toColumns(fields), source, category }).eq('id', id).select('id'));
  if (!rows[0]) return null;
  await addHistory(HISTORY, 'announcement_id', id, 'Announcement edited', editorName);
  return getAnnouncementById(id);
}

export async function deleteAnnouncement(id) {
  return must(await supabase.from(TABLE).delete().eq('id', id).select('id')).length > 0;
}
