import TicketType from '../models/TicketType.js';
import { httpError } from '../utils/httpError.js';

export async function listTicketTypes(req, res, next) {
  try {
    const filter = req.query.active === 'true' ? { active: true } : {};
    const types = await TicketType.find(filter).sort({ name: 1 }).lean();
    res.json(types);
  } catch (error) {
    next(error);
  }
}

export async function getTicketType(req, res, next) {
  try {
    const type = await TicketType.findById(req.params.id).lean();
    if (!type) throw httpError(404, 'Ticket type not found');
    res.json(type);
  } catch (error) {
    next(error);
  }
}

export async function createTicketType(req, res, next) {
  try {
    const { name, currentPrice, validZone, durationMinutes, active } = req.body;
    const type = await TicketType.create({ name, currentPrice, validZone: validZone ?? null, durationMinutes: durationMinutes ?? null, active: active ?? true });
    res.status(201).json(type);
  } catch (error) {
    next(error);
  }
}

export async function updateTicketType(req, res, next) {
  try {
    const { name, currentPrice, validZone, durationMinutes, active } = req.body;
    const type = await TicketType.findByIdAndUpdate(
      req.params.id,
      { name, currentPrice, validZone: validZone ?? null, durationMinutes: durationMinutes ?? null, active: active ?? true },
      { new: true, runValidators: true }
    ).lean();
    if (!type) throw httpError(404, 'Ticket type not found');
    res.json(type);
  } catch (error) {
    next(error);
  }
}

export async function deleteTicketType(req, res, next) {
  try {
    const type = await TicketType.findByIdAndDelete(req.params.id).lean();
    if (!type) throw httpError(404, 'Ticket type not found');
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
