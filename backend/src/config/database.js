const mongoose = require('mongoose');
const os = require('node:os');
const { validateMongoUri } = require('./validateMongoUri');

async function connectDatabase(uri) {
  validateMongoUri(uri);

  try {
    const instance = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      // Explicit adapter avoids the MongoDB driver's dynamic-import issue under Jest.
      // https://jira.mongodb.org/browse/NODE-7832
      runtimeAdapters: { os },
    });
    return instance.connection;
  } catch {
    throw new Error('Unable to connect to MongoDB.');
  }
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

module.exports = { connectDatabase, disconnectDatabase };
