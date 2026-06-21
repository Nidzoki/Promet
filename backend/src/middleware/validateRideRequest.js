import Line from '../models/Line.js';
import Operator from '../models/Operator.js';
import { httpError } from '../utils/httpError.js';

export async function validateRideRequest(req, res, next) {
  try {
    const {
      lineId,
      operatorId,
      assignedDriverId,
      assignedVehicleId,
      departureTime,
      arrivalTime
    } = req.body;

    if (!lineId || !operatorId || !assignedDriverId || !assignedVehicleId || !departureTime) {
      throw httpError(400, 'lineId, operatorId, assignedDriverId, assignedVehicleId, and departureTime are required');
    }

    if (arrivalTime && new Date(arrivalTime) <= new Date(departureTime)) {
      throw httpError(400, 'Arrival time must be after departure time');
    }

    const line = await Line.findById(lineId).select('operatorId').lean();

    if (!line) {
      throw httpError(404, 'Line not found');
    }

    if (line.operatorId.toString() !== operatorId) {
      throw httpError(400, 'Line does not belong to the selected operator');
    }

    const operator = await Operator.findById(operatorId).select('drivers vehicles').lean();

    if (!operator) {
      throw httpError(404, 'Operator not found');
    }

    const driverExists = operator.drivers.some((driver) => {
      return driver._id.toString() === assignedDriverId;
    });

    if (!driverExists) {
      throw httpError(400, 'Assigned driver does not belong to the selected operator');
    }

    const vehicle = operator.vehicles.find((currentVehicle) => {
      return currentVehicle._id.toString() === assignedVehicleId;
    });

    if (!vehicle) {
      throw httpError(400, 'Assigned vehicle does not belong to the selected operator');
    }

    if (vehicle.capacity <= 0) {
      throw httpError(400, 'Assigned vehicle has no passenger capacity');
    }

    next();
  } catch (error) {
    next(error);
  }
}
