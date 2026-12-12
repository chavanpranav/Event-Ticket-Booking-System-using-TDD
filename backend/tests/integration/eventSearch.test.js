const request = require('supertest');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');
const { userSchema } = require('../../src/models/User');
const { eventSchema } = require('../../src/models/Event');
const { createAuth } = require('../../src/auth');
const { createApp } = require('../../src/app');

describe('upcoming event search', () => {
  let Event, User, app, token, dates;
  const secret = 'search-tests-only-secret-at-least-32-bytes';
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI) throw new Error('TEST_MONGODB_URI is required.');
    const connection = await connectDatabase(process.env.TEST_MONGODB_URI);
    const suffix = randomUUID().replaceAll('-', '');
    Event = connection.model('SearchEventProbe', eventSchema, `search_events_${suffix}`);
    User = connection.model('SearchUserProbe', userSchema, `search_users_${suffix}`);
    await Promise.all([Event.init(), User.init()]);
    const user = await User.create({ name: 'Reader', email: 'reader@example.com', password: 'fixture-hash' });
    token = jwt.sign({}, secret, { subject: user.id, expiresIn: '1h' });
    app = createApp({ auth: createAuth({ User, secret }), Event });
    const base = Date.now();
    dates = [1, 2, 3].map(days => new Date(base + days * 86400000).toISOString());
    await Event.insertMany([
      { eventCode: 'C', name: 'Tech Forum', venue: 'City Hall', category: 'conference', dateTime: dates[2], ticketPrice: 0, availableSeats: 0 },
      { eventCode: 'B', name: 'Summer Play', venue: 'Open Park', category: 'theatre', dateTime: dates[1], ticketPrice: 45, availableSeats: 10 },
      { eventCode: 'A', name: 'Jazz (Live)', venue: 'City Hall', category: 'concert', dateTime: dates[0], ticketPrice: 20, availableSeats: 10 },
      { eventCode: 'PAST', name: 'Jazz (Live)', venue: 'City Hall', category: 'concert', dateTime: new Date(base - 86400000), ticketPrice: 20, availableSeats: 10 },
    ]);
  });
  afterAll(async () => {
    try { await Promise.all([Event?.collection.drop(), User?.collection.drop()]); }
    finally { await disconnectDatabase(); }
  });
  const search = query => request(app).get('/api/events/search').set('Authorization', `Bearer ${token}`).query(query);
  const codes = response => {
    expect(response.status).toBe(200);
    return response.body.events.map(event => event.eventCode);
  };
  test('lists all upcoming events in date order for a regular user, including sold-out events', async () => {
    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`);
    expect(codes(response)).toEqual(['A', 'B', 'C']);
    expect(codes(await search({}))).toEqual(['A', 'B', 'C']);
  });
  test('requires authentication for both read endpoints', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events/search')).status).toBe(401);
  });
  test('matches name text case-insensitively with literal regex characters', async () => {
    expect(codes(await search({ name: '(live)' }))).toEqual(['A']);
  });
  test('filters by a partial venue name', async () => {
    expect(codes(await search({ venue: ' hall ' }))).toEqual(['A', 'C']);
  });
  test('matches category exactly and case-insensitively', async () => {
    expect(codes(await search({ category: 'THEATRE' }))).toEqual(['B']);
  });
  test('includes both date-range boundaries and supports whole UTC dates', async () => {
    expect(codes(await search({ startDate: dates[0], endDate: dates[1] }))).toEqual(['A', 'B']);
    const day = dates[1].slice(0, 10);
    expect(codes(await search({ startDate: day, endDate: day }))).toEqual(['B']);
  });
  test('includes price-range boundaries and zero-price events', async () => {
    expect(codes(await search({ minPrice: '0', maxPrice: '20' }))).toEqual(['A', 'C']);
    expect(codes(await search({ minPrice: '45' }))).toEqual(['B']);
  });
  test('combines all filters using AND while excluding past matches', async () => {
    expect(codes(await search({ name: 'jazz', venue: 'city', category: 'concert', startDate: new Date(Date.now() - 2 * 86400000).toISOString(), endDate: dates[2], minPrice: '20', maxPrice: '20' }))).toEqual(['A']);
  });
  test('rejects invalid ranges, impossible dates and non-scalar or unknown parameters', async () => {
    const invalidPrice = await search({ minPrice: '30', maxPrice: '10' });
    expect(invalidPrice.status).toBe(400);
    expect(invalidPrice.body.error).toMatch(/minPrice/);
    expect((await search({ startDate: '2035-02-30' })).status).toBe(400);
    expect((await search({ startDate: dates[2], endDate: dates[0] })).status).toBe(400);
    expect((await search({ minPrice: '12abc' })).status).toBe(400);
    expect((await search({ name: ['Jazz', 'Play'] })).status).toBe(400);
    expect((await search({ 'ticketPrice[$gt]': '0' })).status).toBe(400);
  });
  test('returns an empty list when no upcoming events match', async () => {
    expect((await search({ name: 'No such event' })).body).toEqual({ events: [] });
  });
});
