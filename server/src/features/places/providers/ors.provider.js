const axios = require('axios');
const { getEnv } = require('../../../config/env');
const { orsCategoryIds, classifyOrs } = require('../places.categories');
const { ProviderError, isTimeout, describeAxiosError } = require('./providerError');

const NAME = 'ors';
// openpoiservice rejects more than 5 category ids per request.
const MAX_IDS_PER_REQUEST = 5;
const OSM_TYPES = { 1: 'node', 2: 'way', 3: 'relation' };

// Raw place: ORS only returns a few tags (name, website, opening_hours, ...),
// so the category's own OSM tag is added for ranking; the service can
// enrich the rest from Overpass by OSM id.
const toRawPlace = (feature, categories) => {
  const props = feature.properties || {};
  const [lng, lat] = feature.geometry?.coordinates || [];
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const match = classifyOrs(props.category_ids, categories);
  if (!match) return null;

  const osmTags = props.osm_tags || {};
  if (!osmTags.name && !match.allowsUnnamed) return null;

  return {
    osmType: OSM_TYPES[props.osm_type] || 'node',
    osmId: props.osm_id,
    name: osmTags.name || null,
    lat,
    lng,
    tags: { ...osmTags, [match.kind.key]: match.kind.value },
    match,
  };
};

const chunk = (list, size) => {
  const chunks = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  return chunks;
};

const requestChunk = async (url, body, deadline) => {
  const { ORS_API_KEY } = getEnv();
  let response;
  try {
    response = await axios.post(url, body, {
      headers: { Authorization: ORS_API_KEY, 'Content-Type': 'application/json' },
      timeout: Math.max(1000, deadline - Date.now()),
    });
  } catch (error) {
    const status = error.response?.status;
    if (status === 404 || status === 410) {
      console.error(`[POI/ORS] Upstream endpoint returned ${status}: POST ${url} -- check ORS_BASE_URL.`);
    } else if (status === 401 || status === 403) {
      console.error(`[POI/ORS] Upstream rejected the API key (${status}) -- check ORS_API_KEY.`);
    }
    throw new ProviderError(NAME, describeAxiosError(error), { timeout: isTimeout(error) });
  }

  if (!Array.isArray(response.data?.features)) throw new ProviderError(NAME, 'unexpected response shape');
  return response.data.features;
};

// openpoiservice through the existing ORS base URL (api.heigit.org).
// geometry: GeoJSON Point or LineString ([lng, lat]); buffer in meters (<= 2000).
// Category ids are sent in parallel chunks of 5; if only some chunks fail,
// the rest is returned with partial: true.
const search = async ({ geometry, buffer, categories, limit, deadline }) => {
  const url = `${getEnv().ORS_BASE_URL.replace(/\/+$/, '')}/openpoiservice/v0/pois`;
  const chunks = chunk(orsCategoryIds(categories), MAX_IDS_PER_REQUEST);

  const results = await Promise.allSettled(chunks.map((ids) => requestChunk(url, {
    request: 'pois',
    geometry: { geojson: geometry, buffer },
    filters: { category_ids: ids },
    limit,
  }, deadline)));

  const succeeded = results.filter((r) => r.status === 'fulfilled');
  if (!succeeded.length) {
    const errors = results.map((r) => r.reason);
    throw new ProviderError(NAME, errors.map((e) => e.reason || e.message).join('; '), {
      timeout: errors.some((e) => e.timeout),
    });
  }

  const places = succeeded.flatMap((r) => r.value).map((f) => toRawPlace(f, categories)).filter(Boolean);
  return { places, partial: succeeded.length < results.length };
};

module.exports = { name: NAME, search };
