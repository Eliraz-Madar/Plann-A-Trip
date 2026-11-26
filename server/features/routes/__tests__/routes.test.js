const request = require('supertest');
const axios = require('axios');
const app = require('../../../app');

const registerUser = async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Route User', email: 'routeuser@example.com', password: 'password123' });
  return res.headers['set-cookie'];
};

const validBody = (overrides = {}) => ({
  coordinates: [[8.681495, 49.41461], [8.687872, 49.420318]],
  preference: 'recommended',
  ...overrides,
});

const upstreamError = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), {
  response: { status, data },
});

describe('POST /api/routes/directions/:profile', () => {
  let postSpy;
  let errorSpy;
  let cookie;

  beforeEach(async () => {
    process.env.ORS_API_KEY = 'test-ors-key';
    process.env.ORS_BASE_URL = 'https://api.heigit.org';
    postSpy = jest.spyOn(axios, 'post');
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    cookie = await registerUser();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('requires authentication', async () => {
    const res = await request(app).post('/api/routes/directions/foot-hiking').send(validBody());
    expect(res.status).toBe(401);
    expect(postSpy).not.toHaveBeenCalled();
  });

  test('proxies to the heigit directions endpoint with the server key and whitelisted body', async () => {
    postSpy.mockResolvedValue({ data: { routes: [{ geometry: 'abc', summary: { distance: 1 }, bbox: [1, 2, 3, 4], extra: 'x' }] } });

    const res = await request(app)
      .post('/api/routes/directions/foot-hiking')
      .set('Cookie', cookie)
      .send(validBody());

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ routes: [{ geometry: 'abc', summary: { distance: 1 }, bbox: [1, 2, 3, 4] }] });

    const [url, payload, config] = postSpy.mock.calls[0];
    expect(url).toBe('https://api.heigit.org/openrouteservice/v2/directions/foot-hiking');
    expect(payload).toEqual({ coordinates: validBody().coordinates, preference: 'recommended', instructions: false });
    expect(config.headers.Authorization).toBe('test-ors-key');
    expect(config.timeout).toBe(10000);
  });

  test('sends round trips as options.round_trip', async () => {
    postSpy.mockResolvedValue({ data: { routes: [] } });

    const res = await request(app)
      .post('/api/routes/directions/foot-hiking')
      .set('Cookie', cookie)
      .send({ coordinates: [[8.68, 49.41]], roundTrip: { length: 10000, points: 3, seed: 42 } });

    expect(res.status).toBe(200);
    expect(postSpy.mock.calls[0][1].options).toEqual({ round_trip: { length: 10000, points: 3, seed: 42 } });
  });

  test.each([
    ['unknown profile', '/api/routes/directions/wheelchair', validBody()],
    ['latitude out of range', '/api/routes/directions/driving-car', validBody({ coordinates: [[0, 91], [0, 0]] })],
    ['longitude out of range', '/api/routes/directions/driving-car', validBody({ coordinates: [[181, 0], [0, 0]] })],
    ['more than 50 points', '/api/routes/directions/driving-car', validBody({ coordinates: Array.from({ length: 51 }, () => [0, 0]) })],
    ['a single point without roundTrip', '/api/routes/directions/driving-car', validBody({ coordinates: [[0, 0]] })],
    ['string coordinates', '/api/routes/directions/driving-car', validBody({ coordinates: [['0', '0'], ['1', '1']] })],
    ['an injected object', '/api/routes/directions/driving-car', validBody({ preference: { $gt: '' } })],
    ['unknown fields', '/api/routes/directions/driving-car', validBody({ options: { avoid_features: ['ferries'] } })],
  ])('rejects %s with 400', async (_label, url, body) => {
    const res = await request(app).post(url).set('Cookie', cookie).send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    expect(postSpy).not.toHaveBeenCalled();
  });

  test('maps an upstream 410 Gone to 502 and logs it clearly', async () => {
    postSpy.mockRejectedValue(upstreamError(410, '<html>Gone</html>'));

    const res = await request(app).post('/api/routes/directions/foot-hiking').set('Cookie', cookie).send(validBody());

    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('BAD_GATEWAY');
    expect(errorSpy.mock.calls.some(([msg]) => /410 Gone/.test(msg) && /ORS_BASE_URL/.test(msg))).toBe(true);
  });

  test('maps an ORS "no route" error to 422 with the upstream explanation', async () => {
    postSpy.mockRejectedValue(upstreamError(404, { error: { code: 2010, message: 'Could not find routable point' } }));

    const res = await request(app).post('/api/routes/directions/foot-hiking').set('Cookie', cookie).send(validBody());

    expect(res.status).toBe(422);
    expect(res.body.error).toEqual({ code: 'ROUTE_NOT_POSSIBLE', message: 'Could not find routable point' });
  });

  test('maps an upstream key rejection to 502 without leaking details', async () => {
    postSpy.mockRejectedValue(upstreamError(403, { error: 'Access to this API has been disallowed' }));

    const res = await request(app).post('/api/routes/directions/foot-hiking').set('Cookie', cookie).send(validBody());

    expect(res.status).toBe(502);
    expect(res.body.error.message).not.toMatch(/disallowed/);
  });

  test('maps upstream rate limiting to 503', async () => {
    postSpy.mockRejectedValue(upstreamError(429, { error: 'Rate limit exceeded' }));

    const res = await request(app).post('/api/routes/directions/foot-hiking').set('Cookie', cookie).send(validBody());

    expect(res.status).toBe(503);
  });

  test('maps an upstream timeout to 504', async () => {
    postSpy.mockRejectedValue(Object.assign(new Error('timeout of 10000ms exceeded'), { code: 'ECONNABORTED' }));

    const res = await request(app).post('/api/routes/directions/foot-hiking').set('Cookie', cookie).send(validBody());

    expect(res.status).toBe(504);
    expect(res.body.error.code).toBe('GATEWAY_TIMEOUT');
  });
});
