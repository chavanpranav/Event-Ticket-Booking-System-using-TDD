const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const { readEnvironment } = require('./config/environment');
const { startServer } = require('./server');

async function main() {
  try {
    const config = readEnvironment();
    const running = await startServer({ config });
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
