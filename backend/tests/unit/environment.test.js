const { readEnvironment } = require('../../src/config/environment');

describe('environment configuration', () => {
  const mongodbUri = 'mongodb://127.0.0.1:27017/event_ticket_booking';

  test('reads the MongoDB URI and defaults the HTTP port to 3000', () => {
    expect(readEnvironment({ MONGODB_URI: mongodbUri })).toEqual({ mongodbUri, port: 3000 });
  });

  test('requires a MongoDB connection string', () => {
    expect(() => readEnvironment({}))
      .toThrow('MONGODB_URI must be a MongoDB connection string.');
  });

  test('rejects a port that is not an integer', () => {
    expect(() => readEnvironment({ MONGODB_URI: mongodbUri, PORT: '3000abc' }))
      .toThrow('PORT must be an integer between 1 and 65535.');
  });
});
