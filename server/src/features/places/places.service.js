const crypto = require('crypto');
const { PoiCache, CACHE_TTL_SECONDS } = require('./poiCache.model');
const orsProvider = require('./providers/ors.provider');
const overpassProvider = require('./providers/overpass.provider');
const { downsampleLine, roundCoord, distanceMeters, createLineProjector } = require('./places.geo');
const { rankPlaces } = require('./places.ranking');
const AppError = require('../../utils/AppError');

// Whole request, both providers and enrichment included.
const REQUEST_DEADLINE_MS = 15000;
// ORS gets at most this much, so Overpass still has time to try.
const ORS_SHARE_MS = 8000;
// Max time spent fetching full OSM tags for ORS results (always within
// what's left of REQUEST_DEADLINE_MS).
const ENRICH_MAX_MS = 8000;
const MAX_ROUTE_POINTS = 50;
// Ask providers for more than we return, so ranking has something to choose from.
const UPSTREAM_LIMIT = 200;
// Results without full tags (enrichment failed) are cached ~1h instead of 24h.
const UNENRICHED_TTL_SECONDS = 60 * 60;

// Bump when the cached response shape changes, so old entries are ignored.
const CACHE_VERSION = 2;

const hashKey = (parts) => crypto.createHash('sha256').update(JSON.stringify([CACHE_VERSION, ...parts])).digest('hex');

const readCache = async (key) => {
  try {
    const hit = await PoiCache.findOne({ key }).lean();
    return hit ? hit.data : null;
  } catch (err) {
    console.warn('[POI] Cache read failed:', err.message);
    return null;
  }
};

const writeCache = async (key, data, ttlSeconds = CACHE_TTL_SECONDS) => {
  // The TTL index expires documents CACHE_TTL_SECONDS after createdAt, so a
  // shorter lifetime is expressed by back-dating createdAt.
  const createdAt = new Date(Date.now() - (CACHE_TTL_SECONDS - ttlSeconds) * 1000);
  try {
    await PoiCache.updateOne({ key }, { $set: { data, createdAt } }, { upsert: true });
  } catch (err) {
    console.warn('[POI] Cache write failed:', err.message);
  }
};

// Tries ORS, then Overpass, within one shared deadline.
const searchProviders = async (params, deadline) => {
  const failures = [];

  for (const [provider, providerDeadline] of [
    [orsProvider, Math.min(deadline, Date.now() + ORS_SHARE_MS)],
    [overpassProvider, deadline],
  ]) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await provider.search({ ...params, limit: UPSTREAM_LIMIT, deadline: providerDeadline });
      return { ...result, provider: provider.name };
    } catch (error) {
      failures.push(error);
      console.warn(`[POI] Provider ${provider.name} failed: ${error.reason || error.message}`);
    }
  }

  console.error(`[POI] All providers failed: ${failures.map((f) => f.message).join(' | ')}`);
  throw new AppError(503, 'POI_UNAVAILABLE', 'Points of interest are unavailable right now. Please try again later.');
};

// ORS results carry only a few tags; fetch the full OSM tags (address,
// wikipedia, phone, ...) by id. Best effort within the remaining time.
const enrich = async (places, deadline) => {
  const timeoutMs = Math.min(ENRICH_MAX_MS, deadline - Date.now() - 250);
  const tagsById = places.length ? await overpassProvider.lookupTags(places, timeoutMs) : new Map();
  if (!tagsById) return { places, enriched: false };

  return {
    enriched: true,
    places: places.map((p) => {
      const full = tagsById.get(`${p.osmType}/${p.osmId}`);
      return full ? { ...p, tags: { ...full, ...p.tags } } : p;
    }),
  };
};

// Shared flow: cache hit -> return; else providers -> enrich -> rank -> cache.
const cachedSearch = async (keyParts, params, measure, limit) => {
  const key = hashKey(keyParts);
  const cached = await readCache(key);
  if (cached) return { ...cached, cached: true };

  const deadline = Date.now() + REQUEST_DEADLINE_MS;
  const found = await searchProviders(params, deadline);
  const { places, enriched } = found.provider === orsProvider.name
    ? await enrich(found.places, deadline)
    : { places: found.places, enriched: true }; // Overpass already returns full tags

  const data = { pois: rankPlaces(places, measure, limit), partial: found.partial, provider: found.provider };
  if (!found.partial) await writeCache(key, data, enriched ? CACHE_TTL_SECONDS : UNENRICHED_TTL_SECONDS);
  return { ...data, cached: false };
};

// POIs within `bufferMeters` of a route. `coordinates` are [lng, lat].
// distanceMeters = how far along the route (from its start) the POI is;
// offRouteMeters = how far it is from the route.
const findAlongRoute = ({ coordinates, bufferMeters, categories, limit }) => {
  const line = downsampleLine(coordinates, MAX_ROUTE_POINTS);
  const project = createLineProjector(line);
  const sortedCategories = [...categories].sort();

  return cachedSearch(
    ['route', line.map(([lng, lat]) => [roundCoord(lng), roundCoord(lat)]), bufferMeters, sortedCategories, limit],
    { geometry: { type: 'LineString', coordinates: line }, buffer: bufferMeters, categories: sortedCategories },
    (place) => {
      const { alongMeters, offMeters } = project([place.lng, place.lat]);
      return { distanceMeters: alongMeters, sortDistance: offMeters, extra: { offRouteMeters: Math.round(offMeters) } };
    },
    limit
  );
};

// POIs within `radius` of one point (e.g. the destination).
// distanceMeters = distance from that point.
const findNearby = ({ lat, lng, radius, types, limit }) => {
  const sortedTypes = [...types].sort();
  const center = [lng, lat];

  return cachedSearch(
    ['point', roundCoord(lng), roundCoord(lat), radius, sortedTypes, limit],
    { geometry: { type: 'Point', coordinates: center }, buffer: radius, categories: sortedTypes },
    (place) => {
      const d = distanceMeters(center, [place.lng, place.lat]);
      return { distanceMeters: d, sortDistance: d };
    },
    limit
  );
};

module.exports = { findAlongRoute, findNearby, REQUEST_DEADLINE_MS, MAX_ROUTE_POINTS };
