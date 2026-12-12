const request = require('supertest');
const { createApp } = require('../../src/app');

test('provides a JSON liveness endpoint', async () => {
  const response = await request(createApp()).get('/api/health');
  expect(response.status).toBe(200);
  expect(response.headers['content-type']).toMatch(/json/);
  expect(response.body).toEqual({ status: 'ok' });
});
