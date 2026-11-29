require('dotenv').config();

const { loadEnv } = require('./config/env');
const { connectDB } = require('./config/db');

const env = loadEnv();

const start = async () => {
  try {
    await connectDB(env.MONGO_URI);
  } catch (err) {
    console.error(`Could not connect to MongoDB: ${err.message}`);
    console.error('Check that MongoDB is running and MONGO_URI in .env is correct.');
    process.exit(1);
  }

  const app = require('./app');
  app.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT}`);
    console.log(`Environment: ${env.NODE_ENV}`);
  });
};

start();
