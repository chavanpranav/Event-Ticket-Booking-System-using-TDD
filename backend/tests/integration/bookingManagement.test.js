const request = require('supertest');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');
const { userSchema } = require('../../src/models/User');
const { eventSchema } = require('../../src/models/Event');
const { bookingSchema } = require('../../src/models/Booking');
const { createAuth } = require('../../src/auth');
const { createApp } = require('../../src/app');

describe('private booking history and cancellation', () => {
  let User, Event, Booking, app, owner, other, ownerToken, otherToken, adminToken, event, booking;
  const secret = 'management-tests-only-secret-at-least-32-bytes';
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI) throw new Error('TEST_MONGODB_URI must point to a test replica set.');
    const connection = await connectDatabase(process.env.TEST_MONGODB_URI);
    const hello = await connection.db.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('Cancellation tests require a MongoDB replica set or sharded cluster.');
    const suffix = randomUUID().replaceAll('-', '');
    User = connection.model('ManagementUserProbe', userSchema, `management_users_${suffix}`);
    Event = connection.model('ManagementEventProbe', eventSchema, `management_events_${suffix}`);
    Booking = connection.model('ManagementBookingProbe', bookingSchema, `management_bookings_${suffix}`);
    await Promise.all([User.init(), Event.init(), Booking.init()]);
    owner = await User.create({ name: 'Owner', email: 'owner@example.com', password: 'fixture-hash' });
    other = await User.create({ name: 'Other', email: 'other@example.com', password: 'fixture-hash' });
    const admin = await User.create({ name: 'Admin', email: 'admin@example.com', password: 'fixture-hash', role: 'admin' });
    const tokenFor = user => jwt.sign({}, secret, { subject: user.id, expiresIn: '1h' });
    ownerToken = tokenFor(owner);
    otherToken = tokenFor(other);
    adminToken = tokenFor(admin);
    app = createApp({ auth: createAuth({ User, secret }), Event, Booking });
  });
  beforeEach(async () => {
    await Promise.all([Event.deleteMany({}), Booking.deleteMany({})]);
    event = await Event.create({ eventCode: 'MANAGE-001', name: 'Live Music', venue: 'City Hall', category: 'concert', dateTime: new Date(Date.now() + 86400000), ticketPrice: 12.5, availableSeats: 3 });
    booking = await Booking.create({ userId: owner._id, eventId: event._id, tickets: 2, totalPrice: 25, bookedAt: new Date('2026-01-01T12:00:00.000Z'), status: 'confirmed' });
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    try { await Promise.all([User?.collection.drop(), Event?.collection.drop(), Booking?.collection.drop()]); }
    finally { await disconnectDatabase(); }
  });
  const list = (token = ownerToken) => request(app).get('/api/bookings/me').set('Authorization', `Bearer ${token}`);
  const cancel = (id = booking.id, token = ownerToken) => request(app).post(`/api/bookings/${id}/cancel`).set('Authorization', `Bearer ${token}`);

  test('lists only the authenticated users bookings in newest-first order, including cancelled records', async () => {
    const cancelled = await Booking.create({ userId: owner._id, eventId: event._id, tickets: 1, totalPrice: 12.5, bookedAt: new Date('2026-01-02T12:00:00.000Z'), status: 'cancelled' });
    await Booking.create({ userId: other._id, eventId: event._id, tickets: 1, totalPrice: 12.5 });
    const response = await list().query({ userId: other.id });
    expect(response.status).toBe(200);
    expect(response.body.bookings.map(item => item._id)).toEqual([cancelled.id, booking.id]);
    expect(response.body.bookings.every(item => item.userId === owner.id)).toBe(true);
    expect(response.body.bookings[0].event).toMatchObject({ _id: event.id, name: event.name, venue: event.venue, dateTime: event.dateTime.toISOString() });
    await Event.deleteOne({ _id: event.id });
    expect((await list()).body.bookings[0].event).toBeNull();
    expect((await list(adminToken)).body).toEqual({ bookings: [] });
  });
  test('requires authentication for history and cancellation', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`)).status).toBe(401);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 3 });
  });
  test('cancels an owned future booking, restores its stored quantity and preserves its price snapshot', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { ticketPrice: 99 } });
    const response = await cancel().send({ tickets: 999, totalPrice: 0 });
    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({ _id: booking.id, status: 'cancelled', tickets: 2, totalPrice: 25, bookedAt: booking.bookedAt.toISOString() });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'cancelled', totalPrice: 25 });
  });
  test('rejects cancellation by another user or an admin who does not own the booking', async () => {
    expect((await cancel(booking.id, otherToken)).status).toBe(403);
    expect((await cancel(booking.id, adminToken)).status).toBe(403);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 3 });
  });
  test('rejects cancellation once the event has started without changing either record', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { dateTime: new Date(Date.now() - 1000) } });
    const response = await cancel();
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/started/);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 3 });
  });
  test('prevents a second cancellation from restoring seats again', async () => {
    expect((await cancel()).status).toBe(200);
    const second = await cancel();
    expect(second.status).toBe(409);
    expect(second.body.error).toMatch(/cancelled/);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
  });
  test('allows exactly one concurrent cancellation and restores seats exactly once', async () => {
    const responses = await Promise.all([cancel(), cancel()]);
    expect(responses.map(response => response.status).sort()).toEqual([200, 409]);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 5 });
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'cancelled' });
    expect(await Booking.countDocuments()).toBe(1);
  });
  test('rolls back the cancellation if restoring seats fails', async () => {
    jest.spyOn(Event, 'findOneAndUpdate').mockRejectedValueOnce(new Error('private database failure'));
    const response = await cancel();
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error.' });
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 3 });
  });
  test('preserves confirmed status when the event is missing or restoring seats would overflow', async () => {
    await Event.updateOne({ _id: event.id }, { $set: { availableSeats: Number.MAX_SAFE_INTEGER } });
    expect((await cancel()).status).toBe(409);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: Number.MAX_SAFE_INTEGER });
    await Event.deleteOne({ _id: event.id });
    expect((await cancel()).status).toBe(409);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.countDocuments()).toBe(0);
  });
  test('reports malformed and missing booking identifiers without modifying records', async () => {
    expect((await cancel('invalid')).status).toBe(400);
    expect((await cancel('507f1f77bcf86cd799439011')).status).toBe(404);
    expect(await Booking.findById(booking.id)).toMatchObject({ status: 'confirmed' });
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 3 });
  });
});
