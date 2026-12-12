const express = require('express');
const { createBookingService, BookingError } = require('./bookingService');

function createBookingManagementRouter({ Event, Booking, auth }) {
  const router = express.Router();
  const service = createBookingService({ Event, Booking });
  router.use(auth.authenticate);
  router.get('/me', async (req, res) => {
    const bookings = await service.listBookings(req.user._id);
    return res.json({ bookings });
  });
  router.post('/:id/cancel', async (req, res) => {
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) return res.status(400).json({ error: 'Invalid booking ID.' });
    const booking = await service.cancelBooking({ bookingId: req.params.id, userId: req.user._id });
    return res.json({ booking });
  });
  router.use((error, req, res, next) => {
    if (error instanceof BookingError) return res.status(error.status).json({ error: error.message });
    if (error.code === 20) return res.status(503).json({ error: 'Booking cancellation requires a MongoDB replica set or sharded cluster.' });
    return next(error);
  });
  return router;
}

module.exports = { createBookingManagementRouter };
