const authService = require('./auth.service');
const usersService = require('../users/users.service');
const { setAuthCookie, clearAuthCookie } = require('./auth.cookies');

exports.register = async (req, res) => {
  const { user, token } = await authService.register(req.body);
  setAuthCookie(res, token);
  res.status(201).json({ user });
};

exports.login = async (req, res) => {
  const { user, token } = await authService.login(req.body);
  setAuthCookie(res, token);
  res.json({ user });
};

exports.me = async (req, res) => {
  res.json({ user: usersService.toPublicUser(req.user) });
};

exports.logout = async (req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully' });
};
