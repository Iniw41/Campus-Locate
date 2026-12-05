// Events in Supabase (events + event_history). Admin posts are auto-approved; student posts stay 'pending' until approved.
import { supabase, must } from '../db/supabase.js';
import { addHistory, historyFor } from '../db/history.js';
import { hhmm } from '../db/format.js';

const TABLE = 'events';
const HISTORY = 'event_history';

const toEvent = (r, history = []) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  date: r.event_date,
  time: hhmm(r.start_time),
  durationMinutes: r.duration_minutes,
  venue: r.venue,
  audienceType: r.audience_type,
  audienceTargets: r.audience_targets,
  image: r.image,
  eventType: r.event_type,
  organizer: r.organizer,
  approvalStatus: r.approval_status,
  createdBy: r.created_by,
  createdByName: r.created_by_name,
  createdByRole: r.created_by_role,
  reviewedBy: r.reviewed_by,
  reviewedAt: r.reviewed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  history,
});

const toColumns = (f) => ({
  title: f.title,
  description: f.description,
  event_date: f.date,
  start_time: f.time,
  duration_minutes: f.durationMinutes,
  venue: f.venue,
  audience_type: f.audienceType,
  audience_targets: f.audienceTargets,
  image: f.image,
});

async function withHistory(rows) {
  const history = await historyFor(HISTORY, 'event_id', rows.map((r) => r.id));
  return rows.map((r) => toEvent(r, history.get(r.id)));
}

export async function getAllEvents() {
  return withHistory(must(await supabase.from(TABLE).select('*').order('id', { ascending: false })));
}

// Students: approved events plus their own submissions.
export async function getVisibleEvents(userId) {
  const rows = must(await supabase.from(TABLE).select('*').or(`approval_status.eq.approved,created_by.eq.${userId}`).order('id', { ascending: false }));
  return withHistory(rows);
}

export async function getEventById(id) {
  const rows = must(await supabase.from(TABLE).select('*').eq('id', id).limit(1));
  return rows[0] ? (await withHistory(rows))[0] : null;
}

export async function createEvent(fields, { eventType, organizer, approvalStatus, createdBy, creatorName, creatorRole }) {
  const [row] = must(
    await supabase.from(TABLE).insert({
      ...toColumns(fields),
      event_type: eventType,
      organizer,
      approval_status: approvalStatus,
      created_by: createdBy,
      created_by_name: creatorName,
      created_by_role: creatorRole,
    }).select()
  );
  await addHistory(HISTORY, 'event_id', row.id, creatorRole === 'admin' ? 'Event posted' : 'Event submitted for approval', creatorName);
  return getEventById(row.id);
}

export async function updateEvent(id, fields, { eventType, organizer }, editorName) {
  const rows = must(await supabase.from(TABLE).update({ ...toColumns(fields), event_type: eventType, organizer }).eq('id', id).select('id'));
  if (!rows[0]) return null;
  await addHistory(HISTORY, 'event_id', id, 'Event edited', editorName);
  return getEventById(id);
}

export async function setApproval(id, approvalStatus, adminName) {
  const rows = must(
    await supabase.from(TABLE).update({ approval_status: approvalStatus, reviewed_at: new Date().toISOString(), reviewed_by: adminName }).eq('id', id).select('id')
  );
  if (!rows[0]) return null;
  await addHistory(HISTORY, 'event_id', id, approvalStatus === 'approved' ? 'Approved by Admin' : 'Rejected by Admin', adminName);
  return getEventById(id);
}

export async function deleteEvent(id) {
  return must(await supabase.from(TABLE).delete().eq('id', id).select('id')).length > 0;
}
