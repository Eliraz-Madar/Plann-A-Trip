const jwt = require('jsonwebtoken');
const { getEnv } = require('../../config/env');
const usersService = require('../users/users.service');
const { AUTH_TOKEN_TTL } = require('./auth.cookies');
const AppError = require('../../utils/AppError');

const INVALID_CREDENTIALS = 'Invalid email or password';

const signToken = (user) => jwt.sign({ userId: user._id }, getEnv().JWT_SECRET, { expiresIn: AUTH_TOKEN_TTL });

// Input is already validated and normalized by auth.schemas.
const register = async ({ name, email, password }) => {
  const existingUser = await usersService.findByEmail(email);
  if (existingUser) {
    throw AppError.conflict('An account with this email already exists');
  }

  const user = await usersService.create({ name, email, password });
  return { user: usersService.toPublicUser(user), token: signToken(user) };
};

// Same message for an unknown email and a wrong password, so the response
// doesn't reveal which accounts exist.
const login = async ({ email, password }) => {
  const user = await usersService.findByEmail(email, { withPassword: true });
  if (!user || !(await user.comparePassword(password))) {
    throw AppError.unauthorized(INVALID_CREDENTIALS);
  }

  return { user: usersService.toPublicUser(user), token: signToken(user) };
};

module.exports = { register, login };
