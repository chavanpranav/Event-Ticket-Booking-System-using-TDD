jest.mock('mongoose', () => ({ connect: jest.fn() }));

const mongoose = require('mongoose');
const { connectDatabase } = require('../../src/config/database');

test('reports a database connection failure without disclosing credentials', async () => {
  mongoose.connect.mockRejectedValue(new Error('failed mongodb://user:secret@host/events'));
  await expect(connectDatabase('mongodb://user:secret@host/events'))
    .rejects.toThrow(/^Unable to connect to MongoDB\.$/);
});
