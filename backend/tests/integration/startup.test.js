const { execFile } = require('node:child_process');
const path = require('node:path');
const { promisify } = require('node:util');

test('exits with a clear configuration error before serving HTTP', async () => {
  const result = await promisify(execFile)(process.execPath, [
    path.join(__dirname, '../../src/index.js'),
  ], {
    env: { ...process.env, MONGODB_URI: '', PORT: '3000' },
    timeout: 10000,
  }).catch((error) => error);

  expect(result.code).toBe(1);
  expect(result.stderr).toContain('MONGODB_URI must be a MongoDB connection string.');
  expect(result.stdout).not.toContain('listening');
});
