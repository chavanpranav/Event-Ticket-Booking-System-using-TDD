const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  eventCode: { type: String, required: true, trim: true, unique: true },
  name: { type: String, required: true, trim: true },
  venue: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true },
  dateTime: { type: Date, required: true },
  ticketPrice: { type: Number, required: true, min: 0, validate: Number.isFinite },
  availableSeats: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
}, { strict: 'throw', versionKey: false });

module.exports = { eventSchema, Event: mongoose.model('Event', eventSchema) };
