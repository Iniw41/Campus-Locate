// Admin login (admin role only).
import { login } from '../../services/authService.js';
export const adminLogin = async (req, res, next) => {
  try { res.json(await login(req.body.id, req.body.password, ['admin'])); } catch (e) { next(e); }
};
