import mongoose from 'mongoose';
import PassengerAndTickets from '../models/PassengerAndTickets.js';
import Ride from '../models/Ride.js';
import TicketType from '../models/TicketType.js';
import { httpError } from '../utils/httpError.js';

function getTicketStatus(ticket) {
  if (!ticket.firstActivatedAt) {
    return 'not_activated';
  }

  if (!ticket.ticketType.durationMinutes) {
    return 'used';
  }

  const expiresAt = new Date(ticket.firstActivatedAt.getTime() + ticket.ticketType.durationMinutes * 60000);

  return expiresAt > new Date() ? 'active' : 'expired';
}

export async function listMyTickets(req, res, next) {
  try {
    const passenger = await PassengerAndTickets.findById(req.passengerId).lean();

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    res.json(passenger.tickets);
  } catch (error) {
    next(error);
  }
}

export async function purchaseTicket(req, res, next) {
  try {
    const { ticketTypeId, paymentMethod } = req.body;

    if (!ticketTypeId) throw httpError(400, 'ticketTypeId is required');
    if (!mongoose.Types.ObjectId.isValid(ticketTypeId)) throw httpError(400, 'Invalid ticketTypeId');

    const [passenger, ticketType] = await Promise.all([
      PassengerAndTickets.findById(req.passengerId),
      TicketType.findById(ticketTypeId).lean()
    ]);

    if (!passenger) throw httpError(404, 'Passenger not found');
    if (!ticketType) throw httpError(404, 'Ticket type not found');
    if (!ticketType.active) throw httpError(400, 'Ticket type is no longer available');

    const ticket = {
      ticketType: {
        name: ticketType.name,
        currentPrice: ticketType.currentPrice,
        validZone: ticketType.validZone,
        durationMinutes: ticketType.durationMinutes
      },
      paidPrice: ticketType.currentPrice,
      paymentMethod: paymentMethod ?? null,
      activations: []
    };

    passenger.tickets.push(ticket);
    await passenger.save();

    res.status(201).json(passenger.tickets.at(-1));
  } catch (error) {
    next(error);
  }
}

export async function activateTicket(req, res, next) {
  try {
    const { ticketId } = req.params;
    const { rideId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(ticketId)) {
      throw httpError(400, 'Invalid ticketId');
    }

    if (!rideId || !mongoose.Types.ObjectId.isValid(rideId)) {
      throw httpError(400, 'Valid rideId is required');
    }

    const [passenger, ride] = await Promise.all([
      PassengerAndTickets.findById(req.passengerId),
      Ride.findById(rideId).lean()
    ]);

    if (!passenger) {
      throw httpError(404, 'Passenger not found');
    }

    if (!ride) {
      throw httpError(404, 'Ride not found');
    }

    const ticket = passenger.tickets.id(ticketId);

    if (!ticket) {
      throw httpError(404, 'Ticket not found');
    }

    const status = getTicketStatus(ticket);

    if (status === 'expired' || status === 'used') {
      throw httpError(400, `Ticket is ${status}`);
    }

    const activatedAt = new Date();

    if (!ticket.firstActivatedAt) {
      ticket.firstActivatedAt = activatedAt;
    }

    ticket.activations.push({
      rideId,
      activatedAt
    });

    await passenger.save();

    res.json(ticket);
  } catch (error) {
    next(error);
  }
}
