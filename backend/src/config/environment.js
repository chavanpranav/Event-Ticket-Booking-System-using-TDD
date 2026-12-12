const { validateMongoUri } = require('./validateMongoUri');

function readEnvironment(env = process.env) {
  const mongodbUri = validateMongoUri(env.MONGODB_URI);

  const rawPort = env.PORT ?? '3000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  return { mongodbUri, port };
}

module.exports = { readEnvironment };
