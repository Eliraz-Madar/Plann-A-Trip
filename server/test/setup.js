process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');

// app.js logs every request via console.log; that's fine in production but
// drowns out test output, so it's silenced here (test-harness concern only,
// not an app behavior change).
jest.spyOn(console, 'log').mockImplementation(() => {});

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
});
