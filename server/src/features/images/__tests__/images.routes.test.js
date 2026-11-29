const request = require('supertest');
const axios = require('axios');
const app = require('../../../app');

describe('GET /api/images/search', () => {
  let getSpy;
  let cookie;

  beforeEach(async () => {
    getSpy = jest.spyOn(axios, 'get');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Image User', email: 'image@example.com', password: 'password123' });
    cookie = res.headers['set-cookie'];
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('is mounted at /api/images/search and requires auth', async () => {
    const res = await request(app).get('/api/images/search?query=alps');
    expect(res.status).toBe(401);
  });

  test('returns the image when Unsplash has a match', async () => {
    getSpy.mockResolvedValue({ data: { results: [{ urls: { regular: 'https://img/1' }, user: { name: 'A' }, description: 'd' }] } });

    const res = await request(app).get('/api/images/search?query=alps').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ imageUrl: 'https://img/1', photographer: 'A', description: 'd' });
  });

  test('returns 200 with a null image (not 404) when Unsplash has no match', async () => {
    getSpy.mockResolvedValue({ data: { results: [] } });

    const res = await request(app).get('/api/images/search?query=nowhere').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.imageUrl).toBeNull();
  });

  test('returns 502 when Unsplash fails', async () => {
    getSpy.mockRejectedValue(new Error('network'));
    const res = await request(app).get('/api/images/search?query=alps').set('Cookie', cookie);
    expect(res.status).toBe(502);
  });
});
