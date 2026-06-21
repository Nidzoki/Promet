import mongoose from 'mongoose';

const { Schema } = mongoose;

const headquartersSchema = new Schema(
  {
    cityName: {
      type: String,
      required: true,
      trim: true
    },
    countyName: {
      type: String,
      required: true,
      trim: true
    }
  },
  { _id: false }
);

const driverSchema = new Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true
    },
    lastName: {
      type: String,
      required: true,
      trim: true
    },
    licenseNumber: {
      type: String,
      required: true,
      trim: true
    },
    hiredAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

const vehicleSchema = new Schema(
  {
    registrationNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    capacity: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    vehicleType: {
      type: String,
      trim: true,
      default: null
    },
    productionYear: {
      type: Number,
      min: 1900,
      default: null
    }
  },
  { timestamps: true }
);

const operatorSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    taxId: {
      type: String,
      required: true,
      trim: true,
      match: /^[0-9]{11}$/
    },
    headquarters: {
      type: headquartersSchema,
      required: true
    },
    drivers: {
      type: [driverSchema],
      default: []
    },
    vehicles: {
      type: [vehicleSchema],
      default: []
    }
  },
  { timestamps: true }
);

operatorSchema.index({ taxId: 1 }, { unique: true });
operatorSchema.index({ 'drivers.licenseNumber': 1 }, { unique: true, sparse: true });
operatorSchema.index({ 'vehicles.registrationNumber': 1 }, { unique: true, sparse: true });

const Operator = mongoose.model('Operator', operatorSchema);

export default Operator;
