import React, { useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  CircularProgress,
  Snackbar,
  Alert
} from '@mui/material';
import L from 'leaflet';

// Fix for default marker icons in Leaflet with React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
import { useAuth } from '../../auth';
import { WeatherForecast } from '../../weather';

// Import components
import TripForm from './TripForm';
import TripMap from './TripMap';
import PointsOfInterest from './PointsOfInterest';
import CyclingPlan from './CyclingPlan';
import AdjustmentSnackbar from './AdjustmentSnackbar';

// Import services
import { calculateTotalDistance, calculateDailyDistances } from '../services/routeService';
import { saveTrip as saveTripService } from '../api';
import { getPoiCategories } from '../services/poiService';

// Import hooks/utils
import useTripImage from '../hooks/useTripImage';
import useTripPlanner from '../hooks/useTripPlanner';
import useDayAdjustment from '../hooks/useDayAdjustment';
import { buildTripPayload } from '../utils/buildTripPayload';

// Set up the default marker icon for Leaflet
L.Marker.prototype.options.icon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

const TripPlanner = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const tripOptions = location.state || {};

  // State for form data
  const [formData, setFormData] = useState({
    tripType: tripOptions.tripType || 'foot-hiking',
    routePreference: tripOptions.preference || 'recommended',
    isCircular: tripOptions.options?.isCircular || false,
    isMultiDay: tripOptions.options?.isMultiDay || false,
    maxDistancePerDay: tripOptions.options?.maxDistancePerDay ||
      (tripOptions.tripType === 'foot-hiking' ? 15 :
       tripOptions.tripType === 'cycling-regular' ? 60 : 0),
    minDistancePerDay: tripOptions.options?.minDistancePerDay ||
      (tripOptions.tripType === 'foot-hiking' ? 5 : 0),
    startLocation: '',
    endLocation: '',
    numberOfDays: tripOptions.options?.numberOfDays || 2
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const { imageUrl, fetchTripImage, resetImage } = useTripImage();
  const {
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
  } = useTripPlanner({ fetchTripImage, resetImage });
  const { adjustedFormData, notification, dismissNotification } = useDayAdjustment(route, formData);

  // POI selected in the list ("Show on map") or by clicking its marker.
  const [selectedPoiId, setSelectedPoiId] = useState(null);
  const mapSectionRef = useRef(null);
  const showPoiOnMap = (poiId) => {
    setSelectedPoiId(poiId);
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const poiCategories = useMemo(() => getPoiCategories(formData.tripType), [formData.tripType]);

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSelectedPoiId(null);
    await plan(formData);
  };

  // Daily distances, derived from the route + the already-adjusted day count
  // (no separate recomputation here -- calculateDailyDistances/calculateMinimumDays
  // in routeService.js are the single source of truth).
  const dailyDistancesForDisplay = useMemo(
    () => (route.length > 0
      ? calculateDailyDistances(
          route,
          adjustedFormData.tripType,
          adjustedFormData.numberOfDays,
          adjustedFormData.isMultiDay,
          adjustedFormData.maxDistancePerDay
        )
      : []),
    [route, adjustedFormData.tripType, adjustedFormData.numberOfDays, adjustedFormData.isMultiDay, adjustedFormData.maxDistancePerDay]
  );

  // Save trip to database
  const handleSaveTrip = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (isSaving) return; // guard against double-submit in addition to the disabled button

    try {
      setIsSaving(true);
      setSaveError('');

      const totalDistance = calculateTotalDistance(route);
      const actualNumberOfDays = dailyDistancesForDisplay.length;
      const wasAdjusted = notification.originalDays > 0 &&
                         notification.originalDays !== actualNumberOfDays;

      const tripData = buildTripPayload(formData, route, pois, {
        totalDistance,
        actualNumberOfDays,
        finalIsMultiDay: adjustedFormData.isMultiDay,
        wasAdjusted,
        originalNumberOfDays: notification.originalDays,
        dailyDistances: dailyDistancesForDisplay,
        imageUrl
      });

      await saveTripService(tripData);
      navigate('/trips');
    } catch (err) {
      console.error('Error saving trip:', err);
      setSaveError(err.message || 'Failed to save trip');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Container>
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Plan Your Trip
        </Typography>

        <Grid container spacing={4}>
          {/* Trip Form */}
          <Grid item xs={12} md={4}>
            <Paper elevation={3} sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <TripForm
                formData={adjustedFormData}
                handleChange={handleChange}
                handleSubmit={handleSubmit}
                imageUrl={imageUrl}
                error={error || saveError}
                loading={loading}
                route={route}
                saveTrip={handleSaveTrip}
                isSaving={isSaving}
              />
            </Paper>
          </Grid>

          {/* Map */}
          <Grid item xs={12} md={8}>
            <Paper ref={mapSectionRef} elevation={3} sx={{ height: '100%', minHeight: { xs: '350px', md: '600px' }, p: 0, overflow: 'hidden' }}>
              <TripMap
                route={route}
                pointsOfInterest={pois}
                tripType={formData.tripType}
                selectedPoiId={selectedPoiId}
                onSelectPoi={setSelectedPoiId}
              />
            </Paper>
          </Grid>
        </Grid>

        {/* Weather Forecast */}
        {weather && (
          <WeatherForecast
            weather={weather}
            numberOfDays={dailyDistancesForDisplay.length || formData.numberOfDays}
            tripType={formData.tripType}
            isMultiDay={adjustedFormData.isMultiDay}
          />
        )}

        {/* Cycling Plan */}
        <CyclingPlan
          route={route}
          numberOfDays={dailyDistancesForDisplay.length || adjustedFormData.numberOfDays}
          maxDistancePerDay={formData.maxDistancePerDay}
          tripType={formData.tripType}
          isMultiDay={adjustedFormData.isMultiDay}
          dailyDistances={dailyDistancesForDisplay}
          wasAdjusted={notification.open || notification.originalDays > 0}
          originalDays={notification.originalDays}
        />

        {/* Points of Interest */}
        {route.length > 0 && pois.length > 0 && (
          <PointsOfInterest
            pointsOfInterest={pois}
            categories={poiCategories}
            selectedPoiId={selectedPoiId}
            onShowOnMap={showPoiOnMap}
          />
        )}
        {route.length > 0 && pois.length === 0 && !loading && (
          <Paper elevation={3} sx={{ p: 3, mt: 4 }}>
            <Typography variant="h6" gutterBottom>
              Points of Interest
            </Typography>
            {poisLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={20} />
                <Typography variant="body2" color="text.secondary">
                  Loading points of interest...
                </Typography>
              </Box>
            ) : poisFailed ? (
              <Alert severity="info">
                Points of interest unavailable right now. Your route is ready; try planning again in a few minutes to see them.
              </Alert>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No points of interest found near this route.
              </Typography>
            )}
          </Paper>
        )}

        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {/* Notification for trip day-count adjustments */}
        <AdjustmentSnackbar
          notification={notification}
          onClose={dismissNotification}
          maxDistancePerDay={formData.maxDistancePerDay}
        />

        {/* Notification for points of interest that couldn't be loaded */}
        <Snackbar
          open={poiWarning}
          autoHideDuration={6000}
          onClose={dismissPoiWarning}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        >
          <Alert onClose={dismissPoiWarning} severity="warning" variant="filled">
            Couldn't load some points of interest
          </Alert>
        </Snackbar>

        {/* Notification for a failed (non-blocking) weather forecast fetch */}
        <Snackbar
          open={weatherWarning}
          autoHideDuration={6000}
          onClose={dismissWeatherWarning}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert onClose={dismissWeatherWarning} severity="info" variant="filled">
            Weather forecast unavailable
          </Alert>
        </Snackbar>
      </Box>
    </Container>
  );
};

export default TripPlanner;
