import jwt from 'jsonwebtoken';
import { httpError } from '../utils/httpError.js';

export function requirePassenger(req, res, next) {
  const auth = req.header('Authorization');

  if (!auth?.startsWith('Bearer ')) {
    return next(httpError(401, 'Authentication required'));
  }

  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET);

    if (payload.role !== 'passenger') {
      return next(httpError(403, 'Passenger access required'));
    }

    req.passengerId = payload.sub;
    next();
  } catch {
    next(httpError(401, 'Invalid or expired token'));
  }
}
