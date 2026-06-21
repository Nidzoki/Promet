import mongoose from 'mongoose';

const { Schema } = mongoose;

const stationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    address: {
      type: String,
      trim: true,
      default: null
    },
    zone: {
      type: Number,
      min: 1,
      default: null
    },
    cityName: {
      type: String,
      required: true,
      trim: true
    },
    countyName: {
      type: String,
      required: true,
      trim: true
    },
    order: {
      type: Number,
      required: true,
      min: 1
    },
    arrivalTime: {
      type: String,
      default: null,
      match: /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
    }
  },
  { _id: false }
);

const lineSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    transportType: {
      type: String,
      required: true,
      trim: true,
      enum: ['bus', 'tram', 'train', 'ferry', 'other']
    },
    active: {
      type: Boolean,
      default: true
    },
    direction: {
      type: String,
      trim: true,
      default: null
    },
    operatorId: {
      type: Schema.Types.ObjectId,
      ref: 'Operator',
      required: true,
      index: true
    },
    stations: {
      type: [stationSchema],
      default: []
    }
  },
  { timestamps: true }
);

lineSchema.index({ operatorId: 1, name: 1, direction: 1 }, { unique: true });

const Line = mongoose.model('Line', lineSchema);

export default Line;
