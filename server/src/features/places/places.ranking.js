const { distanceMeters } = require('./places.geo');

const DEDUPE_RADIUS_M = 50;
const MAX_UNNAMED_PER_CATEGORY = 2;
const TOP_TOURISM = new Set(['attraction', 'viewpoint', 'museum']);

const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);

// Only http(s) URLs are passed on; bare domains ("example.com") get https://.
const safeHttpUrl = (raw) => {
  const value = clean(raw);
  if (!value) return undefined;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch (e) {
    return undefined;
  }
};

// "addr:street addr:housenumber, addr:city", from whatever parts exist.
const formatAddress = (tags) => {
  const street = [clean(tags['addr:street']), clean(tags['addr:housenumber'])].filter(Boolean).join(' ');
  const parts = [street, clean(tags['addr:city'])].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
};

const isMemorialOrPlaque = (tags) => tags.historic === 'memorial' || tags.historic === 'plaque' || tags.memorial === 'plaque';

// Optional details from OSM tags (contact:* variants included).
const extractDetails = (tags) => ({
  address: formatAddress(tags),
  openingHours: clean(tags.opening_hours),
  website: safeHttpUrl(tags.website || tags['contact:website'] || tags.url),
  wikipedia: clean(tags.wikipedia),
  wikidata: clean(tags.wikidata),
  phone: clean(tags.phone || tags['contact:phone']),
});

const scorePlace = ({ name, tags, details }) => {
  let score = 0;
  if (details.wikipedia || details.wikidata) score += 3;
  if (details.website) score += 2;
  if (TOP_TOURISM.has(tags.tourism)) score += 2;
  if (details.openingHours) score += 1;
  if (!name) score -= 2;
  if (isMemorialOrPlaque(tags) && !details.wikipedia) score -= 1;
  return score;
};

const normalizeName = (name) => name.trim().toLowerCase().replace(/\s+/g, ' ');

const better = (a, b) => (a.score !== b.score ? a.score > b.score : a.sortDistance < b.sortDistance);

// Same name within 50 m = one place (keeps the better-scored entry).
const dedupeByNameAndDistance = (places) => {
  const kept = [];
  for (const place of places) {
    if (!place.name) {
      kept.push(place);
      continue;
    }
    const key = normalizeName(place.name);
    const index = kept.findIndex((other) => other.name
      && normalizeName(other.name) === key
      && distanceMeters([other.lng, other.lat], [place.lng, place.lat]) <= DEDUPE_RADIUS_M);
    if (index === -1) kept.push(place);
    else if (better(place, kept[index])) kept[index] = place;
  }
  return kept;
};

/**
 * Turns raw provider results into ranked POIs.
 * @param {Array} raw - [{ osmType, osmId, name, lat, lng, tags, match }]
 * @param {(place) => { distanceMeters: number, sortDistance: number, extra?: Object }} measure
 *   distance shown to the user, distance used as the ranking tie-breaker, and extra fields
 * @param {number} limit
 */
const rankPlaces = (raw, measure, limit) => {
  const seenIds = new Set();

  const scored = raw
    .filter((p) => {
      const id = `${p.osmType}/${p.osmId}`;
      if (seenIds.has(id)) return false;
      seenIds.add(id);
      return true;
    })
    .map((p) => {
      const details = extractDetails(p.tags);
      const name = clean(p.name) || null;
      const { distanceMeters: distance, sortDistance, extra } = measure(p);
      return {
        id: `${p.osmType}/${p.osmId}`,
        name,
        category: p.match.category,
        type: p.match.type,
        lat: p.lat,
        lng: p.lng,
        distanceMeters: Math.round(distance),
        ...extra,
        ...details,
        score: scorePlace({ name, tags: p.tags, details }),
        sortDistance,
        isLowValueMemorial: isMemorialOrPlaque(p.tags),
      };
    })
    // Blue plaques and small memorials flood city results; keep only notable ones.
    .filter((p) => !(p.isLowValueMemorial && p.score < 1));

  const ranked = dedupeByNameAndDistance(scored)
    .sort((a, b) => b.score - a.score || a.sortDistance - b.sortDistance);

  const unnamedPerCategory = {};
  const result = [];
  for (const place of ranked) {
    if (result.length >= limit) break;
    if (!place.name) {
      unnamedPerCategory[place.category] = (unnamedPerCategory[place.category] || 0) + 1;
      if (unnamedPerCategory[place.category] > MAX_UNNAMED_PER_CATEGORY) continue;
    }
    const { sortDistance, isLowValueMemorial, ...publicFields } = place;
    // Drop absent optional fields so responses stay compact.
    result.push(Object.fromEntries(Object.entries(publicFields).filter(([, v]) => v !== undefined)));
  }
  return result;
};

module.exports = { rankPlaces, scorePlace, extractDetails, safeHttpUrl, formatAddress, MAX_UNNAMED_PER_CATEGORY };
