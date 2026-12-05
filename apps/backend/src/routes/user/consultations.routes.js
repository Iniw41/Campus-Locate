import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/consultationController.js';

const h = wrap(c);
const r = Router();
r.get('/offices', h.listOffices);       // offices + time slots
r.get('/availability', h.availability); // ?officeId=faculty&date=2026-12-07
r.get('/', h.listMine);
r.post('/', h.requestConsultation);
r.patch('/:id/cancel', h.cancelMine);
export default r;
