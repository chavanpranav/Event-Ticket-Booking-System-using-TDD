const request = require('supertest');
const { createApp } = require('../../src/app');
const { startServer } = require('../../src/server');

describe('server lifecycle', () => {
  const config = { mongodbUri: 'mongodb://127.0.0.1:27017/events', port: 0 };
  let database;
  let running;

  beforeEach(() => {
    database = { connectDatabase: jest.fn().mockResolvedValue({}), disconnectDatabase: jest.fn() };
  });

  afterEach(async () => {
    if (running) await running.close();
    running = undefined;
  });

  test('waits for MongoDB before accepting HTTP requests', async () => {
    let resolveConnection;
    database.connectDatabase.mockImplementation(() => new Promise((resolve) => {
      resolveConnection = resolve;
    }));
    const app = createApp();
    const listen = jest.spyOn(app, 'listen');
    const starting = startServer({ config, app, database });

    expect(listen).not.toHaveBeenCalled();
    resolveConnection({});
    running = await starting;

    expect(database.connectDatabase).toHaveBeenCalledWith(config.mongodbUri);
    expect((await request(running.server).get('/api/health')).status).toBe(200);
  });

  test('does not listen when the database connection fails', async () => {
    const app = createApp();
    const listen = jest.spyOn(app, 'listen');
    database.connectDatabase.mockRejectedValue(new Error('Unable to connect to MongoDB.'));

    await expect(startServer({ config, app, database }))
      .rejects.toThrow('Unable to connect to MongoDB.');
    expect(listen).not.toHaveBeenCalled();
    expect(database.disconnectDatabase).toHaveBeenCalledTimes(1);
  });

  test('closes HTTP and MongoDB, including repeated shutdown requests', async () => {
    running = await startServer({ config, database });
    await Promise.all([running.close(), running.close()]);

    expect(running.server.listening).toBe(false);
    expect(database.disconnectDatabase).toHaveBeenCalledTimes(1);
  });

  test('disconnects MongoDB when the HTTP port is already in use', async () => {
    running = await startServer({ config, database });
    const secondDatabase = { connectDatabase: jest.fn(), disconnectDatabase: jest.fn() };

    await expect(startServer({
      config: { ...config, port: running.server.address().port },
      database: secondDatabase,
    })).rejects.toMatchObject({ code: 'EADDRINUSE' });
    expect(secondDatabase.disconnectDatabase).toHaveBeenCalledTimes(1);
  });
});
