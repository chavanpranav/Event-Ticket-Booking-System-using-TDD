const request = require('supertest');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');
const { userSchema } = require('../../src/models/User');
const { eventSchema } = require('../../src/models/Event');
const { createAuth } = require('../../src/auth');
const { createApp } = require('../../src/app');

describe('admin event management', () => {
  let Event, User, app, adminToken, userToken;
  const secret = 'event-tests-only-secret-at-least-32-bytes';
  const input = { eventCode: 'EVT-001', name: 'Live Music', venue: 'City Hall', category: 'concert', dateTime: '2035-06-01T18:00:00.000Z', ticketPrice: 25, availableSeats: 100 };
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI) throw new Error('TEST_MONGODB_URI is required.');
    const connection = await connectDatabase(process.env.TEST_MONGODB_URI);
    const suffix = randomUUID().replaceAll('-', '');
    Event = connection.model('EventProbe', eventSchema, `events_probe_${suffix}`);
    User = connection.model('EventUserProbe', userSchema, `event_users_probe_${suffix}`);
    await Promise.all([Event.init(), User.init()]);
    const admin = await User.create({ name: 'Admin', email: 'admin@example.com', password: 'fixture-hash', role: 'admin' });
    const user = await User.create({ name: 'User', email: 'user@example.com', password: 'fixture-hash', role: 'user' });
    adminToken = jwt.sign({}, secret, { subject: String(admin._id), expiresIn: '1h' });
    userToken = jwt.sign({}, secret, { subject: String(user._id), expiresIn: '1h' });
    app = createApp({ auth: createAuth({ User, secret }), Event });
  });
  beforeEach(async () => Event.deleteMany({}));
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    try { await Promise.all([Event?.collection.drop(), User?.collection.drop()]); }
    finally { await disconnectDatabase(); }
  });
  const create = (body = input) => request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`).send(body);
  const update = (id, body) => request(app).put(`/api/events/${id}`).set('Authorization', `Bearer ${adminToken}`).send(body);
  const remove = id => request(app).delete(`/api/events/${id}`).set('Authorization', `Bearer ${adminToken}`);
  test('rejects past starts and keeps current-minute and later events visible', async () => {
    const now = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(now);
    const minute = new Date(now).setSeconds(0, 0);
    const at = offset => new Date(minute + offset * 60000).toISOString();
    for (const offset of [-1440, -1]) {
      await create({ ...input, dateTime: at(offset) }).expect(400);
    }
    expect(await Event.countDocuments()).toBe(0);
    const current = await create({ ...input, dateTime: at(0) }).expect(201);
    await create({ ...input, eventCode: 'NEXT', dateTime: at(10) }).expect(201);
    await update(current.body.event._id, { dateTime: at(-1) }).expect(400);
    for (const path of ['/api/events', '/api/events/search']) {
      const result = await request(app).get(path).set('Authorization', `Bearer ${adminToken}`).expect(200);
      expect(result.body.events.map(event => event.eventCode)).toEqual([input.eventCode, 'NEXT']);
    }
  });

  test('creates and persists all event fields for an admin', async () => {
    const response = await create();
    expect(response.status).toBe(201);
    expect(response.body.event).toMatchObject(input);
    expect(await Event.findById(response.body.event._id).lean()).toMatchObject({ eventCode: input.eventCode, availableSeats: 100 });
  });
  test('rejects invalid creation data without persisting it', async () => {
    const response = await create({ ...input, name: ' ', dateTime: 'invalid', ticketPrice: -1, availableSeats: 1.5 });
    expect(response.status).toBe(400);
    expect(response.body.error).toBeTruthy();
    expect(await Event.countDocuments()).toBe(0);
    await expect(new Event({ ...input, availableSeats: 1.5 }).validate()).rejects.toMatchObject({ name: 'ValidationError' });
  });
  test('rejects concurrent duplicate event codes using a unique index', async () => {
    const results = await Promise.all([create(), create()]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    expect(results.find(r => r.status === 409).body.error).toBe('Event code already exists.');
    expect(await Event.countDocuments()).toBe(1);
  });
  test('requires authentication on all event mutations', async () => {
    const event = await Event.create(input);
    const responses = await Promise.all([
      request(app).post('/api/events').send(input),
      request(app).put(`/api/events/${event.id}`).send({ name: 'Changed' }),
      request(app).delete(`/api/events/${event.id}`),
    ]);
    expect(responses.map(r => r.status)).toEqual([401, 401, 401]);
    expect(await Event.findById(event.id)).toMatchObject({ name: input.name });
  });
  test('forbids regular users from all event mutations', async () => {
    const event = await Event.create(input);
    const responses = await Promise.all([
      request(app).post('/api/events').set('Authorization', `Bearer ${userToken}`).send(input),
      request(app).put(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`).send({ name: 'Changed' }),
      request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${userToken}`),
    ]);
    expect(responses.map(r => r.status)).toEqual([403, 403, 403]);
    expect(await Event.findById(event.id)).toMatchObject({ name: input.name });
  });
  test('updates supplied fields while preserving the remaining event data', async () => {
    const event = await Event.create(input);
    const response = await update(event.id, { name: 'New Name', ticketPrice: 0, availableSeats: 0 });
    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({ ...input, name: 'New Name', ticketPrice: 0, availableSeats: 0 });
    expect(await Event.findById(event.id)).toMatchObject({ name: 'New Name', availableSeats: 0 });
  });
  test('rejects a conflicting event code on update without changing the event', async () => {
    await Event.create(input);
    const second = await Event.create({ ...input, eventCode: 'EVT-002' });
    expect((await update(second.id, { eventCode: input.eventCode, name: 'Changed' })).status).toBe(409);
    expect(await Event.findById(second.id)).toMatchObject({ eventCode: 'EVT-002', name: input.name });
  });
  test('rejects invalid updates and operator injection without altering stored data', async () => {
    const event = await Event.create(input);
    expect((await update(event.id, { availableSeats: -2, $set: { name: 'Injected' } })).status).toBe(400);
    expect(await Event.findById(event.id)).toMatchObject({ availableSeats: 100, name: input.name });
  });
  test('deletes an event and returns an empty response', async () => {
    const event = await Event.create(input);
    const response = await remove(event.id);
    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(await Event.findById(event.id)).toBeNull();
  });
  test('reports invalid identifiers and missing events clearly', async () => {
    expect((await update('invalid-id', { name: 'Changed' })).status).toBe(400);
    const missingId = '507f1f77bcf86cd799439011';
    expect((await update(missingId, { name: 'Changed' })).status).toBe(404);
    expect((await remove(missingId)).status).toBe(404);
  });
});
