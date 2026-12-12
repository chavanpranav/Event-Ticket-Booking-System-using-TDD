const { BookingError } = require('../bookingService');

function createBookingErrorHandler(operation) {
  return function handleBookingError(error, req, res, next) {
    if (error instanceof BookingError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error.code === 20) {
      return res.status(503).json({ error: `${operation} requires a MongoDB replica set or sharded cluster.` });
    }
    return next(error);
  };
}

module.exports = { createBookingErrorHandler };
