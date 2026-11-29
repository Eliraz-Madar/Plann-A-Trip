// routeService.js also imports axios for its network-calling exports
// (validateLocation, planRoute), which this file doesn't test. axios's
// installed build ships an ESM entry point that CRA's default Jest
// transform can't parse from node_modules, so it's mocked here purely to
// let the module load -- none of these tests exercise it.
jest.mock('axios', () => ({
  get: jest.fn(),
  post: jest.fn(),
  create: jest.fn(() => ({ get: jest.fn(), post: jest.fn() })),
}));

import {
  calculateTotalDistance,
  calculateMinimumDays,
  getRouteCheckpoints,
} from '../routeService';

describe('calculateTotalDistance', () => {
  test('returns 0 for an empty route', () => {
    expect(calculateTotalDistance([])).toBe(0);
  });

  test('returns 0 for a single-point route', () => {
    expect(calculateTotalDistance([[40.7128, -74.006]])).toBe(0);
  });

  test('returns 0 for a null/undefined route', () => {
    expect(calculateTotalDistance(null)).toBe(0);
    expect(calculateTotalDistance(undefined)).toBe(0);
  });

  test('computes the correct great-circle distance for a known pair of coordinates', () => {
    // 1 degree of longitude at the equator is ~111.19km (Leaflet's default
    // Earth radius of 6371000m), independent of the implementation under test.
    const route = [
      [0, 0],
      [0, 1],
    ];
    expect(calculateTotalDistance(route)).toBeCloseTo(111.19, 0);
  });

  test('sums distance across multiple legs', () => {
    const twoLegRoute = [
      [0, 0],
      [0, 1],
      [0, 2],
    ];
    const oneLegDistance = calculateTotalDistance([
      [0, 0],
      [0, 1],
    ]);
    expect(calculateTotalDistance(twoLegRoute)).toBeCloseTo(oneLegDistance * 2, 0);
  });
});

describe('calculateMinimumDays', () => {
  test('cycling-regular: rounds up total distance divided by max distance per day', () => {
    expect(calculateMinimumDays(250, 'cycling-regular', 100)).toBe(3);
  });

  test('cycling-regular: returns exactly 1 day when distance fits exactly in one day', () => {
    expect(calculateMinimumDays(100, 'cycling-regular', 100)).toBe(1);
  });

  test('cycling-regular: never returns less than 1 day', () => {
    expect(calculateMinimumDays(0, 'cycling-regular', 100)).toBe(1);
  });

  test('returns 1 for other trip types regardless of distance', () => {
    expect(calculateMinimumDays(500, 'foot-hiking', 20)).toBe(1);
    expect(calculateMinimumDays(500, 'driving-car', 20)).toBe(1);
  });
});

describe('getRouteCheckpoints', () => {
  test('returns the correct number of checkpoints for a longer route', () => {
    const route = Array.from({ length: 10 }, (_, i) => [i, i]);
    const checkpoints = getRouteCheckpoints(route, 3);

    expect(checkpoints).toHaveLength(3);
    expect(checkpoints).toEqual([route[2], route[5], route[7]]);
  });

  test('defaults to 3 checkpoints when numPoints is not provided', () => {
    const route = Array.from({ length: 10 }, (_, i) => [i, i]);
    expect(getRouteCheckpoints(route)).toHaveLength(3);
  });

  test('handles a route shorter than numPoints by returning the single available point', () => {
    const route = [[10, 20]];
    expect(getRouteCheckpoints(route, 5)).toEqual([[10, 20]]);
  });
});
