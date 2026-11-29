const request = require('supertest');
const app = require('../../../app');
const User = require('../../users/user.model');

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

describe('auth hardening', () => {
  const credentials = { name: 'Hard User', email: 'hard@example.com', password: 'password123' };

  test('sets an httpOnly, 1-day token cookie and never returns the token or hash in the body', async () => {
    const res = await request(app).post('/api/auth/register').send(credentials);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
    expect(Object.keys(res.body.user).sort()).toEqual(['email', 'id', 'name']);

    const cookie = res.headers['set-cookie'].find((c) => c.startsWith('token='));
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=86400/);
  });

  test('uses the same generic message for an unknown email and a wrong password', async () => {
    await request(app).post('/api/auth/register').send(credentials);

    const wrongPassword = await request(app).post('/api/auth/login').send({ email: credentials.email, password: 'not-the-password' });
    const unknownEmail = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'password123' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
    expect(unknownEmail.body.error.message).toBe('Invalid email or password');
  });

  test('normalizes email (trim + lower-case) on register and login', async () => {
    await request(app).post('/api/auth/register').send({ ...credentials, email: '  Hard@Example.COM ' });
    const res = await request(app).post('/api/auth/login').send({ email: 'HARD@example.com', password: credentials.password });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('hard@example.com');
  });

  test('rejects NoSQL-injection objects with 400, not 500', async () => {
    const register = await request(app).post('/api/auth/register').send({ ...credentials, email: { $gt: '' } });
    const login = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });

    expect(register.status).toBe(400);
    expect(register.body.error.code).toBe('VALIDATION_ERROR');
    expect(register.body.error.details.some((d) => d.field === 'email')).toBe(true);
    expect(login.status).toBe(400);
  });

  test('rejects passwords longer than 128 characters on register', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...credentials, password: 'x'.repeat(129) });
    expect(res.status).toBe(400);
  });

  test('logout clears the cookie, after which /me is 401', async () => {
    const registerRes = await request(app).post('/api/auth/register').send(credentials);
    const cookie = registerRes.headers['set-cookie'];

    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logout.status).toBe(200);
    expect(logout.headers['set-cookie'].join(';')).toMatch(/token=;/);

    const me = await request(app).get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  test('the 11th login attempt within the window returns 429', async () => {
    const statuses = [];
    for (let i = 0; i < 11; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const res = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
      statuses.push(res.status);
    }

    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  test('responses carry helmet security headers', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('successful logins do not count toward the login limit', async () => {
    await request(app).post('/api/auth/register').send(credentials);

    const statuses = [];
    for (let i = 0; i < 12; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const res = await request(app).post('/api/auth/login').send({ email: credentials.email, password: credentials.password });
      statuses.push(res.status);
    }

    expect(statuses.every((s) => s === 200)).toBe(true);
  });

  test('/me and /logout are not subject to the auth limiter', async () => {
    for (let i = 0; i < 11; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    }

    const me = await request(app).get('/api/auth/me');
    const logout = await request(app).post('/api/auth/logout');
    expect(me.status).toBe(401);
    expect(logout.status).toBe(200);
  });
});

