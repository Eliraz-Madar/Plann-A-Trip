const { getEnv } = require('../../config/env');

const AUTH_COOKIE_NAME = 'token';
const AUTH_TOKEN_TTL = '1d';
const AUTH_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;

// sameSite comes from COOKIE_SAME_SITE (default "lax"). When the client and
// API live on different sites (e.g. Vercel + Render) it must be "none", which
// browsers only accept together with secure: true.
const baseCookieOptions = () => {
  const { isProduction, COOKIE_SAME_SITE } = getEnv();
  return {
    httpOnly: true,
    sameSite: COOKIE_SAME_SITE,
    secure: isProduction || COOKIE_SAME_SITE === 'none',
    path: '/',
  };
};

const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, { ...baseCookieOptions(), maxAge: AUTH_COOKIE_MAX_AGE });
};

const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, baseCookieOptions());
};

module.exports = {
  AUTH_COOKIE_NAME,
  AUTH_TOKEN_TTL,
  setAuthCookie,
  clearAuthCookie,
};
