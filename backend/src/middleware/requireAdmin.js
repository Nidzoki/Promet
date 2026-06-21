import jwt from 'jsonwebtoken';
import { httpError } from '../utils/httpError.js';

export function requireAdmin(req, res, next) {
  const auth = req.header('Authorization');

  if (!auth?.startsWith('Bearer ')) {
    return next(httpError(401, 'Authentication required'));
  }

  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET);

    if (payload.role !== 'admin') {
      return next(httpError(403, 'Admin access required'));
    }

    req.adminId = payload.sub;
    next();
  } catch {
    next(httpError(401, 'Invalid or expired token'));
  }
}
