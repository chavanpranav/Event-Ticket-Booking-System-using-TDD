const express = require('express');
const Decimal = require('decimal.js');

function createBookingRouter({ Event, Booking, auth }) {
  const router = express.Router();
  router.use(auth.authenticate);
  router.param('id', (req, res, next, id) => {
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid event ID.' });
    return next();
  });
  function positiveQuantity(body, field) {
    return body && !Array.isArray(body) && Object.keys(body).length === 1 &&
      Number.isSafeInteger(body[field]) && body[field] > 0;
  }
  function conflict(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
  }
  router.post('/:id/book', async (req, res) => {
    if (!positiveQuantity(req.body, 'tickets')) {
      return res.status(400).json({ error: 'tickets must be a positive safe integer; no other fields are accepted.' });
    }
    const tickets = req.body.tickets;
    const booking = await Event.db.transaction(async session => {
      const bookedAt = new Date();
      const event = await Event.findOneAndUpdate({
        _id: req.params.id,
        dateTime: { $gt: bookedAt },
        availableSeats: { $gte: tickets },
      }, { $inc: { availableSeats: -tickets } }, { session, returnDocument: 'after' });
      if (!event) {
        const existing = await Event.findById(req.params.id).session(session);
        if (!existing) throw conflict(404, 'Event not found.');
        if (existing.dateTime <= bookedAt) throw conflict(409, 'Event has already started.');
        throw conflict(409, 'Not enough seats available.');
      }
      const totalPrice = new Decimal(event.ticketPrice).times(tickets).toNumber();
      if (!Number.isFinite(totalPrice) || totalPrice > Number.MAX_SAFE_INTEGER) {
        throw conflict(409, 'Booking total exceeds the supported price range.');
      }
      const [created] = await Booking.create([{
        userId: req.user._id,
        eventId: event._id,
        tickets,
        totalPrice,
        bookedAt,
        status: 'confirmed',
      }], { session });
      return created;
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    return res.status(201).json({ booking });
  });
  router.post('/:id/add-seats', auth.authorize('admin'), async (req, res) => {
    if (!positiveQuantity(req.body, 'seats')) {
      return res.status(400).json({ error: 'seats must be a positive safe integer; no other fields are accepted.' });
    }
    const seats = req.body.seats;
    const event = await Event.findOneAndUpdate({
      _id: req.params.id,
      availableSeats: { $lte: Number.MAX_SAFE_INTEGER - seats },
    }, { $inc: { availableSeats: seats } }, { returnDocument: 'after' });
    if (!event) {
      if (!await Event.exists({ _id: req.params.id })) throw conflict(404, 'Event not found.');
      throw conflict(409, 'Seat count exceeds the supported integer range.');
    }
    return res.json({ event });
  });
  router.use((error, req, res, next) => {
    if ([404, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
    if (error.code === 20) return res.status(503).json({ error: 'Ticket booking requires a MongoDB replica set or sharded cluster.' });
    return next(error);
  });
  return router;
}

module.exports = { createBookingRouter };
