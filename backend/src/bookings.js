const express = require('express');
const { createBookingService, BookingError } = require('./bookingService');

function createBookingRouter({ Event, Booking, auth }) {
  const router = express.Router();
  const service = createBookingService({ Event, Booking });
  function validateEventId(req, res, next) {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid event ID.' });
    return next();
  }
  function positiveQuantity(body, field) {
    return body && !Array.isArray(body) && Object.keys(body).length === 1 &&
      Number.isSafeInteger(body[field]) && body[field] > 0;
  }
  router.post('/:id/book', auth.authenticate, validateEventId, async (req, res) => {
    if (!positiveQuantity(req.body, 'tickets')) {
      return res.status(400).json({ error: 'tickets must be a positive safe integer; no other fields are accepted.' });
    }
    const booking = await service.bookTickets({
      eventId: req.params.id, userId: req.user._id, tickets: req.body.tickets,
    });
    return res.status(201).json({ booking });
  });
  router.post('/:id/add-seats', auth.authenticate, auth.authorize('admin'), validateEventId, async (req, res) => {
    if (!positiveQuantity(req.body, 'seats')) {
      return res.status(400).json({ error: 'seats must be a positive safe integer; no other fields are accepted.' });
    }
    const event = await service.addSeats({ eventId: req.params.id, seats: req.body.seats });
    return res.json({ event });
  });
  router.use((error, req, res, next) => {
    if (error instanceof BookingError) return res.status(error.status).json({ error: error.message });
    if (error.code === 20) return res.status(503).json({ error: 'Ticket booking requires a MongoDB replica set or sharded cluster.' });
    return next(error);
  });
  return router;
}

module.exports = { createBookingRouter };
