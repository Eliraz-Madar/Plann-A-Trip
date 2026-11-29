const mongoose = require('mongoose');

mongoose.set('strictQuery', true);

// Strips credentials so the URI can be logged safely.
const redactUri = (uri) => uri.replace(/\/\/([^@/]+)@/, '//***@');

const connectDB = async (uri) => {
  console.log(`Connecting to MongoDB at ${redactUri(uri)} ...`);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`Connected to MongoDB (database: ${mongoose.connection.name})`);
  return mongoose.connection;
};

module.exports = { connectDB, redactUri };
