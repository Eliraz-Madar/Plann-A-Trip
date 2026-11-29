const { z } = require('zod');

const PROFILES = ['foot-hiking', 'cycling-regular', 'driving-car'];
const PREFERENCES = ['recommended', 'fastest', 'shortest'];
const MAX_POINTS = 50;

// [longitude, latitude] -- the order ORS expects.
const coordinate = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);

const directionsParams = z.object({
  profile: z.enum(PROFILES),
});

const directionsBody = z.strictObject({
  coordinates: z.array(coordinate).min(1).max(MAX_POINTS),
  preference: z.enum(PREFERENCES).default('recommended'),
  roundTrip: z.strictObject({
    length: z.number().positive().max(100000), // meters
    points: z.number().int().min(3).max(30).default(3),
    seed: z.number().int().min(0).max(1000).optional(),
  }).optional(),
}).superRefine((data, ctx) => {
  if (data.roundTrip && data.coordinates.length !== 1) {
    ctx.addIssue({ code: 'custom', path: ['coordinates'], message: 'A round trip takes exactly one start coordinate' });
  }
  if (!data.roundTrip && data.coordinates.length < 2) {
    ctx.addIssue({ code: 'custom', path: ['coordinates'], message: 'At least two coordinates are required' });
  }
});

module.exports = { directionsParams, directionsBody, PROFILES, MAX_POINTS };
