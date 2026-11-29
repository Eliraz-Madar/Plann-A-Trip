const { rankPlaces, scorePlace, extractDetails, safeHttpUrl, formatAddress } = require('../places.ranking');

let nextId = 1;
const raw = (overrides = {}) => {
  const { tags = {}, category = 'attraction', allowsUnnamed = false, ...rest } = overrides;
  return {
    osmType: 'node',
    osmId: nextId++,
    name: tags.name ?? null,
    lat: 51.5,
    lng: -0.1,
    tags,
    match: { category, type: 'Attraction', kind: {}, allowsUnnamed },
    ...rest,
  };
};

// distanceMeters/sortDistance from a fixed `d` on the raw place (default 0).
const measure = (p) => ({ distanceMeters: p.d || 0, sortDistance: p.d || 0 });

describe('scorePlace', () => {
  const score = (tags, name = tags.name || null) => scorePlace({ name, tags, details: extractDetails(tags) });

  test.each([
    ['wikipedia', { name: 'A', wikipedia: 'en:A' }, 3],
    ['wikidata', { name: 'A', wikidata: 'Q1' }, 3],
    ['wikipedia + wikidata count once', { name: 'A', wikipedia: 'en:A', wikidata: 'Q1' }, 3],
    ['website', { name: 'A', website: 'https://a.example' }, 2],
    ['tourism=attraction', { name: 'A', tourism: 'attraction' }, 2],
    ['tourism=viewpoint', { name: 'A', tourism: 'viewpoint' }, 2],
    ['tourism=museum', { name: 'A', tourism: 'museum' }, 2],
    ['tourism=hotel gets no bonus', { name: 'A', tourism: 'hotel' }, 0],
    ['opening_hours', { name: 'A', opening_hours: 'Mo-Su 09:00-17:00' }, 1],
    ['unnamed', {}, -2],
    ['memorial without wikipedia', { name: 'A', historic: 'memorial' }, -1],
    ['plaque without wikipedia', { name: 'A', historic: 'memorial', memorial: 'plaque' }, -1],
    ['memorial with wikipedia', { name: 'A', historic: 'memorial', wikipedia: 'en:A' }, 3],
    ['everything', {
      name: 'A', wikipedia: 'en:A', website: 'https://a.example', tourism: 'museum', opening_hours: '24/7',
    }, 8],
  ])('%s', (_label, tags, expected) => {
    expect(score(tags)).toBe(expected);
  });

  test('a non-http website earns nothing', () => {
    expect(score({ name: 'A', website: 'javascript:alert(1)' })).toBe(0);
  });
});

describe('rankPlaces', () => {
  test('sorts by score, then by distance', () => {
    const ranked = rankPlaces([
      raw({ tags: { name: 'Plain far' }, d: 900 }),
      raw({ tags: { name: 'Plain near' }, d: 100 }),
      raw({ tags: { name: 'Famous', wikipedia: 'en:Famous' }, d: 5000 }),
    ], measure, 10);

    expect(ranked.map((p) => p.name)).toEqual(['Famous', 'Plain near', 'Plain far']);
  });

  test('drops memorials and plaques scoring below 1, keeps notable ones', () => {
    const ranked = rankPlaces([
      raw({ tags: { name: 'Blue plaque', historic: 'memorial', memorial: 'plaque' } }),
      raw({ tags: { name: 'Small memorial', historic: 'memorial', opening_hours: '24/7' } }), // -1 + 1 = 0
      raw({ tags: { name: 'War Memorial', historic: 'memorial', wikipedia: 'en:War Memorial' } }),
      raw({ tags: { name: 'Castle', historic: 'castle' } }), // 0, not a memorial -> kept
    ], measure, 10);

    expect(ranked.map((p) => p.name).sort()).toEqual(['Castle', 'War Memorial']);
  });

  test('merges same-name places within 50 m, keeping the better one', () => {
    const ranked = rankPlaces([
      raw({ tags: { name: 'Old Mill' }, lat: 51.5, lng: -0.1 }),
      raw({ tags: { name: 'old  mill', website: 'https://mill.example' }, lat: 51.5003, lng: -0.1 }), // ~33 m
      raw({ tags: { name: 'Old Mill' }, lat: 51.51, lng: -0.1 }), // ~1.1 km: a different place
    ], measure, 10);

    expect(ranked).toHaveLength(2);
    expect(ranked[0]).toMatchObject({ name: 'old  mill', website: 'https://mill.example/' });
  });

  test('de-duplicates the same OSM element returned twice', () => {
    const place = raw({ tags: { name: 'Twice' } });
    expect(rankPlaces([place, { ...place }], measure, 10)).toHaveLength(1);
  });

  test('returns name: null for unnamed places, at most 2 per category', () => {
    const unnamed = (category, d) => raw({ category, allowsUnnamed: true, tags: {}, d });
    const ranked = rankPlaces([
      unnamed('viewpoint', 10), unnamed('viewpoint', 20), unnamed('viewpoint', 30),
      unnamed('water', 40),
    ], measure, 10);

    expect(ranked.every((p) => p.name === null)).toBe(true);
    expect(ranked.filter((p) => p.category === 'viewpoint')).toHaveLength(2);
    expect(ranked.filter((p) => p.category === 'water')).toHaveLength(1);
    expect(ranked.map((p) => p.distanceMeters)).toEqual([10, 20, 40]);
  });

  test('applies the limit after ranking', () => {
    const ranked = rankPlaces([
      raw({ tags: { name: 'B' } }),
      raw({ tags: { name: 'A', wikidata: 'Q1' } }),
    ], measure, 1);

    expect(ranked.map((p) => p.name)).toEqual(['A']);
  });

  test('returns the public shape with only present optional fields', () => {
    const [place] = rankPlaces([raw({
      osmType: 'way',
      osmId: 99,
      lat: 51.51,
      lng: -0.12,
      tags: { name: 'Museum X', tourism: 'museum', opening_hours: 'Mo 10:00-12:00' },
      d: 1234.4,
    })], measure, 10);

    expect(place).toEqual({
      id: 'way/99',
      name: 'Museum X',
      category: 'attraction',
      type: 'Attraction',
      lat: 51.51,
      lng: -0.12,
      distanceMeters: 1234,
      openingHours: 'Mo 10:00-12:00',
      score: 3,
    });
  });
});

describe('detail helpers', () => {
  test.each([
    ['https://a.example/x', 'https://a.example/x'],
    ['http://a.example', 'http://a.example/'],
    ['www.a.example', 'https://www.a.example/'],
    ['javascript:alert(1)', undefined],
    ['ftp://a.example', undefined],
    ['', undefined],
  ])('safeHttpUrl(%p)', (input, expected) => {
    expect(safeHttpUrl(input)).toBe(expected);
  });

  test('formatAddress combines street, house number and city', () => {
    expect(formatAddress({ 'addr:street': 'Main St', 'addr:housenumber': '5', 'addr:city': 'Town' })).toBe('Main St 5, Town');
    expect(formatAddress({ 'addr:city': 'Town' })).toBe('Town');
    expect(formatAddress({})).toBeUndefined();
  });

  test('extractDetails reads contact:* variants', () => {
    expect(extractDetails({ 'contact:website': 'https://x.example', 'contact:phone': '+1 2' })).toMatchObject({
      website: 'https://x.example/', phone: '+1 2',
    });
  });
});
