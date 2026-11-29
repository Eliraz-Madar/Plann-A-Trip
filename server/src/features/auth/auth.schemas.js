const { z } = require('zod');
const validator = require('validator');

// Emails are normalized exactly as the previous express-validator
// normalizeEmail() did (trim, lower-case, and provider rules such as Gmail
// dot removal), so accounts registered before the zod migration still match.
const email = z
  .string({ error: 'A valid email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'A valid email is required' }))
  .transform((value) => validator.normalizeEmail(value) || value);

const registerBody = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(2, 'Name must be between 2 and 50 characters')
    .max(50, 'Name must be between 2 and 50 characters'),
  email,
  password: z
    .string({ error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters long'),
});

const loginBody = z.object({
  email,
  password: z
    .string({ error: 'Password is required' })
    .min(1, 'Password is required')
    .max(128, 'Invalid email or password'),
});

module.exports = { registerBody, loginBody };
