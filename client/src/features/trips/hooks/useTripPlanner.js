import { useRef, useState } from 'react';
import { planRoute } from '../services/routeService';
import { fetchWeatherForecast } from '../../weather';
import { fetchPointsOfInterest } from '../services/poiService';
import { normalizePOIs } from '../utils/normalizePOIs';
import { isTimeoutError, TIMEOUT_MESSAGE } from '../../../lib/httpErrors';

/**
 * Wraps the "plan a trip" workflow: plans the route, then -- once the route
 * is shown -- fetches points of interest, the weather and a representative
 * trip image in parallel.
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
  // Unlike poiWarning (a dismissible toast for partial results), this means
  // the POI service was unavailable altogether; it stays set so the page can
  // say so instead of silently showing an empty section.
  const [poisFailed, setPoisFailed] = useState(false);
  const [poisLoading, setPoisLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Each plan() gets an id; late results from an older plan are ignored.
  const latestPlan = useRef(0);

  const dismissPoiWarning = () => setPoiWarning(false);
  const dismissWeatherWarning = () => setWeatherWarning(false);

  const plan = async (formData) => {
    const planId = latestPlan.current + 1;
    latestPlan.current = planId;
    const isCurrent = () => latestPlan.current === planId;

    setLoading(true);
    setError('');
    setRoute([]);
    setPois([]);
    setWeather(null);
    setWeatherWarning(false);
    setPoiWarning(false);
    setPoisFailed(false);
    setPoisLoading(false);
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
      if (!isCurrent()) return;

      setRoute(routeResult.coordinates);
      // The route is ready: show it now. POIs, weather and the image are
      // independent extras, loaded in parallel; none of them can fail the plan.
      setLoading(false);
      setPoisLoading(true);

      const loadPois = async () => {
        try {
          const { pois: rawPois, failed, unavailable } = await fetchPointsOfInterest(
            routeResult.coordinates,
            formData.tripType
          );
          // Malformed entries are dropped (not defaulted to [0,0]) and
          // surfaced via poiWarning.
          const { pois: normalizedPois, hadMalformed } = normalizePOIs(rawPois);
          if (!isCurrent()) return;
          setPois(normalizedPois);
          setPoisFailed(unavailable);
          if ((failed && !unavailable) || hadMalformed) setPoiWarning(true);
        } finally {
          if (isCurrent()) setPoisLoading(false);
        }
      };

      const loadWeather = async () => {
        try {
          const weatherData = await fetchWeatherForecast({
            lat: routeResult.startLocationRaw.lat,
            lon: routeResult.startLocationRaw.lon
          });
          if (isCurrent()) setWeather(weatherData);
        } catch (weatherErr) {
          console.error('Error fetching weather forecast:', weatherErr);
          if (!isCurrent()) return;
          setWeather(null);
          setWeatherWarning(true);
        }
      };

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

      await Promise.allSettled([
        loadPois(),
        loadWeather(),
        fetchTripImage(imageSearchLocation, formData.tripType),
      ]);
    } catch (err) {
      console.error('Error planning trip:', err);
      if (!isCurrent()) return;
      if (isTimeoutError(err)) {
        setError(TIMEOUT_MESSAGE);
      } else {
        setError('Failed to plan trip: ' + (err.response?.data?.error?.message || err.message));
      }
    } finally {
      if (isCurrent()) setLoading(false);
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
    poisLoading,
    loading,
    error,
    plan
  };
}
