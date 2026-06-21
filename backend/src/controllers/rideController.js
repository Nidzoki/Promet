import Ride from '../models/Ride.js';
import { httpError } from '../utils/httpError.js';

export async function listRides(req, res, next) {
  try {
    const filter = {};

    if (req.query.lineId) {
      filter.lineId = req.query.lineId;
    }

    if (req.query.operatorId) {
      filter.operatorId = req.query.operatorId;
    }

    const rides = await Ride.find(filter).sort({ departureTime: 1 });

    res.json(rides);
  } catch (error) {
    next(error);
  }
}

export async function getRide(req, res, next) {
  try {
    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      throw httpError(404, 'Ride not found');
    }

    res.json(ride);
  } catch (error) {
    next(error);
  }
}

export async function createRide(req, res, next) {
  try {
    const ride = await Ride.create(req.body);

    res.status(201).json(ride);
  } catch (error) {
    next(error);
  }
}

export async function updateRide(req, res, next) {
  try {
    const ride = await Ride.findById(req.params.id);

    if (!ride) {
      throw httpError(404, 'Ride not found');
    }

    Object.assign(ride, req.body);
    await ride.save();

    res.json(ride);
  } catch (error) {
    next(error);
  }
}

export async function deleteRide(req, res, next) {
  try {
    const ride = await Ride.findByIdAndDelete(req.params.id);

    if (!ride) {
      throw httpError(404, 'Ride not found');
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
