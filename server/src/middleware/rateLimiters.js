const { rateLimit, MemoryStore } = require('express-rate-limit');
const AppError = require('../utils/AppError');

const WINDOW_MS = 15 * 60 * 1000;

const loginStore = new MemoryStore();
const registerStore = new MemoryStore();
const apiStore = new MemoryStore();

const tooManyRequests = (message) => (req, res, next) => {
  next(new AppError(429, 'TOO_MANY_REQUESTS', message));
};

// POST /login: 10 failed attempts per 15 minutes per IP. Successful
// logins don't count, so only guessing is throttled.
const loginLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  store: loginStore,
  handler: tooManyRequests('Too many login attempts. Please try again in a few minutes.'),
});

// POST /register: 10 requests per 15 minutes per IP (successes count, to
// limit bulk account creation).
const registerLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: registerStore,
  handler: tooManyRequests('Too many sign-up attempts. Please try again in a few minutes.'),
});

// Everything under /api: 100 requests per 15 minutes per IP.
const apiLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  store: apiStore,
  handler: tooManyRequests('Too many requests. Please slow down and try again shortly.'),
});

// Test helper: clear all counters between tests.
const resetRateLimits = () => {
  loginStore.resetAll();
  registerStore.resetAll();
  apiStore.resetAll();
};

module.exports = { loginLimiter, registerLimiter, apiLimiter, resetRateLimits };
