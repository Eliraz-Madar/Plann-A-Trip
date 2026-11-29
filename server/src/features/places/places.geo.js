// Geometry helpers. Coordinates are [lng, lat] (GeoJSON order).

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

const distanceMeters = ([lng1, lat1], [lng2, lat2]) => {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
};

const cumulativeDistances = (line) => {
  const cumulative = [0];
  for (let i = 1; i < line.length; i += 1) {
    cumulative.push(cumulative[i - 1] + distanceMeters(line[i - 1], line[i]));
  }
  return cumulative;
};

// Picks at most `maxPoints` points spaced evenly by distance along the
// line, always keeping the first and last point.
const downsampleLine = (coordinates, maxPoints) => {
  if (coordinates.length <= maxPoints) return coordinates;

  const cumulative = cumulativeDistances(coordinates);
  const total = cumulative[cumulative.length - 1];
  if (total === 0) return [coordinates[0], coordinates[coordinates.length - 1]];

  const sampled = [];
  let j = 0;
  for (let k = 0; k < maxPoints; k += 1) {
    const target = (total * k) / (maxPoints - 1);
    while (j < coordinates.length - 1 && cumulative[j] < target) j += 1;
    if (sampled[sampled.length - 1] !== coordinates[j]) sampled.push(coordinates[j]);
  }
  return sampled;
};

// Projects a point onto a polyline (equirectangular approximation per
// segment, accurate at POI scales). Returns how far along the line the
// closest point is, and how far the point is from the line.
const createLineProjector = (line) => {
  const cumulative = cumulativeDistances(line);

  return (point) => {
    let best = { alongMeters: 0, offMeters: Infinity };

    for (let i = 0; i < line.length - 1; i += 1) {
      const a = line[i];
      const b = line[i + 1];
      const cosLat = Math.cos(toRad((a[1] + b[1]) / 2));
      const ax = 0;
      const ay = 0;
      const bx = (b[0] - a[0]) * cosLat;
      const by = b[1] - a[1];
      const px = (point[0] - a[0]) * cosLat;
      const py = point[1] - a[1];
      const lengthSq = bx * bx + by * by;
      const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * bx + (py - ay) * by) / lengthSq));
      const closest = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const off = distanceMeters(point, closest);

      if (off < best.offMeters) {
        best = { alongMeters: cumulative[i] + distanceMeters(a, closest), offMeters: off };
      }
    }

    if (line.length === 1) best = { alongMeters: 0, offMeters: distanceMeters(point, line[0]) };
    return best;
  };
};

const roundCoord = (value) => Math.round(value * 1000) / 1000;

module.exports = { distanceMeters, downsampleLine, createLineProjector, roundCoord };
