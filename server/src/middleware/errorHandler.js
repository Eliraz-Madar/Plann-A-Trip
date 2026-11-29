const AppError = require('../utils/AppError');
const { getEnv } = require('../config/env');

const notFound = (req, res, next) => {
  console.log(`404 - Route not found: ${req.method} ${req.originalUrl}`);
  next(AppError.notFound('Route not found'));
};

// Converts known non-AppError errors into AppErrors with safe messages.
const normalizeError = (err) => {
  if (err instanceof AppError) return err;

  if (err && err.message === 'Not allowed by CORS') {
    return new AppError(403, 'FORBIDDEN', 'Origin not allowed');
  }

  // body-parser errors
  if (err && err.type === 'entity.too.large') {
    return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }
  if (err && err.type === 'entity.parse.failed') {
    return AppError.validation('Request body is not valid JSON');
  }

  // Mongoose validation/cast errors thrown directly (e.g. from a .save()).
  if (err && err.name === 'ValidationError' && err.errors) {
    const details = Object.keys(err.errors).map((field) => ({
      field,
      message: err.errors[field].message,
    }));
    return AppError.validation('Validation failed', details);
  }
  if (err && err.name === 'CastError') {
    return AppError.validation('Invalid identifier');
  }

  return null;
};

// Centralized error-shaping middleware -- the ONLY place that builds an
// error HTTP response: { error: { message, code, details? } }.
// The full error is always logged server-side. The client gets either an
// AppError's deliberate message or a generic fallback -- never raw
// exception text, and a stack trace only outside production.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const appError = normalizeError(err);

  if (!appError || appError.statusCode >= 500) {
    console.error('Error handling request:', err);
  }

  const status = appError ? appError.statusCode : 500;
  const body = {
    error: appError
      ? { message: appError.message, code: appError.code }
      : { message: 'Something went wrong. Please try again later.', code: 'INTERNAL_ERROR' },
  };
  if (appError?.details) body.error.details = appError.details;

  let isProduction = true;
  try {
    isProduction = getEnv().isProduction;
  } catch (envErr) {
    // Fail closed: if config can't be read, behave like production.
  }
  if (!isProduction && !appError && err?.stack) {
    body.error.stack = err.stack;
  }

  return res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
