import React, { useMemo } from 'react';
import { Paper, Typography, Grid, Box, Alert } from '@mui/material';
import { calculateTotalDistance, calculateMinimumDays } from '../../services/routeService';

const CyclingPlan = ({ route, numberOfDays, maxDistancePerDay, tripType, isMultiDay, dailyDistances = [], wasAdjusted = false, originalDays = 0 }) => {
  // Memoized on the route reference so a long route's Haversine distance
  // loop doesn't re-run on every parent re-render (e.g. every keystroke in
  // the trip form) -- only when a new route is actually planned.
  const totalDistanceKm = useMemo(
    () => (route && route.length > 0 ? calculateTotalDistance(route) : 0),
    [route]
  );

  const minDaysNeeded = useMemo(
    () => calculateMinimumDays(totalDistanceKm, tripType, maxDistancePerDay),
    [totalDistanceKm, tripType, maxDistancePerDay]
  );

  // Show cycling plan for ALL cycling trips, regardless of single/multi-day selection
  if (!route || route.length === 0 || tripType !== 'cycling-regular') {
    return null;
  }

  // Recompute the minimum days needed here too, so this component is correct
  // even if a caller ever passes a stale/unadjusted numberOfDays.
  const actualDays = Math.max(numberOfDays, minDaysNeeded);
  const needsAdjustment = wasAdjusted && originalDays > 0 && originalDays < actualDays;

  return (
    <Paper elevation={3} sx={{ p: 3, mt: 4 }}>
      <Typography variant="h6" gutterBottom>
        Daily Cycling Plan
      </Typography>

      <Box sx={{ mb: 2 }}>
        <Typography variant="body1">
          Your cycling trip is approximately {Math.round(totalDistanceKm)} km in total.
        </Typography>

        {needsAdjustment && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
              Trip Duration Adjusted for Safety
            </Typography>
            <Typography variant="body2">
              Your original plan was for {originalDays} day{originalDays > 1 ? 's' : ''}, but this {Math.round(totalDistanceKm)}km cycling trip
              requires at least {actualDays} days based on your maximum of {maxDistancePerDay}km per day.
            </Typography>
            <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
              We've automatically adjusted your trip to {actualDays} days for a safer cycling experience.
            </Typography>
          </Alert>
        )}

        <Typography variant="body2" color="text.secondary">
          We recommend cycling about {Math.round(totalDistanceKm / actualDays)} km per day.
        </Typography>

        <Grid container spacing={2} sx={{ mt: 1 }}>
          {dailyDistances.length > 0 ? (
            // Use provided daily distances
            dailyDistances.map((dayData) => (
              <Grid item xs={6} md={3} key={dayData.day}>
                <Paper elevation={1} sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="subtitle1">
                    Day {dayData.day}
                  </Typography>
                  <Typography variant="h6">
                    {dayData.distance} km
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {Math.round(dayData.distance / 15)} hours
                  </Typography>
                </Paper>
              </Grid>
            ))
          ) : (
            // Fallback to original calculation
            Array.from({ length: actualDays }, (_, i) => i + 1).map(day => (
              <Grid item xs={6} md={3} key={day}>
                <Paper elevation={1} sx={{ p: 2, textAlign: 'center' }}>
                  <Typography variant="subtitle1">
                    Day {day}
                  </Typography>
                  <Typography variant="h6">
                    {Math.round(totalDistanceKm / actualDays)} km
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {Math.round((totalDistanceKm / actualDays) / 15)} hours
                  </Typography>
                </Paper>
              </Grid>
            ))
          )}
        </Grid>
      </Box>
    </Paper>
  );
};

export default React.memo(CyclingPlan);
