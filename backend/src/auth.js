const { publicUser } = require('./publicUser');
const { createAuthMiddleware } = require('./middleware/auth');
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { credentials } = require('./authValidation');

function createAuth({ User, secret }) {
  const { authenticate, authorize } = createAuthMiddleware({ User, secret });
  const router = express.Router();
  router.post('/register', async (req, res) => {
    const data = credentials(req.body);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!data || !name || name.length > 100) return res.status(400).json({ error: 'Valid name, email and password (at least 8 characters, at most 72 bytes) are required.' });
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
  return { router, authenticate, authorize };
}

module.exports = { createAuth };
