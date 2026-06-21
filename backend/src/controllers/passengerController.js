import bcrypt from 'bcryptjs';
import PassengerAndTickets from '../models/PassengerAndTickets.js';
import { httpError } from '../utils/httpError.js';

export async function listPassengers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      const rx = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }];
    }

    const [data, total] = await Promise.all([
      PassengerAndTickets.find(filter).sort({ lastName: 1, firstName: 1 }).skip(skip).limit(limit),
      PassengerAndTickets.countDocuments(filter),
    ]);

    res.json({ data, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    next(error);
  }
}

export async function getPassenger(req, res, next) {
  try {
    const passenger = await PassengerAndTickets.findById(req.params.id);

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    res.json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function createPassenger(req, res, next) {
  try {
    const { passwordHash, ...createData } = req.body;
    const passenger = await PassengerAndTickets.create(createData);
    res.status(201).json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function updatePassenger(req, res, next) {
  try {
    const { passwordHash, ...updateData } = req.body;
    const passenger = await PassengerAndTickets.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true
    });

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    res.json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function deletePassenger(req, res, next) {
  try {
    const passenger = await PassengerAndTickets.findByIdAndDelete(req.params.id);

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function setPassengerPassword(req, res, next) {
  try {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) throw httpError(400, 'Password must be at least 6 characters');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const passenger = await PassengerAndTickets.findByIdAndUpdate(req.params.id, { passwordHash }, { new: true });
    if (!passenger) throw httpError(404, 'Passenger not found');
    res.json({ message: 'Password set successfully' });
  } catch (error) {
    next(error);
  }
}

export async function activatePassenger(req, res, next) {
  try {
    const passenger = await PassengerAndTickets.findByIdAndUpdate(
      req.params.id,
      { status: 'active' },
      { new: true, runValidators: true }
    );

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    res.json(passenger);
  } catch (error) {
    next(error);
  }
}
