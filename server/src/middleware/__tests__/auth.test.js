const jwt = require('jsonwebtoken');
const User = require('../../features/users/user.model');
const auth = require('../auth');

describe('auth middleware', () => {
  test('rejects a request with no token with a 401 AppError', async () => {
    const req = { cookies: {}, header: () => undefined };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
    expect(err.message).toBe('Please authenticate.');
  });

  test('rejects a request with an invalid/expired token with a 401 AppError', async () => {
    const expiredToken = jwt.sign({ userId: 'someid' }, process.env.JWT_SECRET, { expiresIn: '-1s' });
    const req = { cookies: { token: expiredToken }, header: () => undefined };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
  });

  test('rejects a token signed with the wrong secret with a 401 AppError', async () => {
    const badToken = jwt.sign({ userId: 'someid' }, 'wrong-secret', { expiresIn: '1d' });
    const req = { cookies: { token: badToken }, header: () => undefined };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
  });

  test('accepts a valid token and attaches req.user', async () => {
    const user = new User({ name: 'Auth User', email: 'auth@example.com', password: 'password123' });
    await user.save();

    const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const req = { cookies: { token }, header: () => undefined };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(); // called with no error argument
    expect(req.user).toBeDefined();
    expect(req.user._id.toString()).toBe(user._id.toString());
  });

  test('ignores a Bearer token in the Authorization header (cookie-only auth)', async () => {
    const user = new User({ name: 'Header User', email: 'header@example.com', password: 'password123' });
    await user.save();

    const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1d' });
    const req = { cookies: {}, header: (name) => (name === 'Authorization' ? `Bearer ${token}` : undefined) };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
    expect(req.user).toBeUndefined();
  });

  test('rejects a valid token whose user no longer exists with a 401 AppError', async () => {
    const user = new User({ name: 'Deleted User', email: 'deleted@example.com', password: 'password123' });
    await user.save();
    const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1d' });
    await User.findByIdAndDelete(user._id);

    const req = { cookies: { token }, header: () => undefined };
    const res = {};
    const next = jest.fn();

    await auth(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
  });
});
