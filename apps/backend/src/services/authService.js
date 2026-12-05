// Shared login logic. `allowedRoles` keeps student and admin logins separate.
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { findByLoginId, toPublic } from '../models/User.js';

export async function login(loginId, password, allowedRoles) {
  const user = await findByLoginId(loginId);
  const ok = user && user.isActive && allowedRoles.includes(user.role) && bcrypt.compareSync(String(password || ''), user.passwordHash);
  if (!ok) { const e = new Error('Incorrect ID or password.'); e.status = 401; throw e; }
  const token = jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: '8h' });
  return { token, user: toPublic(user) };
}
