import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/queueController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.snapshot);           // live board
r.get('/types', h.types);
r.get('/mine', h.myTicket);
r.post('/tickets', h.takeNumber); // { transactionCode: 'P' }
r.delete('/mine', h.cancelMyTicket);
export default r;
