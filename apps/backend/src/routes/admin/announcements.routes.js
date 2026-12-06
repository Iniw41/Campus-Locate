import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/announcementController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.listAnnouncements);
r.get('/:id', h.getAnnouncement);
r.post('/', h.addAnnouncement);
r.put('/:id', h.editAnnouncement);
r.delete('/:id', h.removeAnnouncement);
export default r;
