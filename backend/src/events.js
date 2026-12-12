const express = require('express');

const fields = ['eventCode', 'name', 'venue', 'category', 'dateTime', 'ticketPrice', 'availableSeats'];

function validateEvent(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (!keys.length || keys.some(key => !fields.includes(key))) return null;
  if (!partial && fields.some(key => !Object.hasOwn(body, key))) return null;
  const data = {};
  for (const key of keys) {
    const value = body[key];
    if (['eventCode', 'name', 'venue', 'category'].includes(key)) {
      if (typeof value !== 'string' || !value.trim()) return null;
      data[key] = value.trim();
    } else if (key === 'dateTime') {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
      const date = new Date(value);
      const [year, month, day] = value.slice(0, 10).split('-').map(Number);
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      if (!Number.isFinite(date.getTime()) || month < 1 || month > 12 || day < 1 || day > daysInMonth || Number(value.slice(11, 13)) > 23) return null;
      data[key] = date;
    } else {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
      if (key === 'availableSeats' && !Number.isSafeInteger(value)) return null;
      data[key] = value;
    }
  }
  return data;
}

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
    const event = await Event.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true });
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
