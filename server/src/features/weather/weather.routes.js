const express = require('express');
const { z } = require('zod');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const asyncHandler = require('../../utils/asyncHandler');
const weatherController = require('./weather.controller');

// Server-side proxy for OpenWeatherMap, so the API key stays off the client.
const router = express.Router();

const forecastQuery = z.object({
  lat: z.coerce.number({ error: 'lat must be a number' }).min(-90).max(90),
  lon: z.coerce.number({ error: 'lon must be a number' }).min(-180).max(180),
});

router.get('/forecast', auth, validate({ query: forecastQuery }), asyncHandler(weatherController.getForecast));

module.exports = router;
