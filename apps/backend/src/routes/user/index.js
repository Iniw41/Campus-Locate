import { Router } from 'express';
import { auth } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { userLogin } from '../../controllers/user/authController.js';
import profileRoutes from './profile.routes.js';
import lostFoundRoutes from './lostFound.routes.js';
import announcementRoutes from './announcements.routes.js';
import eventRoutes from './events.routes.js';
import consultationRoutes from './consultations.routes.js';
import queueRoutes from './queue.routes.js';
import notificationRoutes from '../shared.notifications.routes.js';

const r = Router();
r.post('/auth/login', asyncHandler(userLogin));   // public
r.use(auth);                                       // everything below needs a token
r.use(profileRoutes);
r.use('/lost-and-found', lostFoundRoutes);
r.use('/announcements', announcementRoutes);
r.use('/events', eventRoutes);
r.use('/consultations', consultationRoutes);
r.use('/queue', queueRoutes);
r.use('/notifications', notificationRoutes);
export default r;
