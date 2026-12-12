const { randomUUID } = require('node:crypto');
const { connectDatabase, disconnectDatabase } = require('../../src/config/database');

describe('real MongoDB connection', () => {
  const uri = process.env.TEST_MONGODB_URI;
  const collectionName = `connection_probe_${randomUUID().replaceAll('-', '')}`;
  let connection;

  beforeAll(() => {
    if (!uri) throw new Error('Set TEST_MONGODB_URI to a dedicated test database before running integration tests.');
  });

  afterEach(async () => {
    try {
      if (connection?.readyState === 1) {
        await connection.db.collection(collectionName).drop().catch((error) => {
          if (error.code !== 26) throw error;
        });
      }
    } finally {
      await disconnectDatabase();
    }
  });

  test('persists a record across disconnect and reconnect', async () => {
    connection = await connectDatabase(uri);
    expect(await connection.db.admin().ping()).toMatchObject({ ok: 1 });
    const { insertedId } = await connection.db.collection(collectionName).insertOne({ probe: 'module-1' });

    await disconnectDatabase();
    expect(connection.readyState).toBe(0);
    connection = await connectDatabase(uri);

    expect(await connection.db.collection(collectionName).findOne({ _id: insertedId }))
      .toMatchObject({ probe: 'module-1' });
  });
});
