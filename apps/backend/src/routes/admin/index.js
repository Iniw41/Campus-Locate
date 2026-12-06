// Guarded admin routes (adminAuth is applied in routes/index.js).
import { Router } from 'express';
import { toPublic } from '../../models/User.js';
import lostFoundRoutes from './lostFound.routes.js';
import announcementRoutes from './announcements.routes.js';
import eventRoutes from './events.routes.js';
import consultationRoutes from './consultations.routes.js';
import queueRoutes from './queue.routes.js';
import notificationRoutes from '../shared.notifications.routes.js';

const r = Router();
r.get('/me', (req, res) => res.json({ user: req.user }));
r.use('/lost-and-found', lostFoundRoutes);
r.use('/announcements', announcementRoutes);
r.use('/events', eventRoutes);
r.use('/consultations', consultationRoutes);
r.use('/queue', queueRoutes);
r.use('/notifications', notificationRoutes);
export default r;
