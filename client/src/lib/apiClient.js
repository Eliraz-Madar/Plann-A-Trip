import axios from 'axios';

// API base. Defaults to the same-origin "/api": in production Vercel
// rewrites /api/* to the Render backend (client/vercel.json), and in
// development the CRA "proxy" in package.json forwards it to :5000. Same
// origin means the auth cookie works with sameSite=lax.
// An absolute REACT_APP_API_URL without a trailing /api (the old format,
// e.g. http://localhost:5000) gets /api appended so existing .env files work.
const resolveBaseURL = (value = '/api') => {
  const trimmed = value.replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
};

// The single axios instance for talking to our backend. withCredentials
// sends the httpOnly auth cookie; nothing auth-related is stored client-side.
const apiClient = axios.create({
  baseURL: resolveBaseURL(process.env.REACT_APP_API_URL || undefined),
  withCredentials: true,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default apiClient;
