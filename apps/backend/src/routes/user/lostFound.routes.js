import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/lostFoundController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.listUserTickets);
r.get('/:id', h.getTicket);
r.post('/', h.addTicket);
export default r;
