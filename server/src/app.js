const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { getEnv } = require('./config/env');
const { UPLOADS_DIR } = require('./config/paths');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const env = getEnv();
const app = express();

app.disable('x-powered-by');
if (env.TRUST_PROXY > 0) {
  // Trust exactly TRUST_PROXY hops of X-Forwarded-For, so req.ip (the rate
  // limiters' key) is the real client IP. Vercel rewrite -> Render = 2 hops;
  // trusting fewer makes every user share Vercel's IP, trusting more lets
  // clients spoof their IP.
  app.set('trust proxy', env.TRUST_PROXY);
}

if (env.LOG_CLIENT_IP) {
  // TEMPORARY debug aid for checking TRUST_PROXY after a deploy. Remove once verified.
  app.use((req, res, next) => {
    console.log(`[client-ip] req.ip=${req.ip} ips=${JSON.stringify(req.ips)} `
      + `x-forwarded-for=${JSON.stringify(req.headers['x-forwarded-for'] || null)} socket=${req.socket.remoteAddress}`);
    next();
  });
}

// This server only returns JSON and uploaded images; the React app (and
// its map tiles) is served separately, so helmet's default CSP is fine here.
app.use(helmet());

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || env.CLIENT_ORIGIN.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));

app.use(cookieParser());
// A saved trip carries its full route geometry, which can be well over
// 100kb for long routes, so /api/trips gets a larger body limit.
app.use('/api/trips', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path} - ${new Date().toISOString()}`);
  next();
});

app.use('/api', apiLimiter);

app.use('/api/auth', require('./features/auth/auth.routes'));
app.use('/api/trips', require('./features/trips/trips.routes'));
app.use('/api/images', require('./features/images/images.routes'));
app.use('/api/upload', require('./features/uploads/uploads.routes'));
app.use('/api/routes', require('./features/routes/routes.routes'));
app.use('/api/weather', require('./features/weather/weather.routes'));
app.use('/api/pois', require('./features/places/places.routes'));

// Uploaded images are embedded by the client from another origin.
app.use('/uploads', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), express.static(UPLOADS_DIR));

app.get('/api/test', (req, res) => {
  res.json({ message: 'Server is working!' });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('*', notFound);
app.use(errorHandler);

module.exports = app;
