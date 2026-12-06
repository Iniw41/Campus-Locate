import { Router } from 'express';
import { wrap } from '../wrap.js';
import * as c from '../../controllers/eventController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.listUserEvents);
r.get('/:id', h.getUserEvent);
r.post('/', h.submitEvent); // students: goes to admin for approval
export default r;
