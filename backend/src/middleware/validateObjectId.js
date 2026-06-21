import mongoose from 'mongoose';
import { httpError } from '../utils/httpError.js';

export function validateObjectId(paramName) {
  return (req, res, next) => {
    const value = req.params[paramName];

    if (!mongoose.Types.ObjectId.isValid(value)) {
      return next(httpError(400, `Invalid ${paramName}`));
    }

    next();
  };
}
