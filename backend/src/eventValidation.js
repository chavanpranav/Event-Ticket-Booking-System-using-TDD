const { parseDateTime } = require('./parseDateTime');
const { startOfMinute } = require('./eventTime');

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
      const date = parseDateTime(value);
      if (!date || date < startOfMinute()) return null;
      data[key] = date;
    } else {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
      if (key === 'availableSeats' && !Number.isSafeInteger(value)) return null;
      data[key] = value;
    }
  }
  return data;
}

module.exports = { validateEvent };
