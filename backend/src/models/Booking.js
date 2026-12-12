const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  tickets: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  totalPrice: { type: Number, required: true, min: 0, validate: Number.isFinite },
  bookedAt: { type: Date, required: true, default: Date.now },
  status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed', required: true },
}, { strict: 'throw', versionKey: false });

module.exports = { bookingSchema, Booking: mongoose.model('Booking', bookingSchema) };
