import mongoose from 'mongoose';
import Line from './Line.js';
import Operator from './Operator.js';

const { Schema } = mongoose;

const rideSchema = new Schema(
  {
    lineId: {
      type: Schema.Types.ObjectId,
      ref: 'Line',
      required: true,
      index: true
    },
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: 'Operator',
      required: true,
      index: true
    },
    assignedVehicleId: {
      type: Schema.Types.ObjectId,
      required: true
    },
    assignedDriverId: {
      type: Schema.Types.ObjectId,
      required: true
    },
    departureTime: {
      type: Date,
      required: true
    },
    arrivalTime: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

rideSchema.pre('validate', async function validateRide(next) {
  try {
    if (this.arrivalTime && this.departureTime && this.arrivalTime <= this.departureTime) {
      throw new Error('Arrival time must be after departure time');
    }

    const line = await Line.findById(this.lineId).select('operatorId').lean();

    if (!line) {
      throw new Error('Line not found');
    }

    if (line.operatorId.toString() !== this.operatorId.toString()) {
      throw new Error('Line does not belong to the selected operator');
    }

    const operator = await Operator.findById(this.operatorId).select('drivers vehicles').lean();

    if (!operator) {
      throw new Error('Operator not found');
    }

    const driverExists = operator.drivers.some((driver) => {
      return driver._id.toString() === this.assignedDriverId.toString();
    });

    if (!driverExists) {
      throw new Error('Assigned driver does not belong to the selected operator');
    }

    const vehicle = operator.vehicles.find((currentVehicle) => {
      return currentVehicle._id.toString() === this.assignedVehicleId.toString();
    });

    if (!vehicle) {
      throw new Error('Assigned vehicle does not belong to the selected operator');
    }

    if (vehicle.capacity <= 0) {
      throw new Error('Assigned vehicle has no passenger capacity');
    }

    next();
  } catch (error) {
    next(error);
  }
});

rideSchema.index({ lineId: 1, departureTime: 1 });
rideSchema.index({ assignedDriverId: 1, departureTime: 1 });
rideSchema.index({ assignedVehicleId: 1, departureTime: 1 });

const Ride = mongoose.model('Ride', rideSchema);

export default Ride;
