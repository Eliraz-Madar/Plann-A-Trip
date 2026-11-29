jest.mock('../../../places', () => ({
  ...jest.requireActual('../../../places/links'),
  getCategoryMeta: (category) => ({ label: { viewpoint: 'Viewpoint', water: 'Water Source' }[category] || 'Place' }),
  fetchPlacesAlongRoute: jest.fn(),
  fetchNearbyPlaces: jest.fn(),
}));

import { fetchPlacesAlongRoute, fetchNearbyPlaces } from '../../../places';
import { fetchPointsOfInterest } from '../poiService';

const route = Array.from({ length: 20 }, (_, i) => [51.5 + i * 0.001, -0.1]);

const place = (id, overrides = {}) => ({
  id, name: `Place ${id}`, type: 'Viewpoint', category: 'viewpoint', lat: 51.5, lng: -0.1, distanceMeters: 3240, score: 2, ...overrides,
});

beforeEach(() => {
  fetchPlacesAlongRoute.mockReset();
  fetchNearbyPlaces.mockReset();
});

test('makes exactly one along-route and one destination request, with trip-type categories', async () => {
  fetchPlacesAlongRoute.mockResolvedValue({ pois: [], partial: false });
  fetchNearbyPlaces.mockResolvedValue({ pois: [], partial: false });

  await fetchPointsOfInterest(route, 'foot-hiking');

  expect(fetchPlacesAlongRoute).toHaveBeenCalledTimes(1);
  expect(fetchPlacesAlongRoute.mock.calls[0][0]).toMatchObject({ route, bufferMeters: 1500 });
  expect(fetchPlacesAlongRoute.mock.calls[0][0].categories).toContain('peak');
  expect(fetchNearbyPlaces).toHaveBeenCalledTimes(1);
  expect(fetchNearbyPlaces.mock.calls[0][0]).toMatchObject({ lat: route[19][0], lng: route[19][1] });
});

test('marks destination POIs, de-duplicates, and maps to the trip POI shape', async () => {
  fetchPlacesAlongRoute.mockResolvedValue({ pois: [place('a'), place('b')], partial: false });
  fetchNearbyPlaces.mockResolvedValue({ pois: [place('b'), place('c')], partial: false });

  const result = await fetchPointsOfInterest(route, 'driving-car');

  expect(result).toMatchObject({ failed: false, unavailable: false });
  expect(result.pois.map((p) => [p.id, p.isDestination])).toEqual([['a', false], ['b', false], ['c', true]]);
  expect(result.pois[2]).toMatchObject({
    id: 'c', name: 'Place c', unnamed: false, type: 'Viewpoint', category: 'viewpoint', location: [51.5, -0.1], isDestination: true, distanceMeters: 3240,
  });
});

test('flags partial server results as failed (some missing) but not unavailable', async () => {
  fetchPlacesAlongRoute.mockResolvedValue({ pois: [place('a')], partial: true });
  fetchNearbyPlaces.mockResolvedValue({ pois: [], partial: false });

  const result = await fetchPointsOfInterest(route, 'cycling-regular');

  expect(result).toMatchObject({ failed: true, unavailable: false });
  expect(result.pois).toHaveLength(1);
});

test('keeps destination POIs when the along-route request fails', async () => {
  fetchPlacesAlongRoute.mockRejectedValue(new Error('503'));
  fetchNearbyPlaces.mockResolvedValue({ pois: [place('c')], partial: false });

  const result = await fetchPointsOfInterest(route, 'foot-hiking');

  expect(result).toMatchObject({ failed: true, unavailable: false });
  expect(result.pois).toHaveLength(1);
});

test('reports unavailable (and does not throw) when both requests fail', async () => {
  fetchPlacesAlongRoute.mockRejectedValue(new Error('503'));
  fetchNearbyPlaces.mockRejectedValue(new Error('503'));

  const result = await fetchPointsOfInterest(route, 'foot-hiking');

  expect(result).toEqual({ pois: [], failed: true, unavailable: true });
});

test('labels unnamed places with category and distance instead of a bare type', async () => {
  fetchPlacesAlongRoute.mockResolvedValue({ pois: [place('u', { name: null, distanceMeters: 3240 })], partial: false });
  fetchNearbyPlaces.mockResolvedValue({ pois: [place('w', { name: null, category: 'water', distanceMeters: 450 })], partial: false });

  const { pois } = await fetchPointsOfInterest(route, 'foot-hiking');

  expect(pois[0]).toMatchObject({ name: 'Viewpoint · 3.2 km into the route', unnamed: true });
  expect(pois[1]).toMatchObject({ name: 'Water Source · 0.5 km from destination', unnamed: true });
});

test('passes through address, opening hours and links', async () => {
  fetchPlacesAlongRoute.mockResolvedValue({
    pois: [place('m', { address: 'Main St 1, Town', openingHours: 'Mo-Fr 9-5', website: 'https://m.example/', wikipedia: 'en:M' })],
    partial: false,
  });
  fetchNearbyPlaces.mockResolvedValue({ pois: [], partial: false });

  const { pois } = await fetchPointsOfInterest(route, 'driving-car');

  expect(pois[0]).toMatchObject({ address: 'Main St 1, Town', openingHours: 'Mo-Fr 9-5', website: 'https://m.example/', wikipedia: 'en:M' });
});
