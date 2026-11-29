const request = require('supertest');
const { resetEnvCache } = require('../src/config/env');

// Simulates the production chain: browser -> Vercel rewrite -> Render proxy
// -> app. Vercel puts the client IP in X-Forwarded-For and Render appends
// the Vercel egress IP, so the app sees "client, vercel" from a Render peer.
const CLIENT_A = '203.0.113.7';
const CLIENT_B = '198.51.100.23';
const VERCEL_EGRESS = '76.76.21.21';
const xff = (client) => `${client}, ${VERCEL_EGRESS}`;

const loadApp = (env) => {
  let app;
  Object.assign(process.env, env);
  resetEnvCache();
  jest.isolateModules(() => {
    app = require('../src/app');
  });
  return app;
};

describe('TRUST_PROXY hop count', () => {
  let logSpy;

  beforeEach(() => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    delete process.env.TRUST_PROXY;
    delete process.env.LOG_CLIENT_IP;
    resetEnvCache();
    logSpy.mockRestore();
  });

  const loggedIp = () => {
    const line = logSpy.mock.calls.map(([msg]) => String(msg)).find((msg) => msg.startsWith('[client-ip]'));
    return line && line.match(/req\.ip=(\S+)/)[1];
  };

  test('TRUST_PROXY=2 resolves req.ip to the real client behind Vercel + Render', async () => {
    const app = loadApp({ TRUST_PROXY: '2', LOG_CLIENT_IP: 'true' });
    await request(app).get('/api/health').set('X-Forwarded-For', xff(CLIENT_A));
    expect(loggedIp()).toBe(CLIENT_A);
  });

  test('TRUST_PROXY=1 would wrongly see every user as the Vercel egress IP', async () => {
    const app = loadApp({ TRUST_PROXY: '1', LOG_CLIENT_IP: 'true' });
    await request(app).get('/api/health').set('X-Forwarded-For', xff(CLIENT_A));
    expect(loggedIp()).toBe(VERCEL_EGRESS);
  });

  test('a client cannot spoof its IP by prepending its own X-Forwarded-For entry', async () => {
    const app = loadApp({ TRUST_PROXY: '2', LOG_CLIENT_IP: 'true' });
    await request(app).get('/api/health').set('X-Forwarded-For', `1.2.3.4, ${xff(CLIENT_A)}`);
    expect(loggedIp()).toBe(CLIENT_A);
  });

  test('with TRUST_PROXY=2 the login limiter is per client, not shared via Vercel', async () => {
    const app = loadApp({ TRUST_PROXY: '2' });
    // Invalid bodies fail validation (400) before touching the DB, and
    // failed requests count toward the login limit.
    const attempt = (client) => request(app).post('/api/auth/login').set('X-Forwarded-For', xff(client)).send({ email: 'x' });

    for (let i = 0; i < 10; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await attempt(CLIENT_A);
    }

    expect((await attempt(CLIENT_A)).status).toBe(429);
    expect((await attempt(CLIENT_B)).status).toBe(400);
  });

  test('rejects a non-numeric TRUST_PROXY', () => {
    expect(() => loadApp({ TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });
});
