const request = require('supertest');
const axios = require('axios');
const app = require('../../../app');

describe('GET /api/weather/forecast', () => {
  let getSpy;
  let cookie;

  beforeEach(async () => {
    getSpy = jest.spyOn(axios, 'get');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Weather User', email: 'weather@example.com', password: 'password123' });
    cookie = res.headers['set-cookie'];
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('requires authentication', async () => {
    const res = await request(app).get('/api/weather/forecast?lat=51.5&lon=-0.12');
    expect(res.status).toBe(401);
  });

  test('proxies to OpenWeatherMap with the server key and returns its data', async () => {
    getSpy.mockResolvedValue({ data: { list: [{ dt: 1 }] } });

    const res = await request(app).get('/api/weather/forecast?lat=51.5&lon=-0.12').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ list: [{ dt: 1 }] });
    const [url, config] = getSpy.mock.calls[0];
    expect(url).toBe('https://api.openweathermap.org/data/2.5/forecast');
    expect(config.params).toEqual({ lat: 51.5, lon: -0.12, appid: process.env.OPENWEATHERMAP_API_KEY, units: 'metric' });
  });

  test.each([
    ['missing lat', '?lon=0'],
    ['lat out of range', '?lat=95&lon=0'],
    ['non-numeric lon', '?lat=0&lon=abc'],
  ])('rejects %s with 400', async (_label, qs) => {
    const res = await request(app).get(`/api/weather/forecast${qs}`).set('Cookie', cookie);
    expect(res.status).toBe(400);
    expect(getSpy).not.toHaveBeenCalled();
  });

  test('maps an upstream key rejection to 502', async () => {
    getSpy.mockRejectedValue(Object.assign(new Error('401'), { response: { status: 401, data: {} } }));
    const res = await request(app).get('/api/weather/forecast?lat=0&lon=0').set('Cookie', cookie);
    expect(res.status).toBe(502);
  });
});
