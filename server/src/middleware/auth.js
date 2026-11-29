const jwt = require('jsonwebtoken');
const { getEnv } = require('../config/env');
const usersService = require('../features/users/users.service');
const { AUTH_COOKIE_NAME } = require('../features/auth/auth.cookies');
const AppError = require('../utils/AppError');

// Reads the JWT from the httpOnly auth cookie only, verifies it and
// attaches the user. Any failure is a generic 401.
const auth = async (req, res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new Error('Missing token');
    }

    const decoded = jwt.verify(token, getEnv().JWT_SECRET);
    const user = await usersService.findById(decoded.userId);
    if (!user) {
      throw new Error('User not found');
    }

    req.user = user;
    next();
  } catch (error) {
    next(AppError.unauthorized('Please authenticate.'));
  }
};

module.exports = auth;
