# Trip Planner

A full-stack trip planning app for cyclists and hikers — plan a route, see the weather along the way, discover points of interest, and save the trip for later.

**[Live demo →](https://trip-planner-chi-mocha.vercel.app/)**

![Home page](docs/screenshots/main_page.png)

## Why I built this

This started as a school project. Once the core features worked, I kept going — treating it as a chance to take something from "working demo" to a project I'd actually be comfortable showing in a portfolio review: adding real authentication security, a proper test suite, CI, a live deployment, and cleaning up the rough edges that don't show up until you actually try to break your own app.

## Screenshots

| Plan a trip | Login |
|---|---|
| ![Plan a trip](docs/screenshots/plan_trip_page.png) | ![Login](docs/screenshots/login.png) |

| My Trips | Register |
|---|---|
| ![My Trips](docs/screenshots/my_trips_page.png) | ![Register](docs/screenshots/Register.png) |

## Features

- **Route planning** for cycling, hiking, and road trips, with activity-specific constraints (e.g. hiking trips default to circular routes; cycling auto-adjusts trip length to stay under a daily distance cap)
- **Weather forecasts** for the trip's start location, shown alongside the route
- **Points of interest** discovered along the way and grouped by category
- **Saved trips** — register, plan, save, and revisit trips from "My Trips"
- **Location-themed images** for each trip, with a local fallback if the image service is unavailable

## Tech stack

**Frontend:** React, Material-UI, Leaflet (maps), React Router
**Backend:** Express, MongoDB/Mongoose, JWT auth via httpOnly cookies
**External APIs:** OpenRouteService (routing), OpenWeather (forecasts), Unsplash (images)
**Testing/CI:** Jest + Supertest (server), React Testing Library (client), GitHub Actions

## Getting started locally

```bash
git clone https://github.com/Eliraz-Madar/trip-planner.git
cd trip-planner

# Backend
cd server
npm install
cp .env.example .env   # fill in your own values, see below
npm run dev

# Frontend (new terminal)
cd client
npm install
cp .env.example .env   # fill in your own values, see below
npm start
```

The app runs at `http://localhost:3000` (frontend) and `http://localhost:5000` (backend).

### Environment variables

You'll need your own API keys — the app won't run without them. `.env.example` in both `server/` and `client/` lists exactly what's needed; the short version:

| Where | Variable | Get it from |
|---|---|---|
| server | `MONGODB_URI` | A local MongoDB instance, or a free [Atlas](https://www.mongodb.com/cloud/atlas) cluster |
| server | `JWT_SECRET` | Any long random string |
| server | `ORS_API_KEY` | [OpenRouteService](https://openrouteservice.org/dev/#/signup) (free tier; calls go to `api.heigit.org` via the backend) |
| client | `REACT_APP_WEATHER_API_KEY` | [OpenWeatherMap](https://home.openweathermap.org/users/sign_up) (free tier) |
| server | `UNSPLASH_API_KEY` | [Unsplash Developers](https://unsplash.com/developers) (free tier) |

Want to deploy your own copy instead of running locally? See [`DEPLOYMENT.md`](./DEPLOYMENT.md).

## How auth works

Registering or logging in sets an httpOnly cookie — the token never touches client-side JavaScript or localStorage, which avoids XSS-based token theft. Every protected route (trip CRUD, etc.) checks that cookie server-side and scopes results to the logged-in user.

## API overview

| Method | Endpoint | Auth required |
|---|---|---|
| POST | `/api/auth/register` | No |
| POST | `/api/auth/login` | No |
| POST | `/api/auth/logout` | Yes |
| GET | `/api/auth/me` | Yes |
| GET | `/api/trips` | Yes |
| POST | `/api/trips` | Yes |
| GET / PUT / DELETE | `/api/trips/:id` | Yes (owner only) |
| GET | `/api/images/search` | Yes |
| POST | `/api/upload` | Yes |

All error responses share one shape: `{ error: { message, code, details? } }`.

## Known limitations

- Free-tier hosting means the backend spins down after ~15 minutes of inactivity — the first request after a while will be slow (~1 min cold start)
- Overpass (POI data) is a shared public instance and can occasionally be slow or rate-limited
- Very long routes are decimated for map display to stay smooth, though the underlying distance calculations always use the full route

## Project structure

```
trip-planner/
├── client/                  # React frontend
│   ├── src/
│   │   ├── components/      # Reusable UI (Navbar, trip components, etc.)
│   │   ├── contexts/        # AuthContext
│   │   ├── hooks/           # useTripPlanner, useTripImage, useDayAdjustment
│   │   ├── pages/           # Home, Login, Register, PlanTrip, MyTrips
│   │   ├── services/        # API calls (route, weather, POI, images, trips)
│   │   └── utils/           # Pure helpers (location, payload building, etc.)
│   └── package.json
└── server/                  # Express backend
    ├── controllers/         # Trip CRUD logic
    ├── middleware/          # Auth, ownership checks
    ├── models/              # User, Trip (Mongoose schemas)
    ├── routes/              # auth, trips, images, upload
    ├── utils/               # AppError, cookies
    └── package.json
```

## Testing

```bash
# Server
cd server && npm test

# Client
cd client && npm test
```

## License

Built for educational purposes. Please respect the terms of service and rate limits of the external APIs used.