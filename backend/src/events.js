const express = require('express');

const { validateEvent } = require('./eventValidation');

function createEventRouter({ Event, auth }) {
  const router = express.Router();
  router.use(auth.authenticate, auth.authorize('admin'));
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
