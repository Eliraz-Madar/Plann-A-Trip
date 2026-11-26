const express = require('express');
const cors = require('cors');
const path = require('path');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const AppError = require('./utils/AppError');

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGINS || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path} - ${new Date().toISOString()}`);
  next();
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/trips', require('./routes/trips'));
app.use('/api/images', require('./routes/images'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/routes', require('./features/routes/routes.routes'));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/test', (req, res) => {
  res.json({ message: 'Server is working!' });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('*', (req, res) => {
  console.log(`404 - Route not found: ${req.method} ${req.originalUrl}`);
  res.status(404).json({ error: { message: 'Route not found', code: 'NOT_FOUND' } });
});

// Centralized error-shaping middleware -- the ONLY place that builds an
// error HTTP response. Every route hands its failures here via next(err)
// (or by throwing an AppError), instead of each one hand-rolling its own
// res.status(...).json(...) shape. This is what keeps every route's error
// response consistent: { error: { message, code, details? } }.
//
// The full error (message, stack) is always logged server-side; `message`
// sent to the client is either an AppError's own safe, deliberate message,
// or a generic fallback -- never a raw exception/driver error string.
app.use((err, req, res, next) => {
  console.error('Error handling request:', err);

  if (err instanceof AppError) {
    const body = { error: { message: err.message, code: err.code } };
    if (err.details) body.error.details = err.details;
    return res.status(err.statusCode).json(body);
  }

  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: { message: 'Origin not allowed', code: 'FORBIDDEN' } });
  }

  // Mongoose validation/cast errors thrown directly (e.g. from a .save()
  // that isn't wrapped in an AppError) -- normalize them into the same
  // contract rather than leaking Mongoose's own error shape/text.
  if (err && err.name === 'ValidationError' && err.errors) {
    const details = Object.keys(err.errors).map((field) => ({
      field,
      message: err.errors[field].message,
    }));
    return res.status(400).json({ error: { message: 'Validation failed', code: 'VALIDATION_ERROR', details } });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: { message: 'Invalid identifier', code: 'VALIDATION_ERROR' } });
  }

  // Unknown/unexpected error -- never forward err.message to the client.
  return res.status(500).json({ error: { message: 'Something went wrong. Please try again later.', code: 'INTERNAL_ERROR' } });
});

module.exports = app;
