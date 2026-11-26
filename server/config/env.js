const { z } = require('zod');

// Startup env validation. Task C extends this schema with the rest of the
// app's variables (JWT_SECRET, MONGODB_URI, ...); for now it covers the
// OpenRouteService proxy.

const DEFAULT_ORS_BASE_URL = 'https://api.heigit.org';

const envSchema = z.object({
  ORS_BASE_URL: z.url().default(DEFAULT_ORS_BASE_URL),
  ORS_API_KEY: z.string().trim().min(1, 'is required (OpenRouteService / HeiGIT API key)'),
});

// Validates process.env and exits with a readable message if anything is
// missing or malformed. Called once from server.js before the app starts.
const loadEnv = (source = process.env) => {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
    console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
    process.exit(1);
  }

  return result.data;
};

module.exports = { loadEnv, DEFAULT_ORS_BASE_URL };
