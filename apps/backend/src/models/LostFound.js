// Lost and Found tickets in Supabase (tables lost_found_tickets + lost_found_history).
import { supabase, must } from '../db/supabase.js';
import { addHistory, historyFor } from '../db/history.js';
import { hhmm } from '../db/format.js';

const TABLE = 'lost_found_tickets';
const HISTORY = 'lost_found_history';

const toTicket = (r, history = []) => ({
  id: r.id,
  firstName: r.first_name,
  lastName: r.last_name,
  name: r.name,
  status: r.status,
  approvalStatus: r.approval_status,
  lastFound: r.last_found,
  date: r.occurred_date,
  time: hhmm(r.occurred_time),
  item: r.item,
  description: r.description,
  image: r.image,
  createdBy: r.created_by,
  createdAt: r.created_at,
  approvedAt: r.approved_at,
  updatedAt: r.updated_at,
  history,
});

async function withHistory(rows) {
  const history = await historyFor(HISTORY, 'ticket_id', rows.map((r) => r.id));
  return rows.map((r) => toTicket(r, history.get(r.id)));
}

// Admin: everything, newest first.
export async function getAllTickets() {
  return withHistory(must(await supabase.from(TABLE).select('*').order('id', { ascending: false })));
}

// Students: approved tickets plus their own submissions (so they can track pending ones).
export async function getVisibleTickets(userId) {
  const rows = must(await supabase.from(TABLE).select('*').or(`approval_status.eq.approved,created_by.eq.${userId}`).order('id', { ascending: false }));
  return withHistory(rows);
}

export async function getTicketById(id) {
  const rows = must(await supabase.from(TABLE).select('*').eq('id', id).limit(1));
  return rows[0] ? (await withHistory(rows))[0] : null;
}

export async function createTicket({ firstName, lastName, name, status, approvalStatus, lastFound, date, time, item, description, image, createdBy }) {
  const fullName = name || (lastName && firstName ? `${lastName}, ${firstName}` : lastName || firstName);
  const [row] = must(
    await supabase.from(TABLE).insert({
      first_name: firstName,
      last_name: lastName,
      name: fullName,
      status: status === 'Found' ? 'Found' : 'Lost',
      approval_status: approvalStatus || 'pending',
      last_found: lastFound,
      occurred_date: date,
      occurred_time: time,
      item,
      description,
      image: image || null,
      created_by: createdBy || null,
      approved_at: approvalStatus === 'approved' ? new Date().toISOString() : null,
    }).select()
  );
  await addHistory(HISTORY, 'ticket_id', row.id, 'Ticket Created', fullName || 'Anonymous');
  return getTicketById(row.id);
}

export async function approveTicket(id, approverName = 'Admin') {
  const rows = must(await supabase.from(TABLE).update({ approval_status: 'approved', approved_at: new Date().toISOString() }).eq('id', id).select('id'));
  if (!rows[0]) return null;
  await addHistory(HISTORY, 'ticket_id', id, 'Approved by Admin', approverName);
  return getTicketById(id);
}

export async function updateTicketStatus(id, newStatus, updaterName = 'Admin') {
  const rows = must(await supabase.from(TABLE).update({ status: newStatus }).eq('id', id).select('id'));
  if (!rows[0]) return null;
  await addHistory(HISTORY, 'ticket_id', id, `Status changed to ${newStatus}`, updaterName);
  return getTicketById(id);
}

export async function deleteTicket(id) {
  const rows = must(await supabase.from(TABLE).delete().eq('id', id).select('id'));
  return rows.length > 0;
}
