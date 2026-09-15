// Default fallback images by trip type, used when no Unsplash image is
// available. These are bundled local assets (client/public/images/) rather
// than remote Unsplash URLs, so the fallback still works even when Unsplash
// itself (or the network) is unreachable -- see also TripForm.js's onError
// handler, which swaps to LOCAL_PLACEHOLDER_IMAGE if a fetched image URL
// fails to load in the browser for any reason.
export const LOCAL_PLACEHOLDER_IMAGE = '/images/hiking-trails.jpg';

export const getDefaultImageByTripType = (type) => {
  switch (type) {
    case 'foot-hiking':
      return '/images/hiking-trails.jpg';
    case 'cycling-regular':
      return '/images/cycling-routes.jpeg';
    case 'driving-car':
      return '/images/road-trip.jpeg';
    default:
      return LOCAL_PLACEHOLDER_IMAGE;
  }
};
