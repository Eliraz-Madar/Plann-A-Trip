const AppError = require('../utils/AppError');

// validate({ body, query, params }) -- each value is a zod schema. On
// failure, responds 400 through the central error handler with
// details: [{ field, message }]. On success, the request part is replaced
// with the parsed (stripped / normalized) data, so handlers never see raw input.
const validate = (schemas) => (req, res, next) => {
  const details = [];

  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;

    const result = schema.safeParse(req[part] ?? {});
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
