const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const { readEnvironment } = require('./config/environment');
const { startServer } = require('./server');
const { createApp } = require('./app');
const { createAuth } = require('./auth');
const { User } = require('./models/User');
const { Event } = require('./models/Event');
const { Booking } = require('./models/Booking');
const database = require('./config/database');

async function main() {
  try {
    const config = readEnvironment();
    const auth = createAuth({ User, secret: process.env.JWT_SECRET });
    const running = await startServer({ config, app: createApp({ auth, Event, Booking }), database: {
      ...database,
      async connectDatabase(uri) {
        await database.connectDatabase(uri);
        await Promise.all([User.init(), Event.init(), Booking.init()]);
      },
    } });
    console.info(`API listening on port ${config.port}`);

    const shutdown = () => running.close().catch(() => {
      console.error('Unable to shut down cleanly.');
      process.exitCode = 1;
    });
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

main();
