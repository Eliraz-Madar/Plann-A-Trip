// URL builders and formatters for points of interest.

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

export const googleMapsUrl = (lat, lng) => {
  if (!isFiniteNumber(lat) || !isFiniteNumber(lng)) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
};

// OSM wikipedia tag: "en:Title" (or a bare "Title", which defaults to en).
export const wikipediaUrl = (tag) => {
  if (typeof tag !== 'string' || !tag.trim()) return null;
  const match = tag.trim().match(/^([a-z]{2,3}(?:-[a-z0-9]{1,8})*):(.+)$/i);
  const [lang, title] = match ? [match[1].toLowerCase(), match[2]] : ['en', tag.trim()];
  const slug = encodeURIComponent(title.trim().replace(/ /g, '_')).replace(/%2F/g, '/');
  return `https://${lang}.wikipedia.org/wiki/${slug}`;
};

// Only http(s) websites are linked; bare domains get https://.
export const safeWebsiteUrl = (raw) => {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const value = raw.trim();
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch (e) {
    return null;
  }
};

export const formatDistance = (meters) => {
  if (!isFiniteNumber(meters)) return '';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
};

export const formatKm = (meters) => (isFiniteNumber(meters) ? (meters / 1000).toFixed(1) : '?');
