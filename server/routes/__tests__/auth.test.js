const request = require('supertest');
const app = require('../../app');
const User = require('../../models/User');

const validRegistration = (overrides = {}) => ({
  name: 'Test User',
  email: 'test@example.com',
  password: 'password123',
  ...overrides,
});

describe('POST /api/auth/register', () => {
  test('succeeds with valid data', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(validRegistration());

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Test User', email: 'test@example.com' });
    expect(res.body.user.password).toBeUndefined();
  });

  test('sets an httpOnly auth cookie on success', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(validRegistration());

    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const tokenCookie = cookies.find((c) => c.startsWith('token='));
    expect(tokenCookie).toBeDefined();
    expect(tokenCookie.toLowerCase()).toContain('httponly');
  });

  test('rejects a duplicate email with 409 Conflict', async () => {
    await request(app).post('/api/auth/register').send(validRegistration());

    const res = await request(app)
      .post('/api/auth/register')
      .send(validRegistration({ name: 'Someone Else' }));

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.message).toMatch(/already exists/i);
  });

  test('rejects an invalid email format', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(validRegistration({ email: 'not-an-email' }));

    expect(res.status).toBe(400);
  });

  test('rejects a password under 8 characters', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(validRegistration({ password: 'short' }));

    expect(res.status).toBe(400);
  });

  test('does not persist a plaintext password', async () => {
    await request(app).post('/api/auth/register').send(validRegistration());

    const stored = await User.findOne({ email: 'test@example.com' });
    expect(stored.password).not.toBe('password123');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(validRegistration());
  });

  test('succeeds with correct credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('test@example.com');
  });

  test('rejects the wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  test('rejects a nonexistent email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  test('succeeds with a valid session cookie', async () => {
    const registerRes = await request(app).post('/api/auth/register').send(validRegistration());
    const cookie = registerRes.headers['set-cookie'];

    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('test@example.com');
  });

  test('returns 401 with no session cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
