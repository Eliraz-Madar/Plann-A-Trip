const AppError = require('../utils/AppError');

// validate({ body, query, params }) -- each value is a zod schema. On
// failure, responds 400 through the central error handler with the same
// { field, message } details shape the express-validator routes use. On
// success, the request part is replaced with the parsed (stripped) data.
const validate = (schemas) => (req, res, next) => {
  const details = [];

  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;

    const result = schema.safeParse(req[part]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        details.push({
          field: issue.path.length ? issue.path.join('.') : part,
          message: issue.message,
        });
      }
    } else {
      req[part] = result.data;
    }
  }

  if (details.length) {
    return next(AppError.validation('Validation failed', details));
  }

  next();
};

module.exports = validate;
