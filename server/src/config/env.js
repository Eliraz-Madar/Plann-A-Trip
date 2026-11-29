const { z } = require('zod');

const DEFAULT_ORS_BASE_URL = 'https://api.heigit.org';
const DEFAULT_CLIENT_ORIGIN = 'http://localhost:3000';
// Tried in order (starting with the last one that worked); the next is used
// when one is overloaded (429/5xx), times out, or is unreachable.
const DEFAULT_OVERPASS_URLS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
].join(',');
// OSM/Overpass usage policy: identify the application and how to reach it.
const DEFAULT_OVERPASS_USER_AGENT = 'trip-planner/1.0 (+https://github.com/Eliraz-Madar/trip-planner)';

const booleanFlag = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((value) => value === 'true' || value === '1');

// Number of reverse proxies in front of the app (Express "trust proxy" hop
// count). 0 = none (local dev). Behind Vercel rewrite -> Render it is 2.
const proxyHops = z.coerce
  .number({ error: 'must be a number of proxy hops (0, 1, 2, ...)' })
  .int('must be a whole number of proxy hops')
  .min(0)
  .max(10)
  .default(0);

const originList = z
  .string()
  .trim()
  .min(1)
  .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
  .pipe(z.array(z.url({ message: 'must be a comma-separated list of URLs' })).min(1));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string({ error: 'is required (e.g. mongodb://127.0.0.1:27017/trip-planner-dev)' }).trim().min(1, 'is required (e.g. mongodb://127.0.0.1:27017/trip-planner-dev)'),
  JWT_SECRET: z.string({ error: 'is required (at least 32 characters)' }).min(32, 'must be at least 32 characters long'),
  CLIENT_ORIGIN: originList.optional(),
  // "lax" works when client and API share a site (e.g. app.example.com +
  // api.example.com). Separate domains (Vercel + Render) need "none".
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TRUST_PROXY: proxyHops,
  // Temporary: log req.ip / X-Forwarded-For per request to verify TRUST_PROXY.
  LOG_CLIENT_IP: booleanFlag,
  ORS_BASE_URL: z.url().default(DEFAULT_ORS_BASE_URL),
  ORS_API_KEY: z.string({ error: 'is required (OpenRouteService / HeiGIT API key)' }).trim().min(1, 'is required (OpenRouteService / HeiGIT API key)'),
  OPENWEATHERMAP_API_KEY: z.string().trim().min(1).optional(),
  OVERPASS_URLS: z
    .string()
    .default(DEFAULT_OVERPASS_URLS)
    .transform((value) => value.split(',').map((url) => url.trim()).filter(Boolean))
    .pipe(z.array(z.url({ message: 'must be a comma-separated list of URLs' })).min(1)),
  OVERPASS_USER_AGENT: z.string().trim().min(1).default(DEFAULT_OVERPASS_USER_AGENT),
  UNSPLASH_API_KEY: z.string().trim().min(1).optional(),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && !env.CLIENT_ORIGIN) {
    ctx.addIssue({ code: 'custom', path: ['CLIENT_ORIGIN'], message: 'is required in production' });
  }
}).transform((env) => ({
  ...env,
  CLIENT_ORIGIN: env.CLIENT_ORIGIN || [DEFAULT_CLIENT_ORIGIN],
  isProduction: env.NODE_ENV === 'production',
}));

// Older deployments used MONGODB_URI / CLIENT_ORIGINS; keep accepting them
// so an existing .env or hosting config keeps working.
const LEGACY_NAMES = { MONGO_URI: 'MONGODB_URI', CLIENT_ORIGIN: 'CLIENT_ORIGINS' };

const withLegacyNames = (source) => {
  const merged = { ...source };
  for (const [name, legacy] of Object.entries(LEGACY_NAMES)) {
    if (!merged[name] && merged[legacy]) merged[name] = merged[legacy];
  }
  // Treat empty strings as unset so defaults/required checks apply.
  for (const key of Object.keys(merged)) {
    if (merged[key] === '') delete merged[key];
  }
  return merged;
};

const formatIssues = (error) => error.issues
  .map((issue) => `  - ${issue.path.join('.') || '(env)'}: ${issue.message}`)
  .join('\n');

let cached;

// Validated config for the running process. Throws if the environment is
// invalid; server.js calls loadEnv() first so a bad config fails at startup.
const getEnv = () => {
  if (cached) return cached;
  const result = envSchema.safeParse(withLegacyNames(process.env));
  if (!result.success) {
    const err = new Error(`Invalid environment configuration:\n${formatIssues(result.error)}`);
    err.name = 'EnvValidationError';
    throw err;
  }
  cached = result.data;
  return cached;
};

const loadEnv = () => {
  try {
    const env = getEnv();
    for (const [name, legacy] of Object.entries(LEGACY_NAMES)) {
      if (!process.env[name] && process.env[legacy]) {
        console.warn(`[env] ${legacy} is deprecated, rename it to ${name}.`);
      }
    }
    if (!env.OPENWEATHERMAP_API_KEY) console.warn('[env] OPENWEATHERMAP_API_KEY is not set; weather forecasts will be unavailable.');
    if (!env.UNSPLASH_API_KEY) console.warn('[env] UNSPLASH_API_KEY is not set; trip images will fall back to defaults.');
    return env;
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};

// Test helper: forget the cached config so a changed process.env is re-read.
const resetEnvCache = () => {
  cached = undefined;
};

module.exports = { getEnv, loadEnv, resetEnvCache, DEFAULT_ORS_BASE_URL };
