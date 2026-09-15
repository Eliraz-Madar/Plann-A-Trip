const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AUTH_COOKIE_NAME } = require('../utils/cookies');
const AppError = require('../utils/AppError');

const auth = async (req, res, next) => {
  try {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    const authHeader = req.header('Authorization');
    const token = cookieToken || (authHeader && authHeader.startsWith('Bearer ') ? authHeader.replace('Bearer ', '') : null);

    if (!token) {
      throw new Error('Missing token');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user) {
      throw new Error('User not found');
    }

    req.token = token;
    req.user = user;
    next();
  } catch (error) {
    next(AppError.unauthorized('Please authenticate.'));
  }
};

module.exports = auth;
