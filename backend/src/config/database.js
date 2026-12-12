const mongoose = require('mongoose');
const os = require('node:os');

async function connectDatabase(uri) {
  if (typeof uri !== 'string' || !/^mongodb(?:\+srv)?:\/\/\S+$/.test(uri)) {
    throw new Error('MONGODB_URI must be a MongoDB connection string.');
  }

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
