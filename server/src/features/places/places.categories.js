// Whitelisted POI categories, mapped to both providers:
//  - ors: openpoiservice category id -> the OSM tag it stands for
//         (ids from POST /openpoiservice/v0/pois { request: "list" })
//  - osm: OpenStreetMap tag filters for the Overpass fallback, as [key, valueRegex]
// `named: false` categories may return unnamed features (viewpoints,
// springs, shelters often have no name); other categories require a name.
const CATEGORIES = {
  viewpoint: { label: 'Viewpoint', named: false, ors: { 627: 'tourism=viewpoint' }, osm: [['tourism', 'viewpoint']] },
  peak: { label: 'Mountain Peak', ors: { 335: 'natural=peak' }, osm: [['natural', 'peak']] },
  water: {
    label: 'Water Source',
    named: false,
    ors: { 338: 'natural=spring', 166: 'amenity=drinking_water', 182: 'amenity=water_point' },
    osm: [['natural', 'spring'], ['amenity', 'drinking_water|water_point']],
  },
  shelter: {
    label: 'Shelter',
    named: false,
    ors: { 175: 'amenity=shelter', 101: 'tourism=alpine_hut', 110: 'tourism=wilderness_hut' },
    osm: [['amenity', 'shelter'], ['tourism', 'wilderness_hut|alpine_hut']],
  },
  nature: { label: 'Nature Reserve', ors: { 279: 'leisure=nature_reserve' }, osm: [['leisure', 'nature_reserve']] },
  attraction: {
    label: 'Attraction',
    ors: {
      622: 'tourism=attraction', 134: 'tourism=museum', 132: 'tourism=gallery', 310: 'tourism=zoo', 309: 'tourism=theme_park',
    },
    osm: [['tourism', 'attraction|museum|gallery|zoo|theme_park']],
  },
  historic: {
    label: 'Historic Site',
    ors: {
      240: 'historic=monument', 224: 'historic=castle', 237: 'historic=memorial',
      243: 'historic=ruins', 223: 'historic=archaeological_site', 232: 'historic=fort',
    },
    osm: [['historic', 'monument|castle|memorial|ruins|archaeological_site|fort']],
  },
  bike: {
    label: 'Bike Service',
    ors: { 429: 'shop=bicycle', 584: 'amenity=bicycle_rental', 585: 'amenity=bicycle_repair_station' },
    osm: [['shop', 'bicycle'], ['amenity', 'bicycle_rental|bicycle_repair_station']],
  },
  food: { label: 'Food & Drink', ors: { 570: 'amenity=restaurant', 564: 'amenity=cafe' }, osm: [['amenity', 'restaurant|cafe']] },
  lodging: {
    label: 'Accommodation',
    ors: { 108: 'tourism=hotel', 106: 'tourism=guest_house', 107: 'tourism=hostel', 103: 'tourism=camp_site' },
    osm: [['tourism', 'hotel|guest_house|hostel|camp_site']],
  },
  fuel: { label: 'Fuel Station', ors: { 596: 'amenity=fuel' }, osm: [['amenity', 'fuel']] },
  picnic: { label: 'Picnic Site', named: false, ors: { 625: 'tourism=picnic_site' }, osm: [['tourism', 'picnic_site']] },
  park: { label: 'Park', ors: { 280: 'leisure=park' }, osm: [['leisure', 'park']] },
};

const CATEGORY_NAMES = Object.keys(CATEGORIES);

// More specific display types than the category label, keyed by tag value.
const TYPE_LABELS = {
  viewpoint: 'Viewpoint',
  museum: 'Museum',
  gallery: 'Gallery',
  zoo: 'Zoo',
  theme_park: 'Theme Park',
  wilderness_hut: 'Hut',
  alpine_hut: 'Hut',
  hotel: 'Hotel',
  guest_house: 'Guest House',
  hostel: 'Hostel',
  camp_site: 'Campsite',
  spring: 'Spring',
  drinking_water: 'Drinking Water',
  water_point: 'Drinking Water',
  restaurant: 'Restaurant',
  cafe: 'Cafe',
  bicycle_rental: 'Bike Rental',
  bicycle_repair_station: 'Bike Repair Station',
  bicycle: 'Bike Shop',
  memorial: 'Memorial',
  monument: 'Monument',
  castle: 'Castle',
  ruins: 'Ruins',
  archaeological_site: 'Archaeological Site',
  fort: 'Fort',
};

const ORS_ID_TO_MATCH = new Map(
  CATEGORY_NAMES.flatMap((name) => Object.entries(CATEGORIES[name].ors).map(([id, tag]) => {
    const [key, value] = tag.split('=');
    return [Number(id), { category: name, key, value }];
  }))
);

const orsCategoryIds = (categories) => [...new Set(categories.flatMap((name) => Object.keys(CATEGORIES[name].ors).map(Number)))];

const toMatch = (category, key, value) => ({
  category,
  type: TYPE_LABELS[value] || CATEGORIES[category].label,
  kind: { key, value },
  allowsUnnamed: CATEGORIES[category].named === false,
});

// ORS feature properties.category_ids looks like { "622": { category_name: "attraction", ... } }.
const classifyOrs = (categoryIds, requested) => {
  for (const id of Object.keys(categoryIds || {})) {
    const match = ORS_ID_TO_MATCH.get(Number(id));
    if (match && requested.includes(match.category)) return toMatch(match.category, match.key, match.value);
  }
  return null;
};

const classifyOsm = (tags, requested) => {
  for (const name of requested) {
    for (const [key, values] of CATEGORIES[name].osm) {
      const value = tags[key];
      if (value && new RegExp(`^(${values})$`).test(value)) return toMatch(name, key, value);
    }
  }
  return null;
};

module.exports = {
  CATEGORIES,
  CATEGORY_NAMES,
  orsCategoryIds,
  classifyOrs,
  classifyOsm,
};
