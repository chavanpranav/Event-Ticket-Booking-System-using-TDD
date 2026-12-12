const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

function createAuth({ User, secret }) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }
  const router = express.Router();
  const publicUser = user => ({ _id: String(user._id), name: user.name, email: user.email, role: user.role });
  function credentials(body) {
    if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') return null;
    const email = body.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      body.password.length < 8 || Buffer.byteLength(body.password) > 72) return null;
    return { email, password: body.password };
  }
  router.post('/register', async (req, res) => {
    const data = credentials(req.body);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!data || !name || name.length > 100) return res.status(400).json({ error: 'Valid name, email and password (8-72 bytes) are required.' });
    try {
      const user = await User.create({ name, email: data.email, password: await bcrypt.hash(data.password, 12), role: 'user' });
      return res.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ error: 'Email is already registered.' });
      throw error;
    }
  });
  router.post('/login', async (req, res) => {
    const data = credentials(req.body);
    if (!data) return res.status(400).json({ error: 'Valid email and password are required.' });
    const user = await User.findOne({ email: data.email }).select('+password');
    if (!user || !await bcrypt.compare(data.password, user.password)) return res.status(401).json({ error: 'Invalid email or password.' });
    const token = jwt.sign({}, secret, { subject: String(user._id), algorithm: 'HS256', expiresIn: '1h' });
    return res.json({ token, user: publicUser(user) });
  });
  async function authenticate(req, res, next) {
    const match = /^Bearer (\S+)$/i.exec(req.headers.authorization || '');
    if (!match) return res.status(401).json({ error: 'Authentication required.' });
    let claims;
    try {
      claims = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
      if (typeof claims.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(claims.sub) || !claims.exp) throw new Error();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }
    try {
      const user = await User.findById(claims.sub);
      if (!user) return res.status(401).json({ error: 'Invalid or expired token.' });
      req.user = publicUser(user);
      return next();
    } catch (error) { return next(error); }
  }
  const authorize = (...roles) => (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Access denied.' });
    return next();
  };
  return { router, authenticate, authorize };
}

module.exports = { createAuth };
