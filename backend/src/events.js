const express = require('express');

const { validateEvent } = require('./eventValidation');
const { parseEventSearch } = require('./eventSearch');

function createEventRouter({ Event, auth }) {
  const router = express.Router();
  router.use(auth.authenticate);
  router.get('/', async (req, res) => {
    res.vary('Accept');
    if (req.get('Accept') === 'text/event-stream') {
      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      });
      const clients = req.app.locals.dashboards;
      clients.add(res);
      res.write('data: ready\n\n');
      // Limit stream lifetime so reconnects recheck the bearer token.
      const timeout = setTimeout(() => res.end(), 45000);
      res.on('close', () => {
        clearTimeout(timeout);
        clients.delete(res);
      });
      return;
    }
    const { filter } = parseEventSearch({});
    const events = await Event.find(filter).sort({ dateTime: 1, _id: 1 }).lean();
    return res.json({ events });
  });
  router.get('/search', async (req, res) => {
    const { filter, error } = parseEventSearch(req.query);
    if (error) return res.status(400).json({ error });
    const events = await Event.find(filter).sort({ dateTime: 1, _id: 1 }).lean();
    return res.json({ events });
  });
  router.use(auth.authorize('admin'));
  router.param('id', (req, res, next, id) => {
    if (!/^[a-f0-9]{24}$/i.test(id)) return res.status(400).json({ error: 'Invalid event ID.' });
    return next();
  });
  router.post('/', async (req, res) => {
    const data = validateEvent(req.body);
    if (!data) return res.status(400).json({ error: 'Invalid event data.' });
    const event = await Event.create(data);
    return res.status(201).json({ event });
  });
  router.put('/:id', async (req, res) => {
    const data = validateEvent(req.body, true);
    if (!data) return res.status(400).json({ error: 'Invalid event data.' });
    const event = await Event.findByIdAndUpdate(req.params.id, { $set: data }, { returnDocument: 'after', runValidators: true });
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    if ('availableSeats' in data) req.app.emit('availabilityChanged');
    return res.json({ event });
  });
  router.delete('/:id', async (req, res) => {
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ error: 'Event not found.' });
    return res.status(204).end();
  });
  router.use((error, req, res, next) => {
    if (error.code === 11000) return res.status(409).json({ error: 'Event code already exists.' });
    if (['ValidationError', 'CastError', 'StrictModeError'].includes(error.name)) {
      return res.status(400).json({ error: 'Invalid event data.' });
    }
    return next(error);
  });
  return router;
}

module.exports = { createEventRouter };
