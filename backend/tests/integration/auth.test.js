const request = require('supertest');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');
const { createApp } = require('../../src/app');
const { userSchema } = require('../../src/models/User');
const { createAuth } = require('../../src/auth');

describe('authentication and authorization', () => {
  let User, app, auth;
  const secret = 'test-only-secret-with-at-least-32-characters';
  const input = { name: 'Test User', email: 'USER@example.com', password: 'strong-password' };
  beforeAll(async () => {
    if (!process.env.TEST_MONGODB_URI) throw new Error('TEST_MONGODB_URI is required.');
    const connection = await connectDatabase(process.env.TEST_MONGODB_URI);
    User = connection.model('AuthProbe', userSchema, `auth_probe_${randomUUID().replaceAll('-', '')}`);
    await User.init();
    auth = createAuth({ User, secret });
    app = createApp({ auth });
  });
  beforeEach(async () => User.deleteMany({}));
  afterAll(async () => {
    try { if (User) await User.collection.drop(); } finally { await disconnectDatabase(); }
  });
  const register = (body = input) => request(app).post('/api/auth/register').send(body);
  test('registers a user with a bcrypt hash and excludes the password', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: input.name, email: 'user@example.com', role: 'user' });
    expect(res.body.user.password).toBeUndefined();
    const stored = await User.findOne().select('+password');
    expect(await bcrypt.compare(input.password, stored.password)).toBe(true);
  });
  test('rejects malformed registration data', async () => {
    expect((await register({ name: '', email: 'invalid', password: 'short' })).status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });
  test('prevents case-insensitive duplicate registrations including concurrent requests', async () => {
    const results = await Promise.all([register(), register({ ...input, email: 'user@example.com' })]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
  });
  test('prevents public registration from granting admin privileges', async () => {
    expect((await register({ ...input, role: 'admin' })).body.user.role).toBe('user');
  });
  test('logs in and issues a signed expiring token', async () => {
    await register();
    const res = await request(app).post('/api/auth/login').send(input);
    expect(res.status).toBe(200);
    const claims = jwt.verify(res.body.token, secret, { algorithms: ['HS256'] });
    expect(claims.sub).toBe(res.body.user._id);
    expect(claims.exp - claims.iat).toBe(3600);
    expect(res.body.user.password).toBeUndefined();
  });
  test('returns the same error for wrong passwords and unknown users', async () => {
    await register();
    const wrong = await request(app).post('/api/auth/login').send({ ...input, password: 'wrong-password' });
    const missing = await request(app).post('/api/auth/login').send({ ...input, email: 'missing@example.com' });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(wrong.body).toEqual(missing.body);
  });
  test('rejects a malformed login body', async () => {
    expect((await request(app).post('/api/auth/login').send({ email: { $ne: null } })).status).toBe(400);
  });
  test('rejects expired bearer tokens', async () => {
    const next = jest.fn(), res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await auth.authenticate({ headers: { authorization: `Bearer ${jwt.sign({ sub: '123' }, secret, { expiresIn: -1 })}` } }, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
  test('authenticates persisted users and restricts admin access', async () => {
    await register();
    const login = await request(app).post('/api/auth/login').send(input);
    const req = { headers: { authorization: `Bearer ${login.body.token}` } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() }, next = jest.fn();
    await auth.authenticate(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
    auth.authorize('admin')(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    req.user.role = 'admin';
    auth.authorize('admin')(req, res, next);
    expect(next).toHaveBeenCalledTimes(2);
  });
  test('refuses an insecure JWT secret', () => {
    expect(() => createAuth({ User, secret: 'short' })).toThrow('JWT_SECRET');
  });
});
