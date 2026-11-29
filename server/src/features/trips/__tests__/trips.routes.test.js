const request = require('supertest');
const app = require('../../../app');

const registerUser = async (overrides = {}) => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Trip User',
      email: 'tripuser@example.com',
      password: 'password123',
      ...overrides,
    });
  const cookie = res.headers['set-cookie'];
  return { cookie, user: res.body.user };
};

const validTrip = (overrides = {}) => ({
  name: 'Weekend Trip',
  type: 'hiking',
  startLocation: { coordinates: [-74.006, 40.7128], city: 'New York', country: 'USA' },
  endLocation: { coordinates: [-73.9857, 40.7484], city: 'New York', country: 'USA' },
  route: { coordinates: [[-74.006, 40.7128], [-73.9857, 40.7484]] },
  totalDistance: 5.2,
  startDate: '2026-01-01',
  endDate: '2026-01-02',
  ...overrides,
});

describe('POST /api/trips', () => {
  test('creates a trip for the authenticated user', async () => {
    const { cookie, user } = await registerUser();

    const res = await request(app)
      .post('/api/trips')
      .set('Cookie', cookie)
      .send(validTrip());

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Weekend Trip');
    expect(res.body.user).toBe(user.id);
  });

  test('rejects with no auth', async () => {
    const res = await request(app).post('/api/trips').send(validTrip());
    expect(res.status).toBe(401);
  });
});

describe('GET /api/trips', () => {
  test('only returns the authenticated user\'s own trips, not other users\' trips', async () => {
    const userA = await registerUser({ email: 'usera@example.com' });
    const userB = await registerUser({ email: 'userb@example.com' });

    await request(app).post('/api/trips').set('Cookie', userA.cookie).send(validTrip({ name: 'A Trip 1' }));
    await request(app).post('/api/trips').set('Cookie', userA.cookie).send(validTrip({ name: 'A Trip 2' }));
    await request(app).post('/api/trips').set('Cookie', userB.cookie).send(validTrip({ name: 'B Trip 1' }));

    const resA = await request(app).get('/api/trips').set('Cookie', userA.cookie);
    const resB = await request(app).get('/api/trips').set('Cookie', userB.cookie);

    expect(resA.status).toBe(200);
    expect(resA.body).toHaveLength(2);
    expect(resA.body.every((t) => t.user === userA.user.id)).toBe(true);

    expect(resB.status).toBe(200);
    expect(resB.body).toHaveLength(1);
    expect(resB.body[0].name).toBe('B Trip 1');
  });

  test('rejects with no auth', async () => {
    const res = await request(app).get('/api/trips');
    expect(res.status).toBe(401);
  });
});

describe('single-trip ownership (GET/PUT/DELETE /api/trips/:id)', () => {
  const createTripForUserA = async (userA) => {
    const res = await request(app).post('/api/trips').set('Cookie', userA.cookie).send(validTrip());
    return res.body._id;
  };

  test('GET returns 404 (not 403) when the trip belongs to a different user', async () => {
    const userA = await registerUser({ email: 'usera@example.com' });
    const userB = await registerUser({ email: 'userb@example.com' });
    const tripId = await createTripForUserA(userA);

    const res = await request(app).get(`/api/trips/${tripId}`).set('Cookie', userB.cookie);

    expect(res.status).toBe(404);
    expect(res.status).not.toBe(403);
  });

  test('PUT returns 404 (not 403) when the trip belongs to a different user', async () => {
    const userA = await registerUser({ email: 'usera@example.com' });
    const userB = await registerUser({ email: 'userb@example.com' });
    const tripId = await createTripForUserA(userA);

    const res = await request(app)
      .put(`/api/trips/${tripId}`)
      .set('Cookie', userB.cookie)
      .send({ name: 'Hijacked Name' });

    expect(res.status).toBe(404);
    expect(res.status).not.toBe(403);
  });

  test('DELETE returns 404 (not 403) when the trip belongs to a different user', async () => {
    const userA = await registerUser({ email: 'usera@example.com' });
    const userB = await registerUser({ email: 'userb@example.com' });
    const tripId = await createTripForUserA(userA);

    const res = await request(app).delete(`/api/trips/${tripId}`).set('Cookie', userB.cookie);

    expect(res.status).toBe(404);
    expect(res.status).not.toBe(403);
  });

  test('GET succeeds for the owning user', async () => {
    const userA = await registerUser({ email: 'usera@example.com' });
    const tripId = await createTripForUserA(userA);

    const res = await request(app).get(`/api/trips/${tripId}`).set('Cookie', userA.cookie);

    expect(res.status).toBe(200);
    expect(res.body._id).toBe(tripId);
  });
});

describe('trip validation', () => {
  const post = async (cookie, body) => request(app).post('/api/trips').set('Cookie', cookie).send(body);

  test.each([
    ['hiking below 5 km/day', { type: 'foot-hiking', maxDistancePerDay: 4 }],
    ['hiking above 15 km/day', { type: 'foot-hiking', maxDistancePerDay: 16 }],
    ['cycling above 60 km/day', { type: 'cycling-regular', maxDistancePerDay: 61 }],
    ['latitude out of range', { startLocation: { coordinates: [0, 91], city: 'X', country: 'Y' } }],
    ['longitude out of range', { endLocation: { coordinates: [-181, 0], city: 'X', country: 'Y' } }],
    ['an invalid date', { startDate: 'not-a-date' }],
    ['end before start', { startDate: '2026-02-01', endDate: '2026-01-01' }],
    ['an unknown type', { type: 'teleport' }],
    ['an object where a string is expected', { name: { $gt: '' } }],
  ])('rejects %s with 400', async (_label, overrides) => {
    const { cookie } = await registerUser();
    const res = await post(cookie, validTrip(overrides));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test.each([
    ['hiking at 15 km/day', { type: 'foot-hiking', maxDistancePerDay: 15 }],
    ['cycling at 60 km/day (as a form string)', { type: 'cycling-regular', maxDistancePerDay: '60' }],
    ['driving with 0 km/day', { type: 'driving-car', maxDistancePerDay: 0 }],
  ])('accepts %s', async (_label, overrides) => {
    const { cookie } = await registerUser();
    const res = await post(cookie, validTrip(overrides));

    expect(res.status).toBe(201);
  });

  test('ignores a client-supplied user id', async () => {
    const { cookie, user } = await registerUser();
    const res = await post(cookie, validTrip({ user: '507f1f77bcf86cd799439011' }));

    expect(res.status).toBe(201);
    expect(res.body.user).toBe(user.id);
  });
});
