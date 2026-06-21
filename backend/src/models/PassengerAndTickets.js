import mongoose from 'mongoose';

const { Schema } = mongoose;

const ticketTypeSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    currentPrice: {
      type: Number,
      required: true,
      min: 0
    },
    validZone: {
      type: Number,
      min: 1,
      default: null
    },
    durationMinutes: {
      type: Number,
      min: 1,
      default: null
    }
  },
  { _id: false }
);

const purchasedTicketSchema = new Schema(
  {
    ticketType: {
      type: ticketTypeSchema,
      required: true
    },
    purchasedAt: {
      type: Date,
      default: Date.now
    },
    paidPrice: {
      type: Number,
      required: true,
      min: 0
    },
    paymentMethod: {
      type: String,
      trim: true,
      default: null
    },
    firstActivatedAt: {
      type: Date,
      default: null
    },
    activations: [
      {
        rideId: {
          type: Schema.Types.ObjectId,
          ref: 'Ride',
          required: true
        },
        activatedAt: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  { timestamps: true }
);

const passengerAndTicketsSchema = new Schema(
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
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null
    },
    passwordHash: {
      type: String,
      default: null
    },
    status: {
      type: String,
      enum: ['pending', 'active'],
      default: 'active'
    },
    tickets: {
      type: [purchasedTicketSchema],
      default: []
    }
  },
  { timestamps: true }
);

passengerAndTicketsSchema.index({ email: 1 }, { unique: true, sparse: true });

passengerAndTicketsSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash;
    return ret;
  }
});

const PassengerAndTickets = mongoose.model('PassengerAndTickets', passengerAndTicketsSchema);

export default PassengerAndTickets;
