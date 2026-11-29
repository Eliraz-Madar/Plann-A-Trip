// Wraps an async route handler so a rejected promise goes to next(err) and
// reaches the central error handler, without try/catch in every controller.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
