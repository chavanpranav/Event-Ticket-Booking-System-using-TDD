const express = require('express');
const { createEventRouter } = require('./events');
const { createBookingRouter } = require('./bookings');
const { createBookingManagementRouter } = require('./bookingManagement');

function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.' });
  }
  return res.status(500).json({ error: 'Internal server error.' });
}

function createApp({ auth, Event, Booking } = {}) {
  const app = express();
  app.locals.dashboards = new Set();
  app.on('availabilityChanged', () => {
    for (const client of app.locals.dashboards) {
      if (!client.write('data: changed\n\n')) {
        app.locals.dashboards.delete(client);
        client.end();
      }
    }
  });
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  if (auth) app.use('/api/auth', auth.router);
  if (Booking) app.use('/api/events', createBookingRouter({ Event, Booking, auth }));
  if (Booking) app.use('/api/bookings', createBookingManagementRouter({ Event, Booking, auth }));
  if (Event) app.use('/api/events', createEventRouter({ Event, auth }));
  app.use((req, res) => res.status(404).json({ error: 'Route not found.' }));
  app.use(handleError);
  return app;
}

module.exports = { createApp, handleError };
