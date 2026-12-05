// Same four endpoints for both portals; the signed-in user decides which notifications they see.
import { Router } from 'express';
import { wrap } from './wrap.js';
import * as c from '../controllers/notificationController.js';

const h = wrap(c);
const r = Router();
r.get('/', h.list);
r.patch('/read-all', h.readAll);
r.delete('/', h.clear);
r.patch('/:id/read', h.readOne);
export default r;
