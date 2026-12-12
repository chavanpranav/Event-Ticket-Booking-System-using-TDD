jest.mock('mongoose', () => ({
  connect: jest.fn(),
  disconnect: jest.fn(),
}));

const mongoose = require('mongoose');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');

describe('MongoDB connection', () => {
  beforeEach(() => jest.resetAllMocks());

  test('connects with a bounded selection timeout and returns the connection', async () => {
    const connection = { readyState: 1 };
    mongoose.connect.mockResolvedValue({ connection });

    await expect(connectDatabase('mongodb://127.0.0.1:27017/events'))
      .resolves.toBe(connection);
    expect(mongoose.connect).toHaveBeenCalledWith('mongodb://127.0.0.1:27017/events', {
      serverSelectionTimeoutMS: 5000,
    });
  });

  test.each([undefined, '', ' ', 123, 'https://example.test'])
    ('rejects an invalid URI without contacting MongoDB: %s', async (uri) => {
      await expect(connectDatabase(uri))
        .rejects.toThrow('MONGODB_URI must be a MongoDB connection string.');
      expect(mongoose.connect).not.toHaveBeenCalled();
    });

  test('reports a connection failure without disclosing credentials', async () => {
    mongoose.connect.mockRejectedValue(new Error('failed mongodb://user:secret@host/events'));
    await expect(connectDatabase('mongodb://user:secret@host/events'))
      .rejects.toThrow(/^Unable to connect to MongoDB\.$/);
  });

  test('disconnects the database', async () => {
    await disconnectDatabase();
    expect(mongoose.disconnect).toHaveBeenCalledTimes(1);
  });
});
