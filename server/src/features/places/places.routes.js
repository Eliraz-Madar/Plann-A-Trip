const express = require('express');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const asyncHandler = require('../../utils/asyncHandler');
const { alongRouteBody, nearbyQuery } = require('./places.schemas');
const placesController = require('./places.controller');

// Points of interest: ORS openpoiservice first, Overpass as fallback,
// cached in MongoDB for 24h. Rate limited by the app-wide /api limiter.
const router = express.Router();

router.post('/along-route', auth, validate({ body: alongRouteBody }), asyncHandler(placesController.findAlongRoute));
router.get('/', auth, validate({ query: nearbyQuery }), asyncHandler(placesController.findNearby));

module.exports = router;
