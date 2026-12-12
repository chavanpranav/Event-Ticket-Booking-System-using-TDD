const request = require('supertest');
const { createApp, handleError } = require('../../src/app');

describe('Express application', () => {
  test('provides a JSON liveness endpoint', async () => {
    const response = await request(createApp()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/json/);
    expect(response.body).toEqual({ status: 'ok' });
  });

  test('responds to an unknown route with a JSON error', async () => {
    const response = await request(createApp()).get('/api/missing');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Route not found.' });
  });

  test('rejects malformed JSON with a clear error', async () => {
    const response = await request(createApp()).post('/api/missing')
      .set('Content-Type', 'application/json').send('{"broken":');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'Invalid JSON request body.' });
  });

  test('rejects an oversized JSON body', async () => {
    const response = await request(createApp()).post('/api/missing')
      .send({ data: 'x'.repeat(110 * 1024) });
    expect(response.status).toBe(413);
    expect(response.body).toEqual({ error: 'Request body is too large.' });
  });

  test('does not disclose unexpected error details', () => {
    const response = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    handleError(new Error('private database details'), {}, response, jest.fn());
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({ error: 'Internal server error.' });
  });

  test('delegates errors after a response has already started', () => {
    const error = new Error('stream failed');
    const next = jest.fn();
    handleError(error, {}, { headersSent: true }, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
