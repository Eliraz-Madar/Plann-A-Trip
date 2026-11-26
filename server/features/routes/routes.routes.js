const express = require('express');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const { directionsParams, directionsBody } = require('./routes.schemas');
const routesController = require('./routes.controller');

// Server-side proxy for OpenRouteService, so the ORS key never reaches the
// browser. Rate limited by the app-wide /api limiter in app.js.
const router = express.Router();

router.post(
  '/directions/:profile',
  auth,
  validate({ params: directionsParams, body: directionsBody }),
  routesController.getDirections
);

module.exports = router;
