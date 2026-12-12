function validateMongoUri(uri) {
  if (typeof uri !== 'string' || !/^mongodb(?:\+srv)?:\/\/\S+$/.test(uri)) {
    throw new Error('MONGODB_URI must be a MongoDB connection string.');
  }
  return uri;
}

module.exports = { validateMongoUri };
