import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/consultationController.js';

const h = wrap(c);
const r = Router();
r.get('/offices', h.listOffices);
r.get('/', h.listAll);
r.patch('/:id/status', h.changeStatus);   // { status, adminNote?, autoDeclineConflicts? }
r.patch('/:id/cancel', h.cancelAsAdmin);  // { reason }
export default r;
