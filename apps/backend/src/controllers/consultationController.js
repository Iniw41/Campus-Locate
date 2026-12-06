import {
  getOfficesAndSlots, getOffice, slotExists, getSlotAvailability, getStudentConsultations, getAdminConsultationsWithQueue,
  createConsultation, cancelByStudent, updateStatus as setStatus, cancelByAdmin, pendingCountForSlot,
} from '../models/Consultation.js';
import { notifyUser, notifyAllAdmins } from '../models/Notification.js';
import { httpError } from '../db/supabase.js';
import { numId } from '../db/format.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const todayYmd = () => new Date().toLocaleDateString('en-CA', { timeZone: process.env.APP_TIMEZONE || 'Asia/Manila' });
const isWeekend = (ymd) => [0, 6].includes(new Date(`${ymd}T00:00:00Z`).getUTCDay());
const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const fmtTime = (t = '') => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

/* ---------- shared ---------- */
export const listOffices = async (req, res) => res.json(await getOfficesAndSlots());

/* ---------- student ---------- */
export const availability = async (req, res) => {
  const officeId = clean(req.query.officeId, 20);
  const date = clean(req.query.date, 10);
  if (!(await getOffice(officeId))) throw httpError(400, 'Please choose a valid consultation office.');
  if (!DATE_RE.test(date)) throw httpError(400, 'Please choose a consultation date.');
  res.json({ slots: await getSlotAvailability(officeId, date, req.user.id) });
};

export const listMine = async (req, res) => res.json({ consultations: await getStudentConsultations(req.user.id) });

export const requestConsultation = async (req, res) => {
  const officeId = clean(req.body.officeId, 20);
  const date = clean(req.body.date, 10);
  const time = clean(req.body.time, 5);
  const reasonCategory = clean(req.body.reasonCategory, 120);
  const concern = clean(req.body.concern, 1500);
  const departmentDetail = clean(req.body.departmentDetail, 200);

  const office = await getOffice(officeId);
  if (!office) throw httpError(400, 'Please choose a valid consultation office.');
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw httpError(400, 'Please choose a consultation date.');
  if (date < todayYmd()) throw httpError(400, 'Please choose today or a future date.');
  if (isWeekend(date)) throw httpError(400, 'Consultations are only available Monday to Friday.');
  if (!(await slotExists(time))) throw httpError(400, 'Please choose an available time slot.');
  if (!reasonCategory || !office.reasons.includes(reasonCategory)) throw httpError(400, 'Please select a reason for your consultation.');
  if (!concern) throw httpError(400, 'Please describe your concern or reason.');

  const record = await createConsultation({ officeId, date, time, reasonCategory, concern, departmentDetail, student: req.user });

  await notifyAllAdmins({
    type: 'new_consultation',
    title: 'New Consultation Request',
    body: `${record.studentName} booked ${record.officeName} at ${fmtTime(record.time)} on ${record.date}.`,
    meta: { consultationId: record.id, studentName: record.studentName, officeId: record.officeId },
  });
  if ((await pendingCountForSlot(officeId, date, time)) === 2) {
    await notifyAllAdmins({
      type: 'slot_conflict',
      title: 'Slot Conflict Detected',
      body: `2 students are competing for ${record.officeName} at ${fmtTime(record.time)} on ${record.date}. Review who booked first.`,
      meta: { officeId, date, time },
    });
  }
  res.status(201).json({ consultation: record, message: 'Consultation requested. You will be notified once staff reviews it.' });
};

export const cancelMine = async (req, res) => {
  if (!numId(req.params.id)) throw httpError(404, 'Consultation request not found.');
  res.json({ consultation: await cancelByStudent(Number(req.params.id), req.user), message: 'Consultation cancelled.' });
};

/* ---------- admin ---------- */
export const listAll = async (req, res) => res.json({ consultations: await getAdminConsultationsWithQueue() });

const STATUS_CHOICES = ['confirmed', 'completed', 'declined', 'pending'];

const notifyOutcome = (c) => {
  if (c.status === 'confirmed') {
    return notifyUser(c.studentId, {
      type: 'consultation_confirmed',
      title: 'Consultation Confirmed ✅',
      body: `Your booking at ${c.officeName} on ${c.date} at ${fmtTime(c.time)} has been confirmed.${c.adminNote ? ` Staff note: ${c.adminNote}` : ''}`,
      meta: { consultationId: c.id },
    });
  }
  if (c.status === 'declined') {
    return notifyUser(c.studentId, {
      type: 'consultation_declined',
      title: 'Consultation Declined ❌',
      body: `Your booking at ${c.officeName} on ${c.date} was declined.${c.adminNote ? ` Reason: ${c.adminNote}` : ''}`,
      meta: { consultationId: c.id },
    });
  }
  return null;
};

export const changeStatus = async (req, res) => {
  const { status, autoDeclineConflicts } = req.body;
  if (!STATUS_CHOICES.includes(status)) throw httpError(400, `Status must be one of: ${STATUS_CHOICES.join(', ')}`);
  if (!numId(req.params.id)) throw httpError(404, 'Consultation request not found.');
  const adminNote = typeof req.body.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 1000) : undefined;

  const { record, declined } = await setStatus(Number(req.params.id), { status, adminNote, autoDeclineConflicts: !!autoDeclineConflicts }, req.user.name);
  await notifyOutcome(record);
  for (const d of declined) await notifyOutcome(d);
  res.json({ consultation: record, declinedCount: declined.length, message: 'Consultation updated.' });
};

export const cancelAsAdmin = async (req, res) => {
  if (!numId(req.params.id)) throw httpError(404, 'Consultation request not found.');
  const { record, reason } = await cancelByAdmin(Number(req.params.id), clean(req.body.reason, 500), req.user.name);
  await notifyUser(record.studentId, {
    type: 'consultation_cancelled',
    title: 'Consultation Cancelled — Please Reschedule',
    body: `Your booking at ${record.officeName} on ${record.date} at ${fmtTime(record.time)} was cancelled by staff. Reason: ${reason} Please submit a new booking.`,
    meta: { consultationId: record.id },
  });
  res.json({ consultation: record, message: 'Consultation cancelled. The student has been notified.' });
};
