import axios from 'axios';

const REQUEST_TIMEOUT_MS = 12000;

// A response can come back HTTP 200 but still carry a `remark` field when
// Overpass truncated or timed out a query -- that's a partial result, not a
// complete one, so it's treated the same as a request failure for warning
// purposes even though whatever elements it did return are still kept.
const isPartialOrFailedResponse = (data) => !!data?.remark;

// Overpass instances are shared public servers that are regularly
// overloaded or unreachable, so each query falls through a list of mirrors.
// The last mirror that answered is tried first next time, so one dead server
// doesn't cost a full timeout on every request.
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
let preferredEndpoint = 0;

const queryOverpass = async (data) => {
  let lastError;
  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
    const index = (preferredEndpoint + i) % OVERPASS_ENDPOINTS.length;
    try {
      const response = await axios.post(
        OVERPASS_ENDPOINTS[index],
        new URLSearchParams({ data }),
        { timeout: REQUEST_TIMEOUT_MS }
      );
      preferredEndpoint = index;
      return response;
    } catch (error) {
      lastError = error;
      console.warn(`Overpass mirror ${OVERPASS_ENDPOINTS[index]} failed:`, error.message);
    }
  }
  throw lastError;
};

// Type-mapping for POIs found near a route checkpoint. Kept separate from
// buildDestinationPOI below since the two have always used slightly
// different category rules -- unifying them would be an unrelated behavior
// change beyond this pass's scope.
const buildCheckpointPOI = (poi, index, tripType) => {
  let type = 'Attraction';

  if (tripType === 'foot-hiking') {
    if (poi.tags.natural === 'peak') type = 'Mountain Peak';
    else if (poi.tags.natural === 'water') type = 'Water Source';
    else if (poi.tags.natural === 'spring') type = 'Spring';
    else if (poi.tags.tourism === 'viewpoint') type = 'Viewpoint';
    else if (poi.tags.tourism === 'wilderness_hut') type = 'Hut';
    else if (poi.tags.amenity === 'shelter') type = 'Shelter';
    else if (poi.tags.leisure === 'nature_reserve') type = 'Nature Reserve';
    else if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
  } else if (tripType === 'cycling-regular') {
    if (poi.tags.shop === 'bicycle') type = 'Bike Shop';
    else if (poi.tags.amenity === 'bicycle_rental') type = 'Bike Rental';
    else if (poi.tags.amenity === 'bicycle_repair_station') type = 'Bike Repair';
    else if (poi.tags.amenity === 'cafe') type = 'Cafe';
    else if (poi.tags.amenity === 'drinking_water') type = 'Water Source';
    else if (poi.tags.amenity === 'shelter') type = 'Rest Area';
    else if (poi.tags.tourism === 'picnic_site') type = 'Picnic Area';
    else if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
  } else {
    if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
    else if (poi.tags.amenity === 'restaurant') type = 'Restaurant';
    else if (poi.tags.amenity === 'cafe') type = 'Cafe';
    else if (poi.tags.amenity === 'hotel') type = 'Hotel';
    else if (poi.tags.amenity === 'fuel') type = 'Gas Station';
    else if (poi.tags.leisure === 'park') type = 'Park';
  }

  return {
    id: `r_${Date.now()}_${poi.id}_${index}`,
    name: poi.tags.name || 'Unnamed Attraction',
    type,
    location: [poi.lat, poi.lon],
    description: poi.tags.description || ''
  };
};

// Type-mapping for POIs found at the trip destination -- see note above.
const buildDestinationPOI = (poi, index, tripType) => {
  let type = 'Attraction';

  if (tripType === 'foot-hiking') {
    if (poi.tags.natural === 'peak') type = 'Mountain Peak';
    else if (poi.tags.tourism === 'viewpoint') type = 'Viewpoint';
    else if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
    else if (poi.tags.amenity === 'restaurant') type = 'Restaurant';
    else if (poi.tags.amenity === 'cafe') type = 'Cafe';
  } else if (tripType === 'cycling-regular') {
    if (poi.tags.shop === 'bicycle') type = 'Bike Shop';
    else if (poi.tags.amenity === 'restaurant') type = 'Restaurant';
    else if (poi.tags.amenity === 'cafe') type = 'Cafe';
    else if (poi.tags.amenity === 'hotel') type = 'Hotel';
    else if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
  } else {
    if (poi.tags.tourism) type = poi.tags.tourism;
    else if (poi.tags.historic) type = 'Historic Site';
    else if (poi.tags.amenity === 'restaurant') type = 'Restaurant';
    else if (poi.tags.amenity === 'cafe') type = 'Cafe';
    else if (poi.tags.amenity === 'hotel') type = 'Hotel';
  }

  return {
    id: `d_${Date.now()}_${poi.id}_${index}`,
    name: poi.tags.name,
    type,
    location: [poi.lat, poi.lon],
    description: poi.tags.description || '',
    isDestination: true
  };
};

const addDeduplicated = (pois, allPOIs, poiNameLocationMap) => {
  pois.forEach((poi) => {
    const nameLocationKey = `${poi.name}-${poi.location[0].toFixed(3)}-${poi.location[1].toFixed(3)}`;
    if (!poiNameLocationMap.has(nameLocationKey)) {
      poiNameLocationMap.set(nameLocationKey, poi);
      allPOIs.push(poi);
    }
  });
};

const buildCheckpointQuery = (tripType) => {
  const commonQuery = `
    node["tourism"](around:10000,{lat},{lon});
    node["historic"](around:10000,{lat},{lon});
  `;

  if (tripType === 'foot-hiking') {
    return `
      ${commonQuery}
      node["natural"="peak"](around:15000,{lat},{lon});
      node["natural"="spring"](around:10000,{lat},{lon});
      node["natural"="water"](around:10000,{lat},{lon});
      node["tourism"="viewpoint"](around:15000,{lat},{lon});
      node["tourism"="wilderness_hut"](around:15000,{lat},{lon});
      node["amenity"="shelter"](around:10000,{lat},{lon});
      node["leisure"="nature_reserve"](around:15000,{lat},{lon});
    `;
  }
  if (tripType === 'cycling-regular') {
    return `
      ${commonQuery}
      node["shop"="bicycle"](around:10000,{lat},{lon});
      node["amenity"="bicycle_rental"](around:10000,{lat},{lon});
      node["amenity"="bicycle_repair_station"](around:10000,{lat},{lon});
      node["amenity"="cafe"](around:10000,{lat},{lon});
      node["amenity"="drinking_water"](around:10000,{lat},{lon});
      node["amenity"="shelter"](around:10000,{lat},{lon});
      node["tourism"="picnic_site"](around:10000,{lat},{lon});
    `;
  }
  return `
    ${commonQuery}
    node["amenity"="restaurant"](around:10000,{lat},{lon});
    node["amenity"="cafe"](around:10000,{lat},{lon});
    node["amenity"="hotel"](around:10000,{lat},{lon});
    node["amenity"="fuel"](around:10000,{lat},{lon});
    node["leisure"="park"](around:10000,{lat},{lon});
  `;
};

// Fetches POIs near a single checkpoint. Never throws -- a failure (network
// error, timeout, or a partial/truncated Overpass response) is reported via
// the returned `failed` flag instead, so one bad checkpoint doesn't take
// down the others.
const fetchCheckpointPOIs = async (point, tripType) => {
  try {
    const query = buildCheckpointQuery(tripType).replace(/{lat}/g, point[0]).replace(/{lon}/g, point[1]);

    const response = await queryOverpass(`
      [out:json];
      (
        ${query}
      );
      out body;
    `);

    const failed = isPartialOrFailedResponse(response.data);

    if (!response.data || !response.data.elements) {
      return { pois: [], failed };
    }

    const pois = response.data.elements
      .filter(poi => poi.tags && (poi.tags.name || poi.tags.tourism || poi.tags.natural || poi.tags.historic))
      .map((poi, index) => buildCheckpointPOI(poi, index, tripType))
      .slice(0, 4); // Take top 4 from each checkpoint

    return { pois, failed };
  } catch (error) {
    console.warn('Checkpoint POI request failed:', error.message);
    return { pois: [], failed: true };
  }
};

/**
 * Fetches points of interest along a route based on trip type.
 * @param {Array} route - Array of [lat, lon] coordinates
 * @param {string} tripType - Type of trip (foot-hiking, cycling-regular, driving-car)
 * @returns {Promise<{pois: Array, failed: boolean}>} - POIs gathered so far, and
 *   whether any individual checkpoint/destination request failed or returned a
 *   partial (truncated/timed-out) Overpass response.
 */
export const fetchPointsOfInterest = async (route, tripType) => {
  if (!['driving-car', 'cycling-regular', 'foot-hiking'].includes(tripType)) {
    return { pois: [], failed: false };
  }

  // Import routeService to avoid circular dependency
  const { getRouteCheckpoints } = require('./routeService');
  const routePoints = getRouteCheckpoints(route, 3); // Get 3 points along the route

  const allPOIs = [];
  const poiNameLocationMap = new Map(); // To track and deduplicate POIs
  let anyFailed = false;

  // Each checkpoint is fetched independently -- one failing/timing-out
  // request doesn't discard POIs already gathered from the others.
  for (const point of routePoints) {
    const { pois, failed } = await fetchCheckpointPOIs(point, tripType);
    if (failed) anyFailed = true;
    addDeduplicated(pois, allPOIs, poiNameLocationMap);
  }

  const destinationFailed = await fetchDestinationPOIsWithDeduplication(route, tripType, allPOIs, poiNameLocationMap);
  if (destinationFailed) anyFailed = true;

  return { pois: allPOIs, failed: anyFailed };
};

/**
 * Fetches points of interest at the destination with deduplication.
 * @param {Array} route - Route coordinates
 * @param {string} tripType - Type of trip
 * @param {Array} allPOIs - Array to add POIs to
 * @param {Map} poiNameLocationMap - Map to track POIs for deduplication
 * @returns {Promise<boolean>} - true if the request failed or returned a partial response
 */
export const fetchDestinationPOIsWithDeduplication = async (route, tripType, allPOIs, poiNameLocationMap) => {
  try {
    const commonQuery = `
      node["tourism"](around:10000,{lat},{lon});
      node["historic"](around:10000,{lat},{lon});
    `;

    const destPoint = route[route.length - 1];

    let destQueryElements = '';

    if (tripType === 'foot-hiking') {
      destQueryElements = `
        ${commonQuery.replace(/{lat}/g, destPoint[0]).replace(/{lon}/g, destPoint[1])}
        node["natural"="peak"](around:15000,${destPoint[0]},${destPoint[1]});
        node["tourism"="viewpoint"](around:15000,${destPoint[0]},${destPoint[1]});
        node["amenity"="restaurant"](around:10000,${destPoint[0]},${destPoint[1]});
        node["amenity"="cafe"](around:10000,${destPoint[0]},${destPoint[1]});
      `;
    } else if (tripType === 'cycling-regular') {
      destQueryElements = `
        ${commonQuery.replace(/{lat}/g, destPoint[0]).replace(/{lon}/g, destPoint[1])}
        node["amenity"="restaurant"](around:10000,${destPoint[0]},${destPoint[1]});
        node["amenity"="cafe"](around:10000,${destPoint[0]},${destPoint[1]});
        node["amenity"="hotel"](around:10000,${destPoint[0]},${destPoint[1]});
        node["shop"="bicycle"](around:10000,${destPoint[0]},${destPoint[1]});
      `;
    } else {
      destQueryElements = `
        ${commonQuery.replace(/{lat}/g, destPoint[0]).replace(/{lon}/g, destPoint[1])}
        node["amenity"="restaurant"](around:15000,${destPoint[0]},${destPoint[1]});
        node["amenity"="cafe"](around:15000,${destPoint[0]},${destPoint[1]});
        node["amenity"="hotel"](around:15000,${destPoint[0]},${destPoint[1]});
      `;
    }

    const destResponse = await queryOverpass(`
      [out:json];
      (
        ${destQueryElements}
      );
      out body;
    `);

    const failed = isPartialOrFailedResponse(destResponse.data);

    if (destResponse.data && destResponse.data.elements) {
      const destPOIs = destResponse.data.elements
        .filter(poi => poi.tags && poi.tags.name)
        .map((poi, index) => buildDestinationPOI(poi, index, tripType))
        .slice(0, 5); // Take top 5 from destination

      addDeduplicated(destPOIs, allPOIs, poiNameLocationMap);
    }

    return failed;
  } catch (error) {
    console.warn('Destination POI request failed:', error.message);
    return true;
  }
};
