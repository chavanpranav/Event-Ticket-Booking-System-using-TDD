const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createAuthMiddleware } = require('../../src/middleware/auth');
const { handleError } = require('../../src/app');

describe('JWT and role middleware', () => {
  const secret = 'middleware-test-secret-with-at-least-32-bytes';
  const id = '507f1f77bcf86cd799439011';
  let User, app;
  const token = (claims = {}, options = {}) => jwt.sign({ sub: id, ...claims }, secret, { expiresIn: '1h', ...options });
  beforeEach(() => {
    User = { findById: jest.fn().mockResolvedValue({ _id: id, name: 'Alex', email: 'alex@example.com', role: 'user', password: 'private-hash' }) };
    const { authenticate, authorize } = createAuthMiddleware({ User, secret });
    app = express();
    app.get('/private', authenticate, authorize('user', 'admin'), (req, res) => res.json(req.user));
    app.get('/admin', authenticate, authorize('admin'), (req, res) => res.json(req.user));
    app.use(handleError);
  });
  const get = value => request(app).get('/private').set('Authorization', value);
  test('requires an authorization header', async () => {
    expect((await request(app).get('/private')).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects a malformed bearer header', async () => {
    expect((await get(`Basic ${token()}`)).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects a token signed with a different key', async () => {
    const forged = jwt.sign({ sub: id }, 'another-key', { expiresIn: '1h' });
    expect((await get(`Bearer ${forged}`)).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects an expired token', async () => {
    expect((await get(`Bearer ${token({}, { expiresIn: -1 })}`)).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects a signed token without an expiration', async () => {
    expect((await get(`Bearer ${jwt.sign({ sub: id }, secret)}`)).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects a signed token with an invalid user identifier', async () => {
    expect((await get(`Bearer ${token({ sub: 'invalid' })}`)).status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });
  test('rejects a token belonging to a deleted user', async () => {
    User.findById.mockResolvedValue(null);
    expect((await get(`Bearer ${token()}`)).status).toBe(401);
  });
  test('allows a current admin and attaches only public user fields', async () => {
    User.findById.mockResolvedValue({ _id: id, name: 'Admin', email: 'admin@example.com', role: 'admin', password: 'private-hash' });
    const response = await request(app).get('/admin').set('Authorization', `Bearer ${token()}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ _id: id, name: 'Admin', email: 'admin@example.com', role: 'admin' });
    expect(User.findById).toHaveBeenCalledWith(id);
  });
  test('uses the database role instead of trusting admin claims in a token', async () => {
    const bearer = `Bearer ${token({ role: 'admin' })}`;
    expect((await get(bearer)).status).toBe(200);
    expect((await request(app).get('/admin').set('Authorization', bearer)).status).toBe(403);
  });
  test('forwards database failures to the safe error handler', async () => {
    User.findById.mockRejectedValue(new Error('private database credentials'));
    const response = await get(`Bearer ${token()}`);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error.' });
  });
});
