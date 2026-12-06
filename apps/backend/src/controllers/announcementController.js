import { getAllAnnouncements, getAnnouncementById, createAnnouncement, updateAnnouncement, deleteAnnouncement } from '../models/Announcement.js';
import { notifyAllStudents } from '../models/Notification.js';
import { parseCommon, ANNOUNCEMENT_CATEGORIES } from '../services/postValidation.js';
import { httpError } from '../db/supabase.js';
import { numId } from '../db/format.js';

const parse = (body) => {
  const fields = parseCommon(body, { requireVenue: false, requireDuration: false });
  const source = (body.source || '').trim();
  if (!source) throw httpError(400, 'Source office is required.');
  const category = ANNOUNCEMENT_CATEGORIES.includes(body.category) ? body.category : 'General';
  return { fields, source, category };
};

// Everyone signed in can read announcements.
export const listAnnouncements = async (req, res) => res.json({ announcements: await getAllAnnouncements() });

export const getAnnouncement = async (req, res) => {
  const a = numId(req.params.id) && (await getAnnouncementById(req.params.id));
  if (!a) return res.status(404).json({ message: 'Announcement not found.' });
  res.json({ announcement: a });
};

// Admin only (mounted under /admin).
export const addAnnouncement = async (req, res) => {
  const { fields, source, category } = parse(req.body);
  const announcement = await createAnnouncement(fields, { source, category, createdBy: req.user.id, creatorName: req.user.name });
  await notifyAllStudents({ type: 'announcement_posted', title: 'New Announcement 📢', body: announcement.title, meta: { announcementId: announcement.id } });
  res.status(201).json({ announcement, message: 'Announcement posted.' });
};

export const editAnnouncement = async (req, res) => {
  const { fields, source, category } = parse(req.body);
  const updated = numId(req.params.id) && (await updateAnnouncement(req.params.id, fields, { source, category }, req.user.name));
  if (!updated) return res.status(404).json({ message: 'Announcement not found.' });
  res.json({ announcement: updated, message: 'Announcement updated.' });
};

export const removeAnnouncement = async (req, res) => {
  if (!numId(req.params.id) || !(await deleteAnnouncement(req.params.id))) return res.status(404).json({ message: 'Announcement not found.' });
  res.json({ message: 'Announcement deleted.', id: Number(req.params.id) });
};
