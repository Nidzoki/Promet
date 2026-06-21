import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import PassengerAndTickets from '../models/PassengerAndTickets.js';
import { httpError } from '../utils/httpError.js';

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
}

export async function adminLogin(req, res, next) {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      throw httpError(400, 'username and password are required');
    }

    const admin = await Admin.findOne({ username });

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw httpError(401, 'Invalid credentials');
    }

    const token = signToken({ sub: admin._id.toString(), role: 'admin' });

    res.json({ token, role: 'admin' });
  } catch (error) {
    next(error);
  }
}

export async function passengerLogin(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw httpError(400, 'email and password are required');
    }

    const passenger = await PassengerAndTickets.findOne({ email: email.toLowerCase() }).select('+passwordHash');

    if (!passenger || !passenger.passwordHash) {
      throw httpError(401, 'Invalid credentials');
    }

    if (!(await bcrypt.compare(password, passenger.passwordHash))) {
      throw httpError(401, 'Invalid credentials');
    }

    if (passenger.status !== 'active') {
      throw httpError(403, 'Account pending admin approval');
    }

    const token = signToken({ sub: passenger._id.toString(), role: 'passenger' });

    res.json({ token, role: 'passenger', passengerId: passenger._id });
  } catch (error) {
    next(error);
  }
}

export async function register(req, res, next) {
  try {
    const { firstName, lastName, email, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
      throw httpError(400, 'firstName, lastName, email, and password are required');
    }

    if (password.length < 6) {
      throw httpError(400, 'Password must be at least 6 characters');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const passenger = await PassengerAndTickets.create({
      firstName,
      lastName,
      email,
      passwordHash,
      status: 'pending'
    });

    res.status(201).json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const passenger = await PassengerAndTickets.findById(req.passengerId);
    if (!passenger) throw httpError(404, 'Passenger not found');
    res.json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const { firstName, lastName, email } = req.body;
    if (!firstName || !lastName) throw httpError(400, 'firstName and lastName are required');

    const passenger = await PassengerAndTickets.findByIdAndUpdate(
      req.passengerId,
      { firstName, lastName, ...(email ? { email: email.toLowerCase() } : {}) },
      { new: true, runValidators: true }
    );

    if (!passenger) throw httpError(404, 'Passenger not found');
    res.json(passenger);
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) throw httpError(400, 'currentPassword and newPassword are required');
    if (newPassword.length < 6) throw httpError(400, 'New password must be at least 6 characters');

    const passenger = await PassengerAndTickets.findById(req.passengerId).select('+passwordHash');
    if (!passenger) throw httpError(404, 'Passenger not found');
    if (!passenger.passwordHash) throw httpError(400, 'No password set — contact admin');

    const match = await bcrypt.compare(currentPassword, passenger.passwordHash);
    if (!match) throw httpError(401, 'Current password is incorrect');

    passenger.passwordHash = await bcrypt.hash(newPassword, 12);
    await passenger.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
}
