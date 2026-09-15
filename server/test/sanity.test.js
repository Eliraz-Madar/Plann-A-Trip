const mongoose = require('mongoose');

test('jest harness runs and the in-memory MongoDB connection is ready', () => {
  expect(mongoose.connection.readyState).toBe(1);
});
