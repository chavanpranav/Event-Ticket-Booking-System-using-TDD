function credentials(body) {
  if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') return null;
  const email = body.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    body.password.length < 8 || Buffer.byteLength(body.password) > 72) return null;
  return { email, password: body.password };
}

module.exports = { credentials };
