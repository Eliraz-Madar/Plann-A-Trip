// A thrown/next()'d AppError is the only way a route should communicate a
// failure to the client. The centralized error-handling middleware in
// app.js is the only place that turns this into an HTTP response, so every
// route gets the same { error: { message, code, details? } } shape.
class AppError extends Error {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {string} code - app-defined error code (e.g. 'VALIDATION_ERROR', 'NOT_FOUND')
   * @param {string} message - safe, generic, user-facing message (never raw exception text)
   * @param {Array<{field: string, message: string}>} [details] - only for 400 validation errors
   */
  constructor(statusCode, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isAppError = true;
  }

  static validation(message, details) {
    return new AppError(400, 'VALIDATION_ERROR', message, details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(401, 'UNAUTHORIZED', message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, 'NOT_FOUND', message);
  }

  static conflict(message) {
    return new AppError(409, 'CONFLICT', message);
  }

  static badGateway(message) {
    return new AppError(502, 'BAD_GATEWAY', message);
  }

  static serviceUnavailable(message) {
    return new AppError(503, 'SERVICE_UNAVAILABLE', message);
  }

  static gatewayTimeout(message) {
    return new AppError(504, 'GATEWAY_TIMEOUT', message);
  }

  static internal(message = 'Something went wrong. Please try again later.') {
    return new AppError(500, 'INTERNAL_ERROR', message);
  }
}

module.exports = AppError;
