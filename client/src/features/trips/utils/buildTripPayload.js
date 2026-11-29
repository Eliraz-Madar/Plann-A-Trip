import { extractCity, extractCountry } from './location';
import { getDefaultImageByTripType } from './tripImages';

// Ensures each POI has the shape the server/MongoDB expects.
const formatPOI = (poi) => ({
  id: poi.id || `poi_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
  name: poi.name || 'Unnamed Location',
  type: poi.type || 'Unknown',
  location: Array.isArray(poi.location) && poi.location.length === 2 ? poi.location : [0, 0],
  description: typeof poi.description === 'string' ? poi.description : '',
  isDestination: !!poi.isDestination
});

/**
 * Builds the trip payload sent to the server, from the raw form data, the
 * planned route, the points of interest, and the already-computed trip
 * metrics (distance/day-count/adjustment info/image).
 *
 * @param {Object} formData - The raw form data (tripType, isCircular, startLocation, endLocation, maxDistancePerDay, ...)
 * @param {Array} route - Array of [lat, lon] coordinates
 * @param {Array} pois - Points of interest to attach to the trip
 * @param {Object} adjustment - Computed trip metrics:
 *   { totalDistance, actualNumberOfDays, finalIsMultiDay, wasAdjusted, originalNumberOfDays, dailyDistances, imageUrl }
 * @returns {Object} tripData ready for saveTrip()
 */
export const buildTripPayload = (formData, route, pois, adjustment) => {
  const {
    totalDistance,
    actualNumberOfDays,
    finalIsMultiDay,
    wasAdjusted,
    originalNumberOfDays,
    dailyDistances,
    imageUrl
  } = adjustment;

  const tripName = `${formData.tripType === 'foot-hiking' ? 'Hiking' :
                  formData.tripType === 'cycling-regular' ? 'Cycling' : 'Driving'} ${
                  formData.isCircular ? 'Loop around' : 'Trip from'} ${formData.startLocation}${
                  !formData.isCircular ? ` to ${formData.endLocation}` : ''}`;

  let tripDescription = `A ${formData.tripType.replace(/-/g, ' ')} trip ${formData.isCircular ? 'around' : 'from'} ${formData.startLocation}${!formData.isCircular ? ` to ${formData.endLocation}` : ''} . Total distance: ${totalDistance.toFixed(1)} km over ${actualNumberOfDays} day${actualNumberOfDays > 1 ? 's' : ''}.`;

  if (wasAdjusted) {
    tripDescription += ` Originally planned for ${originalNumberOfDays} day${originalNumberOfDays > 1 ? 's' : ''}, adjusted to ${actualNumberOfDays} days for cycling safety (max ${formData.maxDistancePerDay}km/day).`;
  } else if (formData.tripType === 'cycling-regular') {
    tripDescription += ` Daily cycling distance: approximately ${Math.round(totalDistance / actualNumberOfDays)}km per day.`;
  }

  const formattedPOIs = pois.map(formatPOI);

  return {
    name: tripName,
    description: tripDescription,
    type: formData.tripType,
    startLocation: {
      type: 'Point',
      coordinates: [route[0][1], route[0][0]], // [longitude, latitude]
      city: extractCity(formData.startLocation),
      country: extractCountry(formData.startLocation)
    },
    endLocation: {
      type: 'Point',
      coordinates: [route[route.length - 1][1], route[route.length - 1][0]],
      city: formData.isCircular ? extractCity(formData.startLocation) : extractCity(formData.endLocation),
      country: formData.isCircular ? extractCountry(formData.startLocation) : extractCountry(formData.endLocation)
    },
    route: {
      type: 'LineString',
      coordinates: route.map(coord => [coord[1], coord[0]]) // Convert to [longitude, latitude]
    },
    pointsOfInterest: formattedPOIs,
    totalDistance,
    isCircular: formData.isCircular,
    isMultiDay: finalIsMultiDay,
    maxDistancePerDay: formData.maxDistancePerDay,
    numberOfDays: actualNumberOfDays,
    dailyDistances,
    wasAdjusted,
    originalNumberOfDays: wasAdjusted ? originalNumberOfDays : actualNumberOfDays,
    startDate: new Date(),
    endDate: new Date(Date.now() + (actualNumberOfDays * 24 * 60 * 60 * 1000)),
    imageUrl: imageUrl || getDefaultImageByTripType(formData.tripType)
  };
};
