const axios = require('axios');
const { getEnv } = require('../../../config/env');
const { CATEGORIES, classifyOsm } = require('../places.categories');
const { ProviderError, isTimeout, describeAxiosError } = require('./providerError');

const NAME = 'overpass';
// Statuses worth one retry on the alternate mirror.
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

// Public Overpass servers allow ~2 concurrent queries per IP; parallel
// queries are what made them queue and time out, so this server sends one
// at a time.
let queue = Promise.resolve();
const runExclusive = (fn) => {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
};

// around:<radius>,<lat,lon list>: a single point, or a buffer along the
// (downsampled) route polyline -- one query per request either way.
const buildQuery = ({ geometry, buffer, categories, limit }) => {
  const points = geometry.type === 'Point' ? [geometry.coordinates] : geometry.coordinates;
  const around = `(around:${buffer},${points.map(([lng, lat]) => `${lat},${lng}`).join(',')})`;

  const clauses = categories.flatMap((name) => {
    const { osm, named } = CATEGORIES[name];
    const nameFilter = named === false ? '' : '["name"]';
    return osm.map(([key, values]) => {
      const valueFilter = values.includes('|') ? `~"^(${values})$"` : `="${values}"`;
      return `nwr["${key}"${valueFilter}]${nameFilter}${around};`;
    });
  });

  // out tags center: tags + one centre point per element, no way geometry.
  return `[out:json][timeout:25];(${clauses.join('')});out tags center ${limit};`;
};

// Overpass reports query timeouts / memory exhaustion as HTTP 200 + `remark`.
const hasRuntimeError = (data) => typeof data?.remark === 'string' && /runtime error|timed out|out of memory/i.test(data.remark);

const toRawPlace = (element, categories) => {
  const tags = element.tags || {};
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;

  const match = classifyOsm(tags, categories);
  if (!match) return null;
  if (!tags.name && !match.allowsUnnamed) return null;

  return {
    osmType: element.type,
    osmId: element.id,
    name: tags.name || null,
    lat,
    lng,
    tags,
    match,
  };
};

const post = (url, query, timeoutMs, signal) => axios.post(url, new URLSearchParams({ data: query }).toString(), {
  headers: {
    'User-Agent': getEnv().OVERPASS_USER_AGENT,
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  },
  timeout: timeoutMs,
  signal,
});

const MAX_LOOKUP_IDS = 200;

// Full OSM tags for specific elements (cheap id lookup, used to enrich ORS
// results with address / wikipedia / phone). Best effort: the tiny query
// goes to the primary and alternate mirror at once and the first valid
// answer wins (the other is aborted). Resolves to a Map of
// "type/id" -> tags, or null if both fail within `timeoutMs`.
const lookupTags = (refs, timeoutMs) => runExclusive(async () => {
  const byType = { node: [], way: [], relation: [] };
  refs.slice(0, MAX_LOOKUP_IDS).forEach(({ osmType, osmId }) => {
    if (byType[osmType] && Number.isInteger(Number(osmId))) byType[osmType].push(Number(osmId));
  });
  const statements = Object.entries(byType)
    .filter(([, ids]) => ids.length)
    .map(([type, ids]) => `${type}(id:${ids.join(',')});`);
  if (!statements.length || timeoutMs < 1000) return null;

  const query = `[out:json][timeout:10];(${statements.join('')});out tags;`;
  const mirrors = getEnv().OVERPASS_URLS.slice(0, 2);
  const controllers = mirrors.map(() => new AbortController());

  try {
    const response = await Promise.any(mirrors.map(async (url, i) => {
      const res = await post(url, query, timeoutMs, controllers[i].signal);
      if (hasRuntimeError(res.data) || !Array.isArray(res.data?.elements)) throw new Error('invalid response');
      return res;
    }));
    return new Map(response.data.elements.map((e) => [`${e.type}/${e.id}`, e.tags || {}]));
  } catch (error) {
    const reasons = error.errors ? error.errors.map(describeAxiosError).join(', ') : describeAxiosError(error);
    console.warn(`[POI/Overpass] Tag lookup failed: ${reasons}`);
    return null;
  } finally {
    controllers.forEach((c) => c.abort());
  }
});

// Primary mirror, then at most one retry on the alternate mirror.
const search = (params) => runExclusive(async () => {
  const [primary, alternate] = getEnv().OVERPASS_URLS;
  const mirrors = alternate ? [primary, alternate] : [primary];
  const query = buildQuery(params);
  const failures = [];
  let sawTimeout = false;

  for (const url of mirrors) {
    const remaining = params.deadline - Date.now();
    if (remaining < 1500) {
      sawTimeout = true;
      failures.push(`${url} -> skipped (deadline reached)`);
      break;
    }

    try {
      // eslint-disable-next-line no-await-in-loop
      const response = await post(url, query, remaining);
      const elements = Array.isArray(response.data?.elements) ? response.data.elements : [];
      const places = elements.map((e) => toRawPlace(e, params.categories)).filter(Boolean);

      if (hasRuntimeError(response.data)) {
        // Cut short by Overpass's own timeout: keep what arrived, flag it.
        if (places.length) return { places, partial: true };
        sawTimeout = true;
        failures.push(`${url} -> ${response.data.remark}`);
        continue;
      }
      return { places, partial: false };
    } catch (error) {
      if (isTimeout(error)) sawTimeout = true;
      failures.push(`${url} -> ${describeAxiosError(error)}`);
      if (error.response && !RETRYABLE_STATUSES.has(error.response.status)) break; // e.g. 400
    }
  }

  throw new ProviderError(NAME, failures.join('; '), { timeout: sawTimeout });
});

module.exports = { name: NAME, search, lookupTags, buildQuery };
