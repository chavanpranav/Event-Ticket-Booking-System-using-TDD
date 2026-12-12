const request = require('supertest');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');
const { userSchema } = require('../../src/models/User');
const { eventSchema } = require('../../src/models/Event');
const { bookingSchema } = require('../../src/models/Booking');
const { createAuth } = require('../../src/auth');
const { createApp } = require('../../src/app');

describe('ticket booking and seat additions', () => {
  let User, Event, Booking, app, user, userToken, adminToken, event;
  const secret = 'booking-tests-only-secret-at-least-32-bytes';
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI) throw new Error('TEST_MONGODB_URI must point to a test replica set.');
    const connection = await connectDatabase(process.env.TEST_MONGODB_URI);
    const hello = await connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('Booking tests require a MongoDB replica set or sharded cluster.');
    const suffix = randomUUID().replaceAll('-', '');
    User = connection.model('BookingUserProbe', userSchema, `booking_users_${suffix}`);
    Event = connection.model('BookingEventProbe', eventSchema, `booking_events_${suffix}`);
    Booking = connection.model('BookingProbe', bookingSchema, `bookings_${suffix}`);
    await Promise.all([User.init(), Event.init(), Booking.init()]);
    user = await User.create({ name: 'User', email: 'user@example.com', password: 'fixture-hash', role: 'user' });
    const admin = await User.create({ name: 'Admin', email: 'admin@example.com', password: 'fixture-hash', role: 'admin' });
    userToken = jwt.sign({}, secret, { subject: user.id, expiresIn: '1h' });
    adminToken = jwt.sign({}, secret, { subject: admin.id, expiresIn: '1h' });
    app = createApp({ auth: createAuth({ User, secret }), Event, Booking });
  });
  beforeEach(async () => {
    await Promise.all([Event.deleteMany({}), Booking.deleteMany({})]);
    event = await Event.create({ eventCode: 'BOOK-001', name: 'Live Music', venue: 'City Hall', category: 'concert', dateTime: new Date(Date.now() + 86400000), ticketPrice: 12.5, availableSeats: 5 });
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    try { await Promise.all([User?.collection.drop(), Event?.collection.drop(), Booking?.collection.drop()]); }
    finally { await disconnectDatabase(); }
  });
  const book = (body = { tickets: 2 }, id = event.id) => request(app).post(`/api/events/${id}/book`).set('Authorization', `Bearer ${userToken}`).send(body);
  const add = (body = { seats: 3 }, id = event.id, token = adminToken) => request(app).post(`/api/events/${id}/add-seats`).set('Authorization', `Bearer ${token}`).send(body);

  test('another signed-in dashboard receives booking and cancellation notifications', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const controller = new AbortController();
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/events`, {
        headers: { Authorization: `Bearer ${adminToken}`, Accept: 'text/event-stream' },
        signal: controller.signal,
      });
      expect(response.headers.get('content-type')).toContain('text/event-stream');
      const reader = response.body.getReader();
      const next = async () => Buffer.from((await reader.read()).value).toString();
      expect(await next()).toContain('data: ready');
      const result = await book({ tickets: 1 }).expect(201);
      expect(await next()).toBe('data: changed\n\n');
      expect((await Event.findById(event.id)).availableSeats).toBe(4);
      await request(app).post(`/api/bookings/${result.body.booking._id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`).expect(200);
      expect(await next()).toBe('data: changed\n\n');
      expect((await Event.findById(event.id)).availableSeats).toBe(5);
    } finally {
      controller.abort();
      server.closeAllConnections();
      server.close();
    }
  });

  test('stores the authenticated user and current price snapshot, then reduces seats', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { ticketPrice: 0.1 } });
    const before = Date.now();
    const response = await book({ tickets: 3 });
    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({ userId: user.id, eventId: event.id, tickets: 3, totalPrice: 0.3, status: 'confirmed' });
    expect(Date.parse(response.body.booking.bookedAt)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(response.body.booking.bookedAt)).toBeLessThanOrEqual(Date.now());
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 2 });
    await Event.updateOne({ _id: event.id }, { $set: { ticketPrice: 99 } });
    expect(await Booking.findById(response.body.booking._id)).toMatchObject({ totalPrice: 0.3, tickets: 3, status: 'confirmed' });
  });
  test('rejects nonpositive, fractional and nonnumeric ticket quantities without changes', async () => {
    expect((await book({ tickets: 0 })).status).toBe(400);
    expect((await book({ tickets: -1 })).status).toBe(400);
    expect((await book({ tickets: 1.5 })).status).toBe(400);
    expect((await book({ tickets: '2' })).status).toBe(400);
    expect((await book({ tickets: 2, userId: user.id, totalPrice: 0 })).status).toBe(400);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.countDocuments()).toBe(0);
    await expect(new Booking({ userId: user._id, eventId: event._id, tickets: 1.5, totalPrice: 5 }).validate()).rejects.toMatchObject({ name: 'ValidationError' });
  });
  test('rejects booking a past event without changing seats', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { dateTime: new Date(Date.now() - 1000) } });
    const response = await book();
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/started/);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.countDocuments()).toBe(0);
  });
  test('rejects requests exceeding available seats without storing a booking', async () => {
    const response = await book({ tickets: 6 });
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/seats/);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.countDocuments()).toBe(0);
  });
  test('prevents concurrent requests from overselling the last seats', async () => {
    const responses = await Promise.all([book({ tickets: 5 }), book({ tickets: 5 })]);
    expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 0 });
    expect(await Booking.countDocuments()).toBe(1);
  });
  test('rolls back the seat deduction when booking persistence fails', async () => {
    jest.spyOn(Booking, 'create').mockRejectedValueOnce(new Error('private persistence error'));
    const response = await book();
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error.' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.countDocuments()).toBe(0);
  });
  test('requires authentication and reserves seat addition for admins', async () => {
    expect((await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 })).status).toBe(401);
    expect((await request(app).post(`/api/events/${event.id}/add-seats`).send({ seats: 1 })).status).toBe(401);
    expect((await add({ seats: 3 }, event.id, userToken)).status).toBe(403);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
  });
  test('adds seats atomically for admins without losing concurrent increments', async () => {
    const responses = await Promise.all([add({ seats: 3 }), add({ seats: 2 })]);
    expect(responses.map(r => r.status)).toEqual([200, 200]);
    expect(responses[0].body.event._id).toBe(event.id);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 10 });
    expect(await Booking.countDocuments()).toBe(0);
  });
  test('rejects invalid seat additions and integer overflow', async () => {
    expect((await add({ seats: 0 })).status).toBe(400);
    expect((await add({ seats: 1.5 })).status).toBe(400);
    expect((await add({ seats: '3' })).status).toBe(400);
    expect((await add({ seats: Number.MAX_SAFE_INTEGER })).status).toBe(409);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
  });
  test('reports malformed and missing event identifiers on both endpoints', async () => {
    expect((await book({ tickets: 1 }, 'invalid')).status).toBe(400);
    expect((await add({ seats: 1 }, 'invalid')).status).toBe(400);
    const missingId = '507f1f77bcf86cd799439011';
    expect((await book({ tickets: 1 }, missingId)).status).toBe(404);
    expect((await add({ seats: 1 }, missingId)).status).toBe(404);
    expect(await Booking.countDocuments()).toBe(0);
  });
});
