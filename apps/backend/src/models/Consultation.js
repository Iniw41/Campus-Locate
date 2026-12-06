// Consultation requests in Supabase (consultations + consultation_history, offices and slots are lookup tables).
// Rules ported from the old frontend store: first booking in line goes first, only one confirmed booking per slot,
// and the database also enforces that with a unique index, so two admins can't double-book at the same moment.
import { supabase, must, httpError } from '../db/supabase.js';
import { addHistory, historyFor } from '../db/history.js';
import { hhmm } from '../db/format.js';

const TABLE = 'consultations';
const HISTORY = 'consultation_history';
const SELECT = '*, office:consultation_offices(name, location), student:users!student_id(login_id, name)';
const ACTIVE = ['pending', 'confirmed'];

const toConsultation = (r, history = []) => ({
  id: r.id,
  officeId: r.office_id,
  officeName: r.office?.name,
  officeLocation: r.office?.location,
  date: r.consult_date,
  time: hhmm(r.slot_time),
  reasonCategory: r.reason_category,
  concern: r.concern,
  departmentDetail: r.department_detail,
  studentId: r.student_id,
  studentLoginId: r.student?.login_id,
  studentName: r.student?.name,
  status: r.status,
  adminNote: r.admin_note,
  bookedAt: r.booked_at,
  reviewedBy: r.reviewed_by,
  reviewedAt: r.reviewed_at,
  history,
});

async function withHistory(rows) {
  const history = await historyFor(HISTORY, 'consultation_id', rows.map((r) => r.id));
  return rows.map((r) => toConsultation(r, history.get(r.id)));
}

/* ---------- lookups ---------- */
export async function getOfficesAndSlots() {
  const offices = must(await supabase.from('consultation_offices').select('*').order('id'));
  const slots = must(await supabase.from('consultation_slots').select('*').order('slot_time'));
  return {
    offices: offices.map((o) => ({ id: o.id, name: o.name, shortName: o.short_name, location: o.location, hours: o.hours, purpose: o.purpose, reasons: o.reasons })),
    slots: slots.map((s) => ({ time: hhmm(s.slot_time), label: s.label })),
  };
}

export async function getOffice(id) {
  const rows = must(await supabase.from('consultation_offices').select('*').eq('id', id).limit(1));
  return rows[0] || null;
}

export async function slotExists(time) {
  return must(await supabase.from('consultation_slots').select('slot_time').eq('slot_time', time).limit(1)).length > 0;
}

/* ---------- reads ---------- */
export async function getConsultationById(id) {
  const rows = must(await supabase.from(TABLE).select(SELECT).eq('id', id).limit(1));
  return rows[0] ? (await withHistory(rows))[0] : null;
}

export async function getStudentConsultations(studentId) {
  const rows = must(await supabase.from(TABLE).select(SELECT).eq('student_id', studentId).order('booked_at', { ascending: false }));
  return withHistory(rows);
}

// Which slots are free/pending/booked for one office on one day (what the booking screen needs).
export async function getSlotAvailability(officeId, date, viewerId) {
  const { slots } = await getOfficesAndSlots();
  const rows = must(
    await supabase.from(TABLE).select('id, slot_time, status, student_id, booked_at').eq('office_id', officeId).eq('consult_date', date).not('status', 'in', '(declined,cancelled)')
  );
  return slots.map(({ time, label }) => {
    const here = rows.filter((c) => hhmm(c.slot_time) === time).sort((a, b) => new Date(a.booked_at) - new Date(b.booked_at));
    const confirmed = here.find((c) => c.status === 'confirmed' || c.status === 'completed');
    const pending = here.filter((c) => c.status === 'pending');
    const mine = here.find((c) => c.student_id === viewerId);
    return {
      time, label,
      slotStatus: confirmed ? 'booked' : pending.length ? 'pending' : 'available',
      pendingCount: pending.length,
      confirmedCount: confirmed ? 1 : 0,
      myBookingId: mine?.id || null,
      myBookingStatus: mine?.status || null,
      firstBookedAt: pending[0]?.booked_at || confirmed?.booked_at || null,
    };
  });
}

// Admin list, newest first, with each active request's place in line for its slot.
export async function getAdminConsultationsWithQueue() {
  const all = await withHistory(must(await supabase.from(TABLE).select(SELECT).order('booked_at', { ascending: false })));
  const bySlot = new Map();
  for (const c of all) {
    if (!ACTIVE.includes(c.status)) continue;
    const key = `${c.officeId}|${c.date}|${c.time}`;
    if (!bySlot.has(key)) bySlot.set(key, []);
    bySlot.get(key).push(c);
  }
  const info = new Map();
  for (const group of bySlot.values()) {
    group.sort((a, b) => new Date(a.bookedAt) - new Date(b.bookedAt));
    const hasConfirmed = group.some((g) => g.status === 'confirmed');
    group.forEach((g, i) => info.set(g.id, { queuePosition: i + 1, slotCompetingCount: group.length, slotHasConfirmed: hasConfirmed }));
  }
  return all.map((c) => ({ ...c, queuePosition: null, slotCompetingCount: 0, slotHasConfirmed: false, ...info.get(c.id) }));
}

/* ---------- writes ---------- */
export async function createConsultation({ officeId, date, time, reasonCategory, concern, departmentDetail, student }) {
  const taken = must(
    await supabase.from(TABLE).select('id').eq('office_id', officeId).eq('consult_date', date).eq('slot_time', time).in('status', ['confirmed', 'completed']).limit(1)
  );
  if (taken[0]) throw httpError(409, 'This schedule is already booked and confirmed. Please pick another available time.');

  const [row] = must(
    await supabase.from(TABLE).insert({
      office_id: officeId, consult_date: date, slot_time: time,
      reason_category: reasonCategory, concern, department_detail: departmentDetail || '',
      student_id: student.id,
    }).select('id'),
    'You already have an active request for this office and time slot.'
  );
  await addHistory(HISTORY, 'consultation_id', row.id, 'Consultation Requested', student.name);
  return getConsultationById(row.id);
}

export async function cancelByStudent(id, student) {
  const record = await getConsultationById(id);
  if (!record || record.studentId !== student.id) throw httpError(404, 'Consultation request not found.');
  if (!ACTIVE.includes(record.status)) throw httpError(400, 'Only pending or confirmed consultations can be cancelled.');
  must(await supabase.from(TABLE).update({ status: 'cancelled', reviewed_at: new Date().toISOString() }).eq('id', id));
  await addHistory(HISTORY, 'consultation_id', id, 'Cancelled by Student', student.name);
  return getConsultationById(id);
}

const STATUS_LABELS = {
  confirmed: 'Confirmed by Staff',
  completed: 'Marked Completed',
  declined: 'Declined by Staff',
  pending: 'Returned to Pending',
};

// Admin changes a request's status. When confirming, `autoDeclineConflicts` declines everyone else still pending for that slot.
// Returns { record, declined: [records that were auto-declined] }.
export async function updateStatus(id, { status, adminNote, autoDeclineConflicts }, staffName) {
  const record = await getConsultationById(id);
  if (!record) throw httpError(404, 'Consultation request not found.');

  if (status === 'confirmed') {
    const clash = must(
      await supabase.from(TABLE).select(SELECT).eq('office_id', record.officeId).eq('consult_date', record.date).eq('slot_time', record.time).neq('id', record.id).in('status', ['confirmed', 'completed']).limit(1)
    )[0];
    if (clash) throw httpError(409, `Slot already confirmed for ${clash.student?.name}. Decline or cancel that booking first.`);
  }

  const patch = { status, reviewed_by: staffName, reviewed_at: new Date().toISOString() };
  if (adminNote !== undefined) patch.admin_note = adminNote;
  must(await supabase.from(TABLE).update(patch).eq('id', id), 'Slot already confirmed for another student. Decline or cancel that booking first.');
  await addHistory(HISTORY, 'consultation_id', id, STATUS_LABELS[status] || `Status updated to ${status}`, staffName);

  const declined = [];
  if (status === 'confirmed' && autoDeclineConflicts) {
    const others = must(
      await supabase.from(TABLE).select('id, admin_note').eq('office_id', record.officeId).eq('consult_date', record.date).eq('slot_time', record.time).neq('id', record.id).eq('status', 'pending')
    );
    for (const other of others) {
      must(
        await supabase.from(TABLE).update({
          status: 'declined',
          admin_note: other.admin_note || 'An earlier or prioritized booking was confirmed for this schedule. Please book another open slot.',
          reviewed_by: staffName,
          reviewed_at: new Date().toISOString(),
        }).eq('id', other.id)
      );
      await addHistory(HISTORY, 'consultation_id', other.id, 'Declined (Slot Confirmed for Another Request)', staffName);
      declined.push(await getConsultationById(other.id));
    }
  }
  return { record: await getConsultationById(id), declined };
}

// Admin cancels with a written reason; the student is asked to rebook.
export async function cancelByAdmin(id, reason, staffName) {
  const record = await getConsultationById(id);
  if (!record) throw httpError(404, 'Consultation request not found.');
  if (!ACTIVE.includes(record.status)) throw httpError(400, 'Only pending or confirmed consultations can be cancelled.');
  const cleanReason = (reason || '').trim() || 'No reason provided.';
  must(
    await supabase.from(TABLE).update({
      status: 'cancelled',
      admin_note: `Consultation cancelled. Reason: ${cleanReason} Please submit a new booking.`,
      reviewed_by: staffName,
      reviewed_at: new Date().toISOString(),
    }).eq('id', id)
  );
  await addHistory(HISTORY, 'consultation_id', id, `Cancelled by Staff — ${cleanReason}`, staffName);
  return { record: await getConsultationById(id), reason: cleanReason };
}

// How many students are waiting on one slot right now (used to raise a "slot conflict" alert).
export async function pendingCountForSlot(officeId, date, time) {
  const { count, error } = await supabase.from(TABLE).select('id', { count: 'exact', head: true }).eq('office_id', officeId).eq('consult_date', date).eq('slot_time', time).eq('status', 'pending');
  if (error) return 0;
  return count || 0;
}
