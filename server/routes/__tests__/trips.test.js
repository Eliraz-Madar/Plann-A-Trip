const request = require('supertest');
const app = require('../../app');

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
