// Normalizes a raw points-of-interest list into well-formed POI objects.
// Anything that isn't (or can't be parsed into) a proper POI object is
// dropped rather than replaced with placeholder [0, 0] coordinates, since a
// silently mislocated marker is worse than a missing one.
export const normalizePOIs = (rawPOIs) => {
  if (!Array.isArray(rawPOIs)) {
    return { pois: [], hadMalformed: false };
  }

  let hadMalformed = false;
  const pois = [];

  rawPOIs.forEach((poi) => {
    if (poi && typeof poi === 'object' && poi.id) {
      pois.push(poi);
      return;
    }

    if (typeof poi === 'string') {
      try {
        const parsed = JSON.parse(poi);
        if (parsed && typeof parsed === 'object' && parsed.id) {
          pois.push(parsed);
          return;
        }
      } catch (e) {
        // fall through to "malformed" below
      }
    }

    hadMalformed = true;
  });

  return { pois, hadMalformed };
};
