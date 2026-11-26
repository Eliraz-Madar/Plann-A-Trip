# Deployment Guide

The app is deployed as three pieces, all on free tiers:

- **Frontend** → [Vercel](https://vercel.com) — live at https://trip-planner-chi-mocha.vercel.app/
- **Backend** → [Render](https://render.com) — live at https://trip-planner-3e5q.onrender.com/
- **Database** → [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) — M0 free cluster

Frontend and backend live on different domains, which is normal for this setup — it's already handled in code as long as `NODE_ENV=production` is set on Render (see below).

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
   | `MONGODB_URI` | Your Atlas connection string from step 1 |
   | `JWT_SECRET` | Any long random string |
   | `CLIENT_ORIGINS` | Your Vercel URL (add this after step 3) |
   | `UNSPLASH_API_KEY` | From [Unsplash Developers](https://unsplash.com/developers) |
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
   | `REACT_APP_API_URL` | Your Render URL from step 2 |
   | `REACT_APP_WEATHER_API_KEY` | From [OpenWeatherMap](https://home.openweathermap.org/users/sign_up) |

5. Deploy, then note the Vercel URL you get

## 4. Connect the two

Go back to Render and set `CLIENT_ORIGINS` to your exact Vercel URL (including `https://`, no trailing slash). Render redeploys automatically when you save the change.

## 5. Verify it worked

Visit your Vercel URL and try registering an account. If you get a CORS or cookie error in the browser console, double-check `CLIENT_ORIGINS` matches exactly and that `NODE_ENV=production` is actually set on Render.

---

**Note on API keys:** generate fresh keys for `JWT_SECRET`, `UNSPLASH_API_KEY`, `REACT_APP_WEATHER_API_KEY`, and `ORS_API_KEY` rather than reusing local development keys — treat production credentials as separate from whatever you use locally.

## What CI does

`.github/workflows/ci.yml` runs on every push to `main`: installs dependencies, runs the test suite, and builds the client. It doesn't deploy anything — Render and Vercel each deploy independently on push once connected, so CI and deployment are separate.