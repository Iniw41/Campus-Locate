import { getAllEvents, getVisibleEvents, getEventById, createEvent, updateEvent, setApproval, deleteEvent } from '../models/Event.js';
import { notifyAllAdmins, notifyAllStudents, notifyUser } from '../models/Notification.js';
import { parseCommon, EVENT_TYPES } from '../services/postValidation.js';
import { httpError } from '../db/supabase.js';
import { numId } from '../db/format.js';

const parse = (body) => {
  const fields = parseCommon(body, { requireVenue: true, requireDuration: true });
  const organizer = (body.organizer || '').trim();
  if (!organizer) throw httpError(400, 'Organizer (office, organization or department) is required.');
  const eventType = EVENT_TYPES.includes(body.eventType) ? body.eventType : 'Campus';
  return { fields, organizer, eventType };
};

const announceEvent = (event) =>
  notifyAllStudents({ type: 'event_posted', title: 'New Event 📅', body: `${event.title} · ${event.date}`, meta: { eventId: event.id } });

// Students see approved events plus their own submissions (so they can track pending/rejected ones).
export const listUserEvents = async (req, res) => res.json({ events: await getVisibleEvents(req.user.id) });

export const getUserEvent = async (req, res) => {
  const e = numId(req.params.id) && (await getEventById(req.params.id));
  if (!e || (e.approvalStatus !== 'approved' && e.createdBy !== req.user.id)) return res.status(404).json({ message: 'Event not found.' });
  res.json({ event: e });
};

// Student submission → always pending.
export const submitEvent = async (req, res) => {
  const { fields, organizer, eventType } = parse(req.body);
  const event = await createEvent(fields, {
    eventType, organizer, approvalStatus: 'pending',
    createdBy: req.user.id, creatorName: req.user.name, creatorRole: req.user.role,
  });
  await notifyAllAdmins({
    type: 'new_event_submission',
    title: 'New Event Awaiting Approval',
    body: `${req.user.name} submitted "${event.title}".`,
    meta: { eventId: event.id },
  });
  res.status(201).json({ event, message: 'Event submitted! It will appear in Events once an admin approves it.' });
};

/* ---------- Admin ---------- */
export const listAllEvents = async (req, res) => res.json({ events: await getAllEvents() });

export const getAnyEvent = async (req, res) => {
  const e = numId(req.params.id) && (await getEventById(req.params.id));
  if (!e) return res.status(404).json({ message: 'Event not found.' });
  res.json({ event: e });
};

// Admin posts are published immediately.
export const addEvent = async (req, res) => {
  const { fields, organizer, eventType } = parse(req.body);
  const event = await createEvent(fields, {
    eventType, organizer, approvalStatus: 'approved',
    createdBy: req.user.id, creatorName: req.user.name, creatorRole: 'admin',
  });
  await announceEvent(event);
  res.status(201).json({ event, message: 'Event posted.' });
};

export const editEvent = async (req, res) => {
  const { fields, organizer, eventType } = parse(req.body);
  const updated = numId(req.params.id) && (await updateEvent(req.params.id, fields, { organizer, eventType }, req.user.name));
  if (!updated) return res.status(404).json({ message: 'Event not found.' });
  res.json({ event: updated, message: 'Event updated.' });
};

export const approveEvent = async (req, res) => {
  const e = numId(req.params.id) && (await setApproval(req.params.id, 'approved', req.user.name));
  if (!e) return res.status(404).json({ message: 'Event not found.' });
  if (e.createdByRole !== 'admin') {
    await notifyUser(e.createdBy, { type: 'event_approved', title: 'Your Event Was Approved ✅', body: `"${e.title}" is now visible to everyone.`, meta: { eventId: e.id } });
  }
  await announceEvent(e);
  res.json({ event: e, message: 'Event approved. It is now visible to everyone.' });
};

export const rejectEvent = async (req, res) => {
  const e = numId(req.params.id) && (await setApproval(req.params.id, 'rejected', req.user.name));
  if (!e) return res.status(404).json({ message: 'Event not found.' });
  if (e.createdByRole !== 'admin') {
    await notifyUser(e.createdBy, { type: 'event_rejected', title: 'Your Event Was Not Approved ❌', body: `"${e.title}" was rejected by an admin.`, meta: { eventId: e.id } });
  }
  res.json({ event: e, message: 'Event rejected.' });
};

export const removeEvent = async (req, res) => {
  if (!numId(req.params.id) || !(await deleteEvent(req.params.id))) return res.status(404).json({ message: 'Event not found.' });
  res.json({ message: 'Event deleted.', id: Number(req.params.id) });
};
