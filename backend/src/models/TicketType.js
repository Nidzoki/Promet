import mongoose from 'mongoose';

const { Schema } = mongoose;

const ticketTypeSchema = new Schema({
  name: { type: String, required: true, trim: true, unique: true },
  currentPrice: { type: Number, required: true, min: 0 },
  validZone: { type: Number, default: null },
  durationMinutes: { type: Number, default: null },
  active: { type: Boolean, default: true }
}, { timestamps: true });

const TicketType = mongoose.model('TicketType', ticketTypeSchema);
export default TicketType;
