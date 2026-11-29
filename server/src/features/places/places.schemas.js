const { z } = require('zod');
const { CATEGORY_NAMES } = require('./places.categories');

// openpoiservice accepts buffers up to 2000 m.
const MAX_BUFFER_M = 2000;
const MAX_CATEGORIES = 8;
const MAX_LIMIT = 50;
// The server downsamples to 50 points; this only caps the request size.
const MAX_ROUTE_COORDINATES = 1000;

const category = z.enum(CATEGORY_NAMES, { error: `Each category must be one of: ${CATEGORY_NAMES.join(', ')}` });

const categoryList = z
  .array(category)
  .min(1, 'At least one category is required')
  .max(MAX_CATEGORIES, `At most ${MAX_CATEGORIES} categories per request`)
  .transform((list) => [...new Set(list)]);

// POST /api/pois/along-route
const alongRouteBody = z.strictObject({
  coordinates: z
    .array(z.tuple([
      z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
      z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
    ], { error: 'Coordinates must be [longitude, latitude]' }))
    .min(2, 'A route needs at least 2 coordinates')
    .max(MAX_ROUTE_COORDINATES, `At most ${MAX_ROUTE_COORDINATES} coordinates (downsample the route first)`),
  bufferMeters: z.number().int().min(50).max(MAX_BUFFER_M, `bufferMeters must be at most ${MAX_BUFFER_M}`).default(1000),
  categories: categoryList,
  limit: z.number().int().min(1).max(MAX_LIMIT).default(20),
});

// GET /api/pois?lat=&lng=&radius=&types=viewpoint,peak&limit=
const nearbyQuery = z.object({
  lat: z.coerce.number({ error: 'lat must be a number' }).min(-90).max(90),
  lng: z.coerce.number({ error: 'lng must be a number' }).min(-180).max(180),
  radius: z.coerce.number({ error: 'radius must be a number' }).int().min(50).max(MAX_BUFFER_M, `radius must be at most ${MAX_BUFFER_M} m`).default(1000),
  types: z
    .string({ error: 'types is required' })
    .transform((value) => value.split(',').map((t) => t.trim()).filter(Boolean))
    .pipe(categoryList),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(10),
});

module.exports = { alongRouteBody, nearbyQuery, MAX_BUFFER_M, MAX_LIMIT, MAX_ROUTE_COORDINATES };
