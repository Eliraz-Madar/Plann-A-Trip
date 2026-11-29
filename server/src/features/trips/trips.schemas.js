const { z } = require('zod');

const HIKING_TYPES = ['foot-hiking', 'hiking'];
const CYCLING_TYPES = ['cycling-regular', 'bicycling'];
const ALLOWED_TRIP_TYPES = [...HIKING_TYPES, ...CYCLING_TYPES, 'driving-car', 'driving'];
const MAX_POIS = 100;

// Matches the planner's rules (PlanTrip defaults + TripForm limits).
const HIKING_KM_PER_DAY = { min: 5, max: 15 };
const CYCLING_MAX_KM_PER_DAY = 60;

const longitude = z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180');
const latitude = z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90');

// GeoJSON order: [longitude, latitude]
const lngLat = z.tuple([longitude, latitude], { error: 'Coordinates must be [longitude, latitude]' });
// POIs are stored the Leaflet way: [latitude, longitude]
const latLng = z.tuple([latitude, longitude], { error: 'Location must be [latitude, longitude]' });

const requiredString = (label, max = 200) => z
  .string({ error: `${label} is required` })
  .trim()
  .min(1, `${label} is required`)
  .max(max, `${label} must be at most ${max} characters`);

const dateString = (label) => z
  .string({ error: `${label} must be a valid date` })
  .refine((value) => !Number.isNaN(Date.parse(value)), `${label} must be a valid date`);

// Form fields arrive as strings from <input type="number">, so they're
// coerced. Coercing a non-numeric value (or an object) yields NaN and fails.
const numberFromForm = () => z.coerce.number({ error: 'Must be a number' }).finite();

const location = (label) => z.object({
  type: z.literal('Point').optional(),
  coordinates: lngLat,
  city: requiredString(`${label} city`),
  country: requiredString(`${label} country`),
});

const pointOfInterest = z.object({
  id: requiredString('POI id'),
  name: requiredString('POI name', 300),
  type: requiredString('POI type'),
  location: latLng,
  description: z.string().max(2000).optional(),
  isDestination: z.boolean().optional(),
});

const optionalUrl = z.string().trim().max(2048).nullable().optional();

// Unknown fields are stripped (z.object default), so things like `user` or
// `_id` in the request body never reach the database.
const tripFields = z.object({
  name: requiredString('Name'),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(ALLOWED_TRIP_TYPES, { error: `Type must be one of: ${ALLOWED_TRIP_TYPES.join(', ')}` }),
  isMultiDay: z.boolean().optional(),
  isCircular: z.boolean().optional(),
  maxDistancePerDay: numberFromForm().min(0, 'Max distance per day cannot be negative').optional(),
  numberOfDays: numberFromForm().int().min(1).max(365).optional(),
  startLocation: location('Start location'),
  endLocation: location('End location'),
  route: z.object({
    type: z.literal('LineString').optional(),
    coordinates: z.array(lngLat).min(2, 'Route must have at least 2 coordinates'),
  }),
  dailyDistances: z.array(z.object({
    day: numberFromForm().int().min(1),
    distance: numberFromForm().min(0),
  })).optional(),
  totalDistance: numberFromForm().min(0, 'Total distance must be a non-negative number'),
  startDate: dateString('Start date'),
  endDate: dateString('End date'),
  image: optionalUrl,
  imageUrl: optionalUrl,
  pointsOfInterest: z.array(pointOfInterest).max(MAX_POIS, `pointsOfInterest cannot have more than ${MAX_POIS} entries`).optional(),
});

const checkTripRules = (trip, ctx) => {
  const { type, maxDistancePerDay: maxKm } = trip;

  if (maxKm !== undefined && type !== undefined) {
    if (HIKING_TYPES.includes(type) && (maxKm < HIKING_KM_PER_DAY.min || maxKm > HIKING_KM_PER_DAY.max)) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxDistancePerDay'],
        message: `Hiking trips must be between ${HIKING_KM_PER_DAY.min} and ${HIKING_KM_PER_DAY.max} km per day`,
      });
    }
    if (CYCLING_TYPES.includes(type) && (maxKm <= 0 || maxKm > CYCLING_MAX_KM_PER_DAY)) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxDistancePerDay'],
        message: `Cycling trips must be at most ${CYCLING_MAX_KM_PER_DAY} km per day`,
      });
    }
  }

  if (trip.startDate && trip.endDate && Date.parse(trip.endDate) < Date.parse(trip.startDate)) {
    ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'End date cannot be before start date' });
  }
};

const createTripBody = tripFields.superRefine(checkTripRules);

// PUT allows partial updates, so every field is optional.
const updateTripBody = tripFields.partial().superRefine(checkTripRules);

const tripIdParams = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid trip id'),
});

module.exports = {
  createTripBody,
  updateTripBody,
  tripIdParams,
  ALLOWED_TRIP_TYPES,
  HIKING_KM_PER_DAY,
  CYCLING_MAX_KM_PER_DAY,
};
