import mongoose from 'mongoose';
import { httpError } from '../utils/httpError.js';

export function mockPassenger(req, res, next) {
  const passengerId = req.header('x-passenger-id') || process.env.MOCK_PASSENGER_ID;

  if (!passengerId || !mongoose.Types.ObjectId.isValid(passengerId)) {
    return next(httpError(400, 'Valid passenger id is required in x-passenger-id or MOCK_PASSENGER_ID'));
  }

  req.passengerId = passengerId;
  next();
}
