// POIList imports the places feature, whose API module loads axios (ESM
// build CRA's Jest can't parse) -- mocked purely so the module loads.
jest.mock('axios', () => ({
  create: jest.fn(() => ({ get: jest.fn(), post: jest.fn() })),
}));

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import POIList from '../POIList';

const poi = (overrides = {}) => ({
  id: 'node/1',
  name: 'British Museum',
  unnamed: false,
  type: 'Museum',
  category: 'attraction',
  location: [51.5194, -0.127],
  isDestination: false,
  distanceMeters: 3240,
  offRouteMeters: 120,
  ...overrides,
});

const itemFor = (name) => screen.getByRole('heading', { name }).closest('li');

test('shows name, type, distance, address and opening hours', () => {
  render(<POIList pointsOfInterest={[poi({ address: 'Great Russell Street 44, London', openingHours: 'Mo-Su 10:00-17:00' })]} />);

  const item = itemFor('British Museum');
  expect(within(item).getByText('Museum · 3.2 km into the route · 120 m off route')).toBeInTheDocument();
  expect(within(item).getByText('Great Russell Street 44, London')).toBeInTheDocument();
  expect(within(item).getByText('Hours: Mo-Su 10:00-17:00')).toBeInTheDocument();
});

test('links to Google Maps by coordinates, never to a text search', () => {
  render(<POIList pointsOfInterest={[poi()]} />);

  const link = within(itemFor('British Museum')).getByRole('link', { name: /google maps/i });
  expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=51.5194%2C-0.127');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(document.querySelector('a[href*="google.com/search"]')).toBeNull();
});

test('shows Website and Wikipedia only when present and safe', () => {
  render(
    <POIList
      pointsOfInterest={[
        poi({ website: 'https://www.britishmuseum.org', wikipedia: 'en:British Museum' }),
        poi({ id: 'node/2', name: 'Sketchy Place', website: 'javascript:alert(1)' }),
        poi({ id: 'node/3', name: 'Plain Place' }),
      ]}
    />
  );

  const museum = within(itemFor('British Museum'));
  expect(museum.getByRole('link', { name: /website/i })).toHaveAttribute('href', 'https://www.britishmuseum.org/');
  expect(museum.getByRole('link', { name: /wikipedia/i })).toHaveAttribute('href', 'https://en.wikipedia.org/wiki/British_Museum');

  expect(within(itemFor('Sketchy Place')).queryByRole('link', { name: /website/i })).toBeNull();
  expect(within(itemFor('Plain Place')).queryByRole('link', { name: /website|wikipedia/i })).toBeNull();
});

test('"Show on map" reports the POI id and the selected item is marked', async () => {
  const onShowOnMap = jest.fn();
  const { rerender } = render(<POIList pointsOfInterest={[poi()]} onShowOnMap={onShowOnMap} />);

  await userEvent.click(screen.getByRole('button', { name: /show on map/i }));
  expect(onShowOnMap).toHaveBeenCalledWith('node/1');

  rerender(<POIList pointsOfInterest={[poi()]} onShowOnMap={onShowOnMap} selectedPoiId="node/1" />);
  expect(itemFor('British Museum')).toHaveAttribute('aria-current', 'true');
});

test('hides "Show on map" when no handler is given (e.g. no map)', () => {
  render(<POIList pointsOfInterest={[poi()]} />);
  expect(screen.queryByRole('button', { name: /show on map/i })).toBeNull();
});

test('shows unnamed places by their descriptive label', () => {
  render(<POIList pointsOfInterest={[poi({ name: 'Viewpoint · 3.2 km into the route', unnamed: true, category: 'viewpoint', type: 'Viewpoint' })]} />);
  expect(screen.getByRole('heading', { name: 'Viewpoint · 3.2 km into the route' })).toBeInTheDocument();
});

test('groups by category with an empty state for searched categories with no results', () => {
  render(
    <POIList
      pointsOfInterest={[poi(), poi({ id: 'node/9', name: 'Cafe Nero', category: 'food', type: 'Cafe', isDestination: true, distanceMeters: 300 })]}
      categories={{ route: ['attraction', 'peak'], destination: ['food'] }}
    />
  );

  expect(screen.getByText('Attraction · 1')).toBeInTheDocument();
  expect(screen.getByText('Mountain Peak')).toBeInTheDocument();
  expect(screen.getByText('None found nearby.')).toBeInTheDocument();
  expect(screen.getByText('Food & Drink · 1')).toBeInTheDocument();
  expect(within(itemFor('Cafe Nero')).getByText('Cafe · 300 m from destination')).toBeInTheDocument();
});

test('handles legacy saved POIs without category or distance', () => {
  render(<POIList pointsOfInterest={[{ id: 'p1', name: 'Old Save', type: 'museum', location: [51.5, -0.1], isDestination: false }]} />);
  expect(screen.getByRole('heading', { name: 'Old Save' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /google maps/i })).toBeInTheDocument();
});
