# Deployment Guide

The app is deployed as three pieces, all on free tiers:

- **Frontend** → [Vercel](https://vercel.com) — live at https://trip-planner-chi-mocha.vercel.app/
- **Backend** → [Render](https://render.com) — live at https://trip-planner-3e5q.onrender.com/
- **Database** → [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) — M0 free cluster

Frontend and backend live on different domains, but the browser never talks to Render directly: `client/vercel.json` rewrites `/api/*` (and `/uploads/*`) on the Vercel domain to the Render backend. To the browser the API is **same-origin**, so the auth cookie is first-party and works with the default `sameSite: "lax"`.

**Why no CSRF tokens:** with `SameSite=Lax`, the browser doesn't send the auth cookie on cross-site POST/PUT/DELETE requests (or cross-site `fetch`/XHR), which covers the classic CSRF attack. All state-changing endpoints are non-GET. CSRF tokens would only become necessary if the cookie had to be `SameSite=None` again (i.e. the client calling Render directly from another site) — don't do that; keep the rewrite.

## 1. Set up MongoDB Atlas

1. Sign up at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas/register) (no card needed)
2. Create a free **M0** cluster
3. **Database Access** → add a database user (username + password)
4. **Network Access** → allow access from anywhere (`0.0.0.0/0`) — Render's free tier has no fixed IP to allowlist instead
5. **Connect** → **Drivers** → copy the connection string and add your database name before the `?`, e.g.:
   ```
   mongodb+srv://<user>:<pass>@cluster0.xxxxx.mongodb.net/trip-planner?retryWrites=true&w=majority
   ```

## 2. Deploy the backend (Render)

1. Sign up at [render.com](https://render.com) with GitHub
2. **New +** → **Web Service** → connect this repo
3. Settings:
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
4. Add these environment variables:

   | Variable | Value |
   |---|---|
   | `MONGO_URI` | Your Atlas connection string from step 1 (the old name `MONGODB_URI` still works) |
   | `JWT_SECRET` | A random string of **at least 32 characters** — the server refuses to start otherwise |
   | `CLIENT_ORIGIN` | Your Vercel URL (add this after step 3; comma-separate several). The old name `CLIENT_ORIGINS` still works |
   | `COOKIE_SAME_SITE` | Leave unset (defaults to `lax`). `none` is **not** needed with the Vercel rewrite |
   | `TRUST_PROXY` | `2` — number of proxies in front of the app (Vercel rewrite + Render's load balancer). Needed so rate limits are per user, not per Vercel IP. See "Verify the client IP" below |
   | `UNSPLASH_API_KEY` | From [Unsplash Developers](https://unsplash.com/developers) |
   | `OPENWEATHERMAP_API_KEY` | From [OpenWeatherMap](https://home.openweathermap.org/users/sign_up) — weather is now fetched by the server |
   | `ORS_API_KEY` | From [OpenRouteService / HeiGIT](https://openrouteservice.org/dev/#/signup) — **required, the server won't start without it** |
   | `ORS_BASE_URL` | Optional, defaults to `https://api.heigit.org` |
   | `NODE_ENV` | `production` — **Render doesn't set this automatically, add it yourself** |

5. Deploy, then note the URL Render gives you — you'll need it in the next step

## 3. Deploy the frontend (Vercel)

1. Sign up at [vercel.com](https://vercel.com) with GitHub
2. **Add New** → **Project** → import this repo
3. Settings:
   - Root Directory: `client`
   - Framework Preset: Create React App (auto-detected)
4. Add these environment variables:

   | Variable | Value |
   |---|---|
   | `REACT_APP_API_URL` | **Leave unset** — the app calls the same-origin `/api`, which `vercel.json` rewrites to Render. (Remove it if it's set to the Render URL from an older setup, or the cookie becomes cross-site again.) |

   If your Render URL differs from the one in `client/vercel.json`, update the two `destination` URLs there.

5. Deploy, then note the Vercel URL you get

## 4. Connect the two

Go back to Render and set `CLIENT_ORIGIN` to your exact Vercel URL (including `https://`, no trailing slash). It's still needed with the rewrite: browsers send an `Origin` header on POSTs, Vercel forwards it, and the server checks it. Render redeploys automatically when you save the change.

## 5. Verify it worked

Visit your Vercel URL and try registering an account. If you get a CORS or cookie error in the browser console, double-check `CLIENT_ORIGIN` matches exactly, `NODE_ENV=production` is set on Render, and the Network tab shows requests going to `https://<your-vercel-app>/api/...` (not to `onrender.com`).

### Verify the client IP (rate limiting behind proxies)

Rate limits are per IP, so the server must see each user's real IP, not Vercel's. To check `TRUST_PROXY`:

1. On Render set `LOG_CLIENT_IP=true` and redeploy.
2. Load the site and log in once, then open Render's logs. Each request logs a line like
   `[client-ip] req.ip=… ips=[…] x-forwarded-for="…" socket=…`.
3. `req.ip` should be **your own public IP** (compare with e.g. https://ifconfig.me).
   - If it shows a Vercel/Render address instead, increase `TRUST_PROXY` by 1.
   - If you can make it show a fake IP by sending your own `X-Forwarded-For` header (`curl -H "X-Forwarded-For: 1.2.3.4" https://<vercel-app>/api/health`), decrease it.
4. Remove `LOG_CLIENT_IP` (or set it to `false`) once it's right.

---

**Note on API keys:** generate fresh keys for `JWT_SECRET`, `UNSPLASH_API_KEY`, `OPENWEATHERMAP_API_KEY`, and `ORS_API_KEY` rather than reusing local development keys — treat production credentials as separate from whatever you use locally.

## What CI does

`.github/workflows/ci.yml` runs on every push to `main`: installs dependencies, runs the test suite, and builds the client. It doesn't deploy anything — Render and Vercel each deploy independently on push once connected, so CI and deployment are separate.