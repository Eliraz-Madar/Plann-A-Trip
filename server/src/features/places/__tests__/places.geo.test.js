const { downsampleLine, createLineProjector, distanceMeters } = require('../places.geo');

describe('downsampleLine', () => {
  const line = Array.from({ length: 500 }, (_, i) => [i * 0.001, 0]);

  test('returns short lines unchanged', () => {
    expect(downsampleLine(line.slice(0, 10), 50)).toHaveLength(10);
  });

  test('keeps first and last point and at most maxPoints, evenly spaced', () => {
    const sampled = downsampleLine(line, 50);

    expect(sampled.length).toBeLessThanOrEqual(50);
    expect(sampled[0]).toEqual(line[0]);
    expect(sampled[sampled.length - 1]).toEqual(line[499]);
    const gaps = sampled.slice(1).map((p, i) => p[0] - sampled[i][0]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(0.0025);
  });
});

describe('createLineProjector', () => {
  // Two segments along the equator: 0 -> 0.01 -> 0.02 degrees of longitude.
  const line = [[0, 0], [0.01, 0], [0.02, 0]];
  const project = createLineProjector(line);
  const segment = distanceMeters([0, 0], [0.01, 0]); // ~1112 m

  test('measures distance along the route and distance off it', () => {
    const { alongMeters, offMeters } = project([0.015, 0.001]); // halfway along segment 2, ~111 m north

    expect(alongMeters).toBeCloseTo(segment * 1.5, -1);
    expect(offMeters).toBeCloseTo(111, -1);
  });

  test('clamps points before the start to 0 km into the route', () => {
    expect(project([-0.005, 0]).alongMeters).toBe(0);
  });
});
