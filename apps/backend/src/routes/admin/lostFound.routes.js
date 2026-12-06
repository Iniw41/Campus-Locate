import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/lostFoundController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.listTickets);
r.get('/:id', h.getTicket);
r.post('/', h.addTicket);
r.patch('/:id/approve', h.approveTicketController);
r.patch('/:id/status', h.updateStatus);
r.delete('/:id', h.removeTicket);
export default r;
