// Validates the Bearer token for any signed-in user (student, faculty or admin) and loads them from the database.
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { findById } from '../models/User.js';

export async function auth(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = await findById(payload.sub);
    if (!req.user) throw new Error('no user');
    next();
  } catch (e) {
    if (e.status === 500) return next(e); // database problem, not a bad token
    res.status(401).json({ message: 'Please sign in again.' });
  }
}
