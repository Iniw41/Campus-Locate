import { listFor, markRead, markAllRead, clearAll } from '../models/Notification.js';
import { numId } from '../db/format.js';

// Used by both portals: a student sees their own + student broadcasts, an admin sees admin broadcasts.
export const list = async (req, res) => {
  const notifications = await listFor(req.user);
  res.json({ notifications, unread: notifications.filter((n) => !n.read).length });
};

export const readOne = async (req, res) => {
  if (!numId(req.params.id) || !(await markRead(req.user, req.params.id))) return res.status(404).json({ message: 'Notification not found.' });
  res.json({ ok: true });
};

export const readAll = async (req, res) => res.json({ ok: true, updated: await markAllRead(req.user) });

export const clear = async (req, res) => res.json({ ok: true, cleared: await clearAll(req.user) });
