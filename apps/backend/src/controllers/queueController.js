import { getSnapshot, getTransactionTypes, issueTicket, getActiveTicketFor, callTicket, callNext, completeTicket, cancelTicket } from '../models/Queue.js';
import { notifyUser } from '../models/Notification.js';
import { httpError } from '../db/supabase.js';
import { numId } from '../db/format.js';

/* ---------- both portals ---------- */
export const snapshot = async (req, res) => res.json({ queue: await getSnapshot() });
export const types = async (req, res) => res.json({ types: await getTransactionTypes() });

/* ---------- student: take a number ---------- */
export const myTicket = async (req, res) => res.json({ ticket: await getActiveTicketFor(req.user.id) });

export const takeNumber = async (req, res) => {
  if (await getActiveTicketFor(req.user.id)) throw httpError(409, 'You already have a ticket in line.');
  const ticket = await issueTicket(String(req.body.transactionCode || '').toUpperCase(), req.user.id);
  res.status(201).json({ ticket: await getActiveTicketFor(req.user.id), message: `Your number is ${ticket.number}.` });
};

export const cancelMyTicket = async (req, res) => {
  const mine = await getActiveTicketFor(req.user.id);
  if (!mine) throw httpError(404, 'You have no ticket in line.');
  await cancelTicket(mine.id);
  res.json({ message: 'Your ticket was cancelled.' });
};

/* ---------- admin ---------- */
export const issue = async (req, res) => {
  const studentId = numId(req.body.studentId);
  const ticket = await issueTicket(String(req.body.transactionCode || '').toUpperCase(), studentId);
  res.status(201).json({ ticket: { id: ticket.id, number: ticket.number }, message: `Ticket ${ticket.number} issued.` });
};

const announceCall = async ({ ticket, teller }) => {
  await notifyUser(ticket.student_id, {
    type: 'queue_called',
    title: 'Your Turn at the Teller 🎫',
    body: `Ticket ${ticket.number} — please go to ${teller.name}.`,
    meta: { ticketId: ticket.id, tellerId: teller.id },
  });
};

export const call = async (req, res) => {
  if (!numId(req.params.id)) throw httpError(404, 'Ticket not found.');
  const result = await callTicket(Number(req.params.id), Number(req.body.tellerId));
  await announceCall(result);
  res.json({ message: `${result.ticket.number} is now with ${result.teller.name}.` });
};

export const next = async (req, res) => {
  const result = await callNext(Number(req.body.tellerId));
  await announceCall(result);
  res.json({ message: `${result.ticket.number} is now with ${result.teller.name}.` });
};

export const complete = async (req, res) => {
  if (!numId(req.params.id)) throw httpError(404, 'Ticket not found.');
  const t = await completeTicket(Number(req.params.id));
  res.json({ message: `${t.number} marked as served.` });
};

export const cancel = async (req, res) => {
  if (!numId(req.params.id)) throw httpError(404, 'Ticket not found.');
  const t = await cancelTicket(Number(req.params.id));
  res.json({ message: `${t.number} cancelled.` });
};
