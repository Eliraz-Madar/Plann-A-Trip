import { useState } from 'react';
import { planRoute } from '../services/routeService';
import { fetchWeatherForecast } from '../services/weatherService';
import { fetchPointsOfInterest } from '../services/poiService';
import { normalizePOIs } from '../utils/normalizePOIs';
import { isTimeoutError, TIMEOUT_MESSAGE } from '../utils/httpErrors';

/**
 * Wraps the "plan a trip" workflow: plans the route, fetches points of
 * interest (normalizing them as soon as they arrive), fetches the weather,
 * and fetches a representative trip image.
 *
 * @param {Object} deps
 * @param {(location: string, type: string) => Promise<void>} deps.fetchTripImage
 * @param {() => void} deps.resetImage
 */
export default function useTripPlanner({ fetchTripImage, resetImage }) {
  const [route, setRoute] = useState([]);
  const [weather, setWeather] = useState(null);
  const [weatherWarning, setWeatherWarning] = useState(false);
  const [pois, setPois] = useState([]);
  const [poiWarning, setPoiWarning] = useState(false);
  // Unlike poiWarning (a dismissible toast), this stays set so the page can
  // explain an empty POI section instead of silently hiding it.
  const [poisFailed, setPoisFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const dismissPoiWarning = () => setPoiWarning(false);
  const dismissWeatherWarning = () => setWeatherWarning(false);

  const plan = async (formData) => {
    setLoading(true);
    setError('');
    setRoute([]);
    setPois([]);
    setWeather(null);
    setWeatherWarning(false);
    setPoiWarning(false);
    setPoisFailed(false);
    resetImage();

    try {
      const routeResult = await planRoute({
        startLocation: formData.startLocation,
        endLocation: formData.endLocation,
        tripType: formData.tripType,
        routePreference: formData.routePreference,
        isCircular: formData.isCircular,
        maxDistancePerDay: formData.maxDistancePerDay
      });

      setRoute(routeResult.coordinates);

      // Normalize POIs as soon as the fetch resolves, rather than reactively
      // re-parsing whatever ends up in state -- malformed entries are
      // dropped (not defaulted to [0,0]) and surfaced via poiWarning.
      const { pois: cleanPois, failed: poisFailed } = await fetchPointsOfInterest(
        routeResult.coordinates,
        formData.tripType
      );
      const { pois: normalizedPois, hadMalformed } = normalizePOIs(cleanPois);
      setPois(normalizedPois);
      if (poisFailed || hadMalformed) setPoiWarning(true);
      setPoisFailed(poisFailed);

      // Weather is a non-critical, separately-isolated step: a failure here
      // must not block the image fetch below or surface the scary "Failed to
      // plan trip" error, since the route/POIs already succeeded.
      try {
        const weatherData = await fetchWeatherForecast({
          lat: routeResult.startLocationRaw.lat,
          lon: routeResult.startLocationRaw.lon
        });
        setWeather(weatherData);
      } catch (weatherErr) {
        console.error('Error fetching weather forecast:', weatherErr);
        setWeather(null);
        setWeatherWarning(true);
      }

      // Try to get the most relevant location information for the image
      let imageSearchLocation;
      if (formData.tripType === 'foot-hiking' && formData.isCircular) {
        // For circular hiking trips, only use the start location
        imageSearchLocation = formData.startLocation;
      } else if (formData.endLocation && formData.endLocation.trim() !== '') {
        // For trips with an end destination, prioritize that for the image
        imageSearchLocation = formData.endLocation;
      } else {
        // Fallback to start location
        imageSearchLocation = formData.startLocation;
      }

      await fetchTripImage(imageSearchLocation, formData.tripType);
    } catch (err) {
      console.error('Error planning trip:', err);
      if (isTimeoutError(err)) {
        setError(TIMEOUT_MESSAGE);
      } else {
        setError('Failed to plan trip: ' + (err.response?.data?.error?.message || err.message));
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    route,
    weather,
    weatherWarning,
    dismissWeatherWarning,
    pois,
    poiWarning,
    dismissPoiWarning,
    poisFailed,
    loading,
    error,
    plan
  };
}
