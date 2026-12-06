// GET /api/v1/user/profile
import { Router } from 'express';
const r = Router();
r.get('/profile', (req, res) => res.json({ user: req.user }));
export default r;
