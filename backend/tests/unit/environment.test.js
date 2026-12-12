const { readEnvironment } = require('../../src/config/environment');

describe('environment configuration', () => {
  const mongodbUri = 'mongodb://127.0.0.1:27017/event_ticket_booking';

  test('reads the MongoDB URI and defaults the HTTP port to 3000', () => {
    expect(readEnvironment({ MONGODB_URI: mongodbUri })).toEqual({
      mongodbUri,
      port: 3000,
    });
  });

  test('accepts an explicit port and MongoDB Atlas URI', () => {
    expect(readEnvironment({ MONGODB_URI: 'mongodb+srv://example.test/events', PORT: '4000' }))
      .toEqual({ mongodbUri: 'mongodb+srv://example.test/events', port: 4000 });
  });

  test.each([undefined, '', '   ', 123, 'https://example.test/events'])
    ('rejects an invalid MongoDB URI: %s', (uri) => {
      expect(() => readEnvironment({ MONGODB_URI: uri }))
        .toThrow('MONGODB_URI must be a MongoDB connection string.');
    });

  test.each(['0', '-1', '65536', '3.5', 'abc', '3000abc', '', ' '])
    ('rejects an invalid port: %s', (port) => {
      expect(() => readEnvironment({ MONGODB_URI: mongodbUri, PORT: port }))
        .toThrow('PORT must be an integer between 1 and 65535.');
    });
});
