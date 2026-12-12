const { parseDateTime } = require('./parseDateTime');
const { startOfMinute } = require('./eventTime');

const allowed = ['name', 'venue', 'category', 'startDate', 'endDate', 'minPrice', 'maxPrice'];

function parseEventSearch(query, now = Date.now()) {
  const values = {};
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key)) return { error: `Unknown search parameter: ${key}.` };
    if (typeof value !== 'string' || !value.trim() || value.length > 200) {
      return { error: `${key} must be a single nonempty value of at most 200 characters.` };
    }
    values[key] = value.trim();
  }

  const filter = { dateTime: { $gte: startOfMinute(now) } };
  for (const key of ['name', 'venue', 'category']) {
    if (values[key] === undefined) continue;
    const escaped = values[key].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter[key] = { $regex: key === 'category' ? `^${escaped}$` : escaped, $options: 'i' };
  }
  const dates = {};
  for (const key of ['startDate', 'endDate']) {
    if (values[key] === undefined) continue;
    let value = values[key];
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      value += key === 'startDate' ? 'T00:00:00.000Z' : 'T23:59:59.999Z';
    }
    const date = parseDateTime(value);
    if (!date) return { error: `${key} must be a valid ISO date or date-time with a timezone.` };
    dates[key] = date;
  }
  if (dates.startDate && dates.endDate && dates.startDate > dates.endDate) {
    return { error: 'startDate must not be after endDate.' };
  }
  if (dates.startDate > filter.dateTime.$gte) filter.dateTime.$gte = dates.startDate;
  if (dates.endDate) filter.dateTime.$lte = dates.endDate;

  const prices = {};
  for (const key of ['minPrice', 'maxPrice']) {
    if (values[key] === undefined) continue;
    if (!/^\d+(?:\.\d+)?$/.test(values[key]) || !Number.isFinite(Number(values[key]))) {
      return { error: `${key} must be a finite nonnegative decimal number.` };
    }
    prices[key] = Number(values[key]);
  }
  if (prices.minPrice !== undefined && prices.maxPrice !== undefined && prices.minPrice > prices.maxPrice) {
    return { error: 'minPrice must not exceed maxPrice.' };
  }
  if (prices.minPrice !== undefined || prices.maxPrice !== undefined) {
    filter.ticketPrice = {};
    if (prices.minPrice !== undefined) filter.ticketPrice.$gte = prices.minPrice;
    if (prices.maxPrice !== undefined) filter.ticketPrice.$lte = prices.maxPrice;
  }
  return { filter };
}

module.exports = { parseEventSearch };
