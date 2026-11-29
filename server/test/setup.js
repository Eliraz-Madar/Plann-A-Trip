// Test config, set before anything reads it via config/env.getEnv().
// CI passes its own values (see .github/workflows/ci.yml); these defaults
// keep `npm test` working locally without a .env.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-that-is-at-least-32-chars';
process.env.ORS_API_KEY = process.env.ORS_API_KEY || 'test-ors-key';
process.env.ORS_BASE_URL = process.env.ORS_BASE_URL || 'https://api.heigit.org';
process.env.OPENWEATHERMAP_API_KEY = process.env.OPENWEATHERMAP_API_KEY || 'test-owm-key';
process.env.UNSPLASH_API_KEY = process.env.UNSPLASH_API_KEY || 'test-unsplash-key';
process.env.CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
// Tests assert the default cookie policy and direct (unproxied) client IPs.
process.env.COOKIE_SAME_SITE = 'lax';
delete process.env.TRUST_PROXY;

const mongoose = require('mongoose');
const { resetRateLimits } = require('../src/middleware/rateLimiters');

// app.js logs every request via console.log; that's fine in production but
// drowns out test output, so it's silenced here (test-harness concern only,
// not an app behavior change).
jest.spyOn(console, 'log').mockImplementation(() => {});

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
});

afterEach(async () => {
  resetRateLimits();
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
});
