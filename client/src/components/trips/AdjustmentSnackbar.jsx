import React from 'react';
import { Snackbar, Alert, Typography } from '@mui/material';

// Notifies the user that their trip's day count was auto-adjusted to respect
// the cycling max-distance-per-day safety limit.
const AdjustmentSnackbar = ({ notification, onClose, maxDistancePerDay }) => (
  <Snackbar
    open={notification.open}
    autoHideDuration={8000}
    onClose={onClose}
    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
  >
    <Alert
      onClose={onClose}
      severity="warning"
      variant="filled"
      sx={{ minWidth: { xs: '90vw', sm: '400px' } }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 1 }}>
        🚴‍♂️ Trip Duration Automatically Adjusted
      </Typography>
      <Typography variant="body2">
        Your {notification.totalDistance}km cycling trip was planned for {notification.originalDays} day{notification.originalDays > 1 ? 's' : ''},
        but requires {notification.adjustedDays} days to stay within the {maxDistancePerDay}km/day safety limit.
      </Typography>
      {notification.originalWasSingleDay && (
        <Typography variant="body2" sx={{ mt: 0.5, fontStyle: 'italic' }}>
          Your trip has been changed from "Single day" to "Multi-day" for safety.
        </Typography>
      )}
    </Alert>
  </Snackbar>
);

export default AdjustmentSnackbar;
