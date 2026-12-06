import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/eventController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.listAllEvents);
r.get('/:id', h.getAnyEvent);
r.post('/', h.addEvent);
r.put('/:id', h.editEvent);
r.patch('/:id/approve', h.approveEvent);
r.patch('/:id/reject', h.rejectEvent);
r.delete('/:id', h.removeEvent);
export default r;
