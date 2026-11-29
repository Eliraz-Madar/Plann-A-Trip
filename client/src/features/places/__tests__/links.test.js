import { googleMapsUrl, wikipediaUrl, safeWebsiteUrl, formatDistance, formatKm } from '../links';

describe('googleMapsUrl', () => {
  test('builds a coordinate search URL', () => {
    expect(googleMapsUrl(51.5194, -0.127)).toBe('https://www.google.com/maps/search/?api=1&query=51.5194%2C-0.127');
  });

  test('returns null for missing or non-numeric coordinates', () => {
    expect(googleMapsUrl(undefined, 1)).toBeNull();
    expect(googleMapsUrl('51', '0')).toBeNull();
    expect(googleMapsUrl(NaN, 0)).toBeNull();
  });
});

describe('wikipediaUrl', () => {
  test.each([
    ['en:British Museum', 'https://en.wikipedia.org/wiki/British_Museum'],
    ["en:Sir John Soane's Museum", "https://en.wikipedia.org/wiki/Sir_John_Soane's_Museum"],
    ['de:Kölner Dom', 'https://de.wikipedia.org/wiki/K%C3%B6lner_Dom'],
    ['he:מצדה', 'https://he.wikipedia.org/wiki/%D7%9E%D7%A6%D7%93%D7%94'],
    ['zh-yue:維多利亞港', 'https://zh-yue.wikipedia.org/wiki/%E7%B6%AD%E5%A4%9A%E5%88%A9%E4%BA%9E%E6%B8%AF'],
    ['AC/DC', 'https://en.wikipedia.org/wiki/AC/DC'],
    ['Plain Title', 'https://en.wikipedia.org/wiki/Plain_Title'],
  ])('%s', (tag, expected) => {
    expect(wikipediaUrl(tag)).toBe(expected);
  });

  test('cannot be used to point at another host', () => {
    expect(new URL(wikipediaUrl('en:evil.example/x?y')).host).toBe('en.wikipedia.org');
    expect(new URL(wikipediaUrl('//evil.example')).host).toBe('en.wikipedia.org');
  });

  test('returns null for empty input', () => {
    expect(wikipediaUrl('')).toBeNull();
    expect(wikipediaUrl(undefined)).toBeNull();
  });
});

describe('safeWebsiteUrl', () => {
  test.each([
    ['https://www.britishmuseum.org', 'https://www.britishmuseum.org/'],
    ['http://example.com/path?q=1', 'http://example.com/path?q=1'],
    ['www.example.com', 'https://www.example.com/'],
    ['  https://example.com  ', 'https://example.com/'],
  ])('allows %s', (input, expected) => {
    expect(safeWebsiteUrl(input)).toBe(expected);
  });

  test.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'ftp://example.com',
    'mailto:a@example.com',
    '',
    null,
  ])('rejects %p', (input) => {
    expect(safeWebsiteUrl(input)).toBeNull();
  });
});

describe('distance formatting', () => {
  test('formatDistance uses m below 1 km, km with one decimal above', () => {
    expect(formatDistance(42.4)).toBe('42 m');
    expect(formatDistance(999)).toBe('999 m');
    expect(formatDistance(1000)).toBe('1.0 km');
    expect(formatDistance(3240)).toBe('3.2 km');
    expect(formatDistance(undefined)).toBe('');
  });

  test('formatKm', () => {
    expect(formatKm(3240)).toBe('3.2');
    expect(formatKm(undefined)).toBe('?');
  });
});
