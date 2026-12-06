import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/queueController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.snapshot);
r.get('/types', h.types);
r.post('/tickets', h.issue);                // { transactionCode, studentId? }
r.post('/call-next', h.next);               // { tellerId }
r.patch('/tickets/:id/call', h.call);       // { tellerId }
r.patch('/tickets/:id/complete', h.complete);
r.patch('/tickets/:id/cancel', h.cancel);
export default r;
