import { getAllTickets, getVisibleTickets, getTicketById, createTicket, updateTicketStatus, deleteTicket, approveTicket } from '../models/LostFound.js';
import { notifyAllAdmins, notifyUser } from '../models/Notification.js';
import { httpError } from '../db/supabase.js';
import { numId } from '../db/format.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const STATUSES = ['Lost', 'Found', 'Claimed', 'Resolved', 'Returned'];
const clean = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Admin: every ticket.
export const listTickets = async (req, res) => res.json({ tickets: await getAllTickets() });

// Students: approved tickets plus their own pending ones.
export const listUserTickets = async (req, res) => res.json({ tickets: await getVisibleTickets(req.user.id) });

export const getTicket = async (req, res) => {
  const ticket = numId(req.params.id) && (await getTicketById(req.params.id));
  const allowed = ticket && (req.user.role === 'admin' || ticket.approvalStatus === 'approved' || ticket.createdBy === req.user.id);
  if (!allowed) return res.status(404).json({ message: 'Ticket not found.' });
  res.json({ ticket });
};

export const addTicket = async (req, res) => {
  const { name, status, image } = req.body;
  const firstName = clean(req.body.firstName, 80);
  const lastName = clean(req.body.lastName, 80);
  const lastFound = clean(req.body.lastFound, 200);
  const date = clean(req.body.date, 10);
  const time = clean(req.body.time, 5);
  const item = clean(req.body.item, 120);
  const description = clean(req.body.description, 2000);

  // Both separate firstName/lastName and the legacy single name field are supported.
  const hasValidName = (firstName && lastName) || clean(name, 160);
  if (!hasValidName || !lastFound || !date || !time || !item || !description) {
    throw httpError(400, 'All fields except image are required.');
  }
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) throw httpError(400, 'A valid date is required.');
  if (!TIME_RE.test(time)) throw httpError(400, 'A valid time is required.');
  if (image && (typeof image !== 'string' || !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(image))) {
    throw httpError(400, 'The picture must be a PNG, JPG, WEBP or GIF image.');
  }

  // Admin submissions are auto-approved; student submissions require admin approval.
  const isAdmin = req.user.role === 'admin';
  const ticket = await createTicket({
    firstName, lastName,
    name: clean(name, 160) || `${lastName}, ${firstName}`,
    status: status === 'Found' ? 'Found' : 'Lost',
    approvalStatus: isAdmin ? 'approved' : 'pending',
    lastFound, date, time, item, description,
    image: image || null,
    createdBy: req.user.id,
  });

  if (!isAdmin) {
    await notifyAllAdmins({
      type: 'new_lost_item',
      title: 'New Lost Item Report',
      body: `${ticket.name} reported ${ticket.status === 'Found' ? 'a found' : 'a lost'} "${ticket.item}". Review under Lost & Found.`,
      meta: { ticketId: ticket.id },
    });
  }

  res.status(201).json({
    ticket,
    message: isAdmin ? 'Ticket created successfully.' : 'Ticket submitted! It will appear once approved by an admin.',
  });
};

export const approveTicketController = async (req, res) => {
  const ticket = numId(req.params.id) && (await approveTicket(req.params.id, req.user.name));
  if (!ticket) return res.status(404).json({ message: 'Ticket not found.' });
  if (ticket.createdBy && ticket.createdBy !== req.user.id) {
    await notifyUser(ticket.createdBy, {
      type: 'lost_item_approved',
      title: 'Your Lost & Found Report Was Approved',
      body: `Your report for "${ticket.item}" is now visible to everyone under Lost & Found.`,
      meta: { ticketId: ticket.id },
    });
  }
  res.json({ ticket, message: 'Ticket approved successfully.' });
};

export const updateStatus = async (req, res) => {
  const { status } = req.body;
  if (!status || !STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(', ')}` });
  }
  const updated = numId(req.params.id) && (await updateTicketStatus(req.params.id, status, req.user.name));
  if (!updated) return res.status(404).json({ message: 'Ticket not found.' });
  res.json({ ticket: updated });
};

export const removeTicket = async (req, res) => {
  const deleted = numId(req.params.id) && (await deleteTicket(req.params.id));
  if (!deleted) return res.status(404).json({ message: 'Ticket not found.' });
  res.json({ message: 'Ticket deleted successfully.', id: Number(req.params.id) });
};
