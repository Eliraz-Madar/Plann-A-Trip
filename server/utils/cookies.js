const AUTH_COOKIE_NAME = 'token';
const AUTH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// In production the frontend (Vercel) and backend (Render) are on different
// domains, so the auth cookie has to be sent cross-site. That requires
// sameSite: 'none', which browsers only honor when secure: true is also set.
// Locally, frontend and backend are both on localhost (different ports, same
// site for cookie purposes), so 'lax' + non-secure is correct and simpler.
const isProduction = process.env.NODE_ENV === 'production';

const getCookieOptions = (overrides = {}) => ({
  httpOnly: true,
  sameSite: isProduction ? 'none' : 'lax',
  secure: isProduction,
  path: '/',
  maxAge: AUTH_COOKIE_MAX_AGE,
  ...overrides,
});

const setAuthCookie = (res, token) => {
  if (!token) return;
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
};

const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
  });
};

module.exports = {
  AUTH_COOKIE_NAME,
  setAuthCookie,
  clearAuthCookie,
};
