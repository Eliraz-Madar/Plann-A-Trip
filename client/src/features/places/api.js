import apiClient from '../../lib/apiClient';

// The server gives up after 15s (returning partial results or a clean 503).
const PLACES_TIMEOUT_MS = 20000;
// Keeps the request body small; the server downsamples further (to 50 points).
const MAX_ROUTE_POINTS = 200;

const thin = (coordinates, max) => {
  if (coordinates.length <= max) return coordinates;
  const step = (coordinates.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => coordinates[Math.round(i * step)]);
};

/**
 * Points of interest along a route (POST /api/pois/along-route).
 * @param {Object} params
 * @param {Array} params.route - [lat, lng] points (Leaflet order)
 * @param {string[]} params.categories - e.g. ['viewpoint', 'peak']
 * @param {number} [params.bufferMeters] - distance from the route (max 2000)
 * @param {number} [params.limit] - max results (max 50)
 * @returns {Promise<{pois: Array, partial: boolean}>}
 */
export const fetchPlacesAlongRoute = async ({ route, categories, bufferMeters, limit }) => {
  const coordinates = thin(route, MAX_ROUTE_POINTS).map(([lat, lng]) => [lng, lat]);
  const response = await apiClient.post(
    '/pois/along-route',
    { coordinates, categories, bufferMeters, limit },
    { timeout: PLACES_TIMEOUT_MS }
  );
  return response.data;
};

/**
 * Points of interest near one point (GET /api/pois).
 * @returns {Promise<{pois: Array, partial: boolean}>}
 */
export const fetchNearbyPlaces = async ({ lat, lng, types, radius, limit }) => {
  const response = await apiClient.get('/pois', {
    params: { lat, lng, types: types.join(','), radius, limit },
    timeout: PLACES_TIMEOUT_MS,
  });
  return response.data;
};
