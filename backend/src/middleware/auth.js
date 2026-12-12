const jwt = require('jsonwebtoken');

function createAuthMiddleware({ User, secret }) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET must contain at least 32 bytes.');
  }
  const publicUser = user => ({ _id: String(user._id), name: user.name, email: user.email, role: user.role });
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
  return { authenticate, authorize };
}

module.exports = { createAuthMiddleware };
