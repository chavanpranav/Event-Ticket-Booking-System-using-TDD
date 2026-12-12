const { createApp } = require('./app');
const defaultDatabase = require('./config/database');

async function startServer({ config, app = createApp(), database = defaultDatabase }) {
  let server;
  try {
    await database.connectDatabase(config.mongodbUri);
    server = await new Promise((resolve, reject) => {
      const listener = app.listen(config.port, (error) => {
        if (error) return reject(error);
        listener.off('error', reject);
        resolve(listener);
      });
      listener.once('error', reject);
    });
  } catch (error) {
    await database.disconnectDatabase();
    throw error;
  }

  let closing;
  function close() {
    if (!closing) {
      closing = new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      }).finally(() => database.disconnectDatabase());
    }
    return closing;
  }

  return { server, close };
}

module.exports = { startServer };
