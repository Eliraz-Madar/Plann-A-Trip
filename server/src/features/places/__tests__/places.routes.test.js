const request = require('supertest');
const axios = require('axios');
const app = require('../../../app');
const { PoiCache } = require('../poiCache.model');
const { getEnv } = require('../../../config/env');

const [OVERPASS_PRIMARY, OVERPASS_ALTERNATE, OVERPASS_THIRD] = getEnv().OVERPASS_URLS;
const isOrs = (url) => url.includes('/openpoiservice/v0/pois');
const isTagLookup = (body) => typeof body === 'string' && decodeURIComponent(body).includes('(id:');

// --- fixtures ---------------------------------------------------------------

const orsFeature = (id, name, categoryId, categoryName, [lng, lat]) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lng, lat] },
  properties: {
    osm_id: id,
    osm_type: 1,
    category_ids: { [categoryId]: { category_name: categoryName, category_group: 'x' } },
    osm_tags: name ? { name } : {},
  },
});

const ORS_FEATURES = [
  orsFeature(1, 'Old Castle', 224, 'castle', [-0.130, 51.522]),
  orsFeature(2, 'City Museum', 134, 'museum', [-0.120, 51.516]),
  orsFeature(3, null, 627, 'viewpoint', [-0.110, 51.512]), // unnamed viewpoint -> name: null
  orsFeature(4, null, 134, 'museum', [-0.100, 51.510]), // unnamed museum -> dropped (museums need a name)
];

const OVERPASS_ELEMENTS = [
  { type: 'way', id: 10, center: { lat: 51.521, lon: -0.131 }, tags: { historic: 'monument', name: 'Fallback Monument' } },
];

const orsOk = (features = ORS_FEATURES) => ({ data: { type: 'FeatureCollection', features } });
const overpassOk = (elements = OVERPASS_ELEMENTS, extra = {}) => ({ data: { elements, ...extra } });
const httpError = (status) => Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data: {} } });

const route = (n = 10) => Array.from({ length: n }, (_, i) => [-0.1321 + i * 0.003, 51.5226 - i * 0.001]);

const alongRouteBody = (overrides = {}) => ({
  coordinates: route(),
  bufferMeters: 1000,
  categories: ['historic', 'attraction', 'viewpoint'],
  limit: 10,
  ...overrides,
});

// ---------------------------------------------------------------------------

describe('POI endpoints', () => {
  let postSpy;
  let cookie;

  beforeEach(async () => {
    postSpy = jest.spyOn(axios, 'post');
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Poi User', email: 'poi@example.com', password: 'password123' });
    cookie = res.headers['set-cookie'];
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const alongRoute = (body) => request(app).post('/api/pois/along-route').set('Cookie', cookie).send(body);
  const nearby = (qs) => request(app).get(`/api/pois${qs}`).set('Cookie', cookie);

  test('both endpoints require authentication', async () => {
    expect((await request(app).post('/api/pois/along-route').send(alongRouteBody())).status).toBe(401);
    expect((await request(app).get('/api/pois?lat=0&lng=0&types=peak')).status).toBe(401);
  });

  describe('validation', () => {
    test.each([
      ['fewer than 2 coordinates', { coordinates: [[0, 0]] }],
      ['latitude out of range', { coordinates: [[0, 91], [0, 0]] }],
      ['longitude out of range', { coordinates: [[181, 0], [0, 0]] }],
      ['string coordinates', { coordinates: [['0', '0'], ['1', '1']] }],
      ['more than 1000 coordinates', { coordinates: route(1001) }],
      ['bufferMeters above 2000', { bufferMeters: 2001 }],
      ['an unknown category', { categories: ['peak', 'casino'] }],
      ['no categories', { categories: [] }],
      ['more than 8 categories', { categories: ['peak', 'viewpoint', 'water', 'shelter', 'nature', 'attraction', 'historic', 'bike', 'food'] }],
      ['limit above 50', { limit: 51 }],
      ['an injected object', { categories: { $ne: null } }],
      ['an unknown field', { provider: 'overpass' }],
    ])('along-route rejects %s with 400', async (_label, overrides) => {
      const res = await alongRoute(alongRouteBody(overrides));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(postSpy).not.toHaveBeenCalled();
    });

    test.each([
      ['missing lat', '?lng=0&types=peak'],
      ['radius above 2000', '?lat=0&lng=0&radius=2001&types=peak'],
      ['an unknown type', '?lat=0&lng=0&types=peak,casino'],
      ['missing types', '?lat=0&lng=0'],
      ['an array-valued parameter', '?lat=0&lat=1&lng=0&types=peak'],
    ])('GET /api/pois rejects %s with 400', async (_label, qs) => {
      const res = await nearby(qs);

      expect(res.status).toBe(400);
      expect(postSpy).not.toHaveBeenCalled();
    });
  });

  describe('ORS (primary provider)', () => {
    test('queries openpoiservice with a LineString buffer and maps results to our types', async () => {
      postSpy.mockResolvedValue(orsOk());

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      expect(res.body.partial).toBe(false);
      expect(res.body.pois.map((p) => p.name)).toEqual(expect.arrayContaining(['City Museum', 'Old Castle', null]));
      expect(res.body.pois).toHaveLength(3);
      const museum = res.body.pois.find((p) => p.name === 'City Museum');
      expect(museum).toMatchObject({
        id: 'node/2', type: 'Museum', category: 'attraction', lat: 51.516, lng: -0.12,
      });
      expect(typeof museum.distanceMeters).toBe('number');
      expect(typeof museum.offRouteMeters).toBe('number');

      const [url, body, config] = postSpy.mock.calls[0];
      expect(url).toBe(`${getEnv().ORS_BASE_URL}/openpoiservice/v0/pois`);
      expect(body).toMatchObject({ request: 'pois', geometry: { buffer: 1000, geojson: { type: 'LineString' } } });
      expect(config.headers.Authorization).toBe(process.env.ORS_API_KEY);
    });

    test('sends at most 5 category ids per ORS request', async () => {
      postSpy.mockResolvedValue(orsOk());

      await alongRoute(alongRouteBody({ categories: ['peak', 'viewpoint', 'water', 'shelter', 'nature', 'historic'] }));

      const orsCalls = postSpy.mock.calls.filter(([url]) => isOrs(url));
      expect(orsCalls.length).toBeGreaterThan(1);
      for (const [, body] of orsCalls) {
        expect(body.filters.category_ids.length).toBeLessThanOrEqual(5);
      }
    });

    test('downsamples long routes to at most 50 points before querying', async () => {
      postSpy.mockResolvedValue(orsOk());

      await alongRoute(alongRouteBody({ coordinates: route(800) }));

      const [, body] = postSpy.mock.calls[0];
      const sent = body.geometry.geojson.coordinates;
      expect(sent.length).toBeLessThanOrEqual(50);
      expect(sent[0]).toEqual(route(800)[0]);
      expect(sent[sent.length - 1]).toEqual(route(800)[799]);
    });

    test('GET /api/pois uses a Point buffer and returns nearest first', async () => {
      postSpy.mockResolvedValue(orsOk());

      const res = await nearby('?lat=51.522&lng=-0.130&radius=1500&types=historic,attraction,viewpoint&limit=2');

      expect(res.status).toBe(200);
      // City Museum (tourism=museum, +2) outranks the closer castle (0).
      expect(res.body.pois.map((p) => p.name)).toEqual(['City Museum', 'Old Castle']);
      expect(res.body.pois[1].distanceMeters).toBeLessThan(50);
      expect(postSpy.mock.calls[0][1].geometry).toMatchObject({ buffer: 1500, geojson: { type: 'Point', coordinates: [-0.13, 51.522] } });
    });

    test('returns what it has with partial: true when some ORS chunks fail', async () => {
      postSpy
        .mockResolvedValueOnce(orsOk())
        .mockRejectedValueOnce(httpError(500));

      const res = await alongRoute(alongRouteBody({ categories: ['peak', 'viewpoint', 'water', 'shelter', 'nature', 'historic'] }));

      expect(res.status).toBe(200);
      expect(res.body.partial).toBe(true);
      expect(res.body.pois.length).toBeGreaterThan(0);
    });
  });

  describe('cache (MongoDB, 24h TTL)', () => {
    test('serves a repeated request from the cache without calling any provider', async () => {
      postSpy.mockResolvedValue(orsOk());

      const first = await alongRoute(alongRouteBody());
      const callsAfterFirst = postSpy.mock.calls.length;
      const second = await alongRoute(alongRouteBody({ categories: ['viewpoint', 'historic', 'attraction'] }));

      expect(first.headers['x-cache']).toBe('MISS');
      expect(second.headers['x-cache']).toBe('HIT');
      expect(second.body).toEqual(first.body);
      expect(postSpy.mock.calls.length).toBe(callsAfterFirst);
      expect(await PoiCache.countDocuments()).toBe(1);
    });

    test('treats coordinates equal to 3 decimals as the same request', async () => {
      postSpy.mockResolvedValue(orsOk());

      await nearby('?lat=51.52261&lng=-0.13012&types=historic');
      const res = await nearby('?lat=51.52274&lng=-0.12996&types=historic'); // both round to 51.523, -0.130

      expect(res.headers['x-cache']).toBe('HIT');
    });

    test('does not cache partial results', async () => {
      postSpy.mockResolvedValueOnce(orsOk()).mockRejectedValueOnce(httpError(500));

      await alongRoute(alongRouteBody({ categories: ['peak', 'viewpoint', 'water', 'shelter', 'nature', 'historic'] }));

      expect(await PoiCache.countDocuments()).toBe(0);
    });

    test('the cache collection has a 24h TTL index on createdAt', () => {
      const ttlIndex = PoiCache.schema.indexes().find(([fields]) => fields.createdAt === 1);
      expect(ttlIndex[1].expireAfterSeconds).toBe(24 * 60 * 60);
    });
  });

  describe('fallbacks and failures', () => {
    test('falls back to ONE combined Overpass query when ORS fails', async () => {
      postSpy.mockImplementation((url) => (isOrs(url) ? Promise.reject(httpError(503)) : Promise.resolve(overpassOk())));

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      expect(res.body.pois.map((p) => p.name)).toEqual(['Fallback Monument']);

      const overpassCalls = postSpy.mock.calls.filter(([url, body]) => !isOrs(url) && !isTagLookup(body));
      expect(overpassCalls).toHaveLength(1);
      const [url, body, config] = overpassCalls[0];
      const query = new URLSearchParams(body).get('data');
      expect(url).toBe(OVERPASS_PRIMARY);
      expect(query).toContain('[out:json][timeout:25]');
      expect(query).toMatch(/\(around:1000,51\.5226,-0\.1321,51\.5216,-0\.1291,/); // lat,lon list along the route
      expect(query).toMatch(/out tags center \d+;$/);
      expect(config.headers['User-Agent']).toMatch(/^trip-planner\/\S+ \(\+https?:\/\//);
    });

    test('retries Overpass once on the alternate mirror only', async () => {
      postSpy.mockImplementation((url) => (isOrs(url) || url === OVERPASS_PRIMARY
        ? Promise.reject(httpError(429))
        : Promise.resolve(overpassOk())));

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      const overpassUrls = postSpy.mock.calls.map(([url]) => url).filter((url) => !isOrs(url));
      expect(overpassUrls).toEqual([OVERPASS_PRIMARY, OVERPASS_ALTERNATE]);
    });

    test('flags an Overpass result cut short by its own timeout as partial', async () => {
      postSpy.mockImplementation((url) => (isOrs(url)
        ? Promise.reject(httpError(500))
        : Promise.resolve(overpassOk(OVERPASS_ELEMENTS, { remark: 'runtime error: Query timed out in "query" at line 1 after 25 seconds.' }))));

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      expect(res.body.partial).toBe(true);
      expect(res.body.pois).toHaveLength(1);
    });

    test('returns a clean 503 when ORS and Overpass both fail', async () => {
      postSpy.mockRejectedValue(httpError(503));

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        error: { code: 'POI_UNAVAILABLE', message: 'Points of interest are unavailable right now. Please try again later.' },
      });
      const overpassUrls = postSpy.mock.calls.map(([url]) => url).filter((url) => !isOrs(url));
      expect(overpassUrls).not.toContain(OVERPASS_THIRD);
      expect(await PoiCache.countDocuments()).toBe(0);
    });
  });

  describe('enrichment of ORS results with full OSM tags', () => {
    const fullTags = {
      elements: [{
        type: 'node',
        id: 2,
        tags: {
          name: 'City Museum',
          tourism: 'museum',
          'addr:street': 'Museum Street',
          'addr:housenumber': '7',
          'addr:city': 'London',
          opening_hours: 'Tu-Su 10:00-17:00',
          website: 'https://citymuseum.example',
          wikipedia: 'en:City Museum',
          wikidata: 'Q42',
          'contact:phone': '+44 20 0000 0000',
        },
      }],
    };

    test('adds address, opening hours, links and phone, and ranks by them', async () => {
      postSpy.mockImplementation((url, body) => {
        if (isOrs(url)) return Promise.resolve(orsOk());
        if (isTagLookup(body)) return Promise.resolve({ data: fullTags });
        return Promise.reject(httpError(500));
      });

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      expect(res.body.pois[0]).toMatchObject({
        id: 'node/2',
        name: 'City Museum',
        address: 'Museum Street 7, London',
        openingHours: 'Tu-Su 10:00-17:00',
        website: 'https://citymuseum.example/',
        wikipedia: 'en:City Museum',
        wikidata: 'Q42',
        phone: '+44 20 0000 0000',
        score: 8, // wiki 3 + website 2 + museum 2 + hours 1
      });

      const lookup = postSpy.mock.calls.find(([, body]) => isTagLookup(body));
      expect(decodeURIComponent(lookup[1])).toMatch(/node\(id:1,2,3,4\)|node\(id:[\d,]+\)/);
      expect((await PoiCache.findOne().lean()).createdAt.getTime()).toBeGreaterThan(Date.now() - 60000);
    });

    test('still answers when enrichment fails, caching the result for ~1h only', async () => {
      postSpy.mockImplementation((url) => (isOrs(url) ? Promise.resolve(orsOk()) : Promise.reject(httpError(502))));

      const res = await alongRoute(alongRouteBody());

      expect(res.status).toBe(200);
      expect(res.body.pois.length).toBeGreaterThan(0);
      const entry = await PoiCache.findOne().lean();
      const expiresInHours = (entry.createdAt.getTime() + 24 * 3600 * 1000 - Date.now()) / 3600000;
      expect(expiresInHours).toBeGreaterThan(0.9);
      expect(expiresInHours).toBeLessThan(1.1);
    });
  });
});
