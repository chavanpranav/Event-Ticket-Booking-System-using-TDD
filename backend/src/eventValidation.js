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

module.exports = { validateEvent };
