import { fetchPlacesAlongRoute, fetchNearbyPlaces, getCategoryMeta, formatKm } from '../../places';

// POI categories per trip type, along the route and at the destination
// (names are the server's whitelist: server/src/features/places/places.categories.js).
const TRIP_TYPE_POIS = {
  'foot-hiking': {
    route: ['peak', 'viewpoint', 'water', 'shelter', 'nature', 'historic'],
    destination: ['attraction', 'historic', 'viewpoint', 'food'],
    bufferMeters: 1500,
  },
  'cycling-regular': {
    route: ['bike', 'water', 'food', 'shelter', 'picnic', 'attraction', 'historic'],
    destination: ['attraction', 'historic', 'food', 'lodging', 'bike'],
    bufferMeters: 1000,
  },
  'driving-car': {
    route: ['attraction', 'historic', 'food', 'fuel', 'park'],
    destination: ['attraction', 'historic', 'food', 'lodging'],
    bufferMeters: 1500,
  },
};

const ROUTE_LIMIT = 12;
const DESTINATION_LIMIT = 5;
const DESTINATION_RADIUS = 1500;

// Expected categories per section, for the POI list's per-category empty states.
export const getPoiCategories = (tripType) => {
  const config = TRIP_TYPE_POIS[tripType];
  return config ? { route: config.route, destination: config.destination } : { route: [], destination: [] };
};

// Unnamed places get a descriptive label instead of a bare type, e.g.
// "Viewpoint · 3.2 km into the route".
export const describeUnnamed = (place, isDestination) => {
  const { label } = getCategoryMeta(place.category, place.type);
  return isDestination
    ? `${label} · ${formatKm(place.distanceMeters)} km from destination`
    : `${label} · ${formatKm(place.distanceMeters)} km into the route`;
};

// Server place -> the POI shape the planner, map, list and trip save use.
// `name` is always set (saved trips require one); `unnamed` keeps the
// distinction for display.
const toTripPOI = (place, isDestination) => ({
  id: place.id,
  name: place.name || describeUnnamed(place, isDestination),
  unnamed: !place.name,
  type: place.type,
  category: place.category,
  location: [place.lat, place.lng],
  description: '',
  isDestination,
  distanceMeters: place.distanceMeters,
  offRouteMeters: place.offRouteMeters,
  address: place.address,
  openingHours: place.openingHours,
  website: place.website,
  wikipedia: place.wikipedia,
  wikidata: place.wikidata,
  phone: place.phone,
});

/**
 * Points of interest along a route and at its destination: two requests to
 * our backend, in parallel. Never throws.
 *
 * @param {Array} route - Array of [lat, lon] coordinates
 * @param {string} tripType - foot-hiking | cycling-regular | driving-car
 * @returns {Promise<{pois: Array, failed: boolean, unavailable: boolean}>}
 *   failed: some results are missing (a request failed or came back partial);
 *   unavailable: nothing could be loaded at all.
 */
export const fetchPointsOfInterest = async (route, tripType) => {
  const config = TRIP_TYPE_POIS[tripType];
  if (!config || !Array.isArray(route) || route.length < 2) {
    return { pois: [], failed: false, unavailable: false };
  }

  const [destLat, destLng] = route[route.length - 1];
  const [alongRoute, atDestination] = await Promise.allSettled([
    fetchPlacesAlongRoute({ route, categories: config.route, bufferMeters: config.bufferMeters, limit: ROUTE_LIMIT }),
    fetchNearbyPlaces({ lat: destLat, lng: destLng, types: config.destination, radius: DESTINATION_RADIUS, limit: DESTINATION_LIMIT }),
  ]);

  const pois = [];
  const seen = new Set();
  let failed = false;

  [[alongRoute, false], [atDestination, true]].forEach(([result, isDestination]) => {
    if (result.status !== 'fulfilled') {
      failed = true;
      console.warn('POI request failed:', result.reason?.response?.data?.error?.message || result.reason?.message);
      return;
    }
    if (result.value.partial) failed = true;
    result.value.pois.forEach((place) => {
      if (seen.has(place.id)) return;
      seen.add(place.id);
      pois.push(toTripPOI(place, isDestination));
    });
  });

  const bothRejected = alongRoute.status === 'rejected' && atDestination.status === 'rejected';
  return { pois, failed, unavailable: bothRejected };
};
