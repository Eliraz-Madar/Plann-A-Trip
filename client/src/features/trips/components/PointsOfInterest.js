import React from 'react';
import { Paper, Typography } from '@mui/material';
import POIList from './POIList';

const PointsOfInterest = ({ pointsOfInterest, endLocation }) => {
  if (!pointsOfInterest || pointsOfInterest.length === 0) {
    return null;
  }

  return (
    <Paper elevation={3} sx={{ p: 3, mt: 4 }}>
      <Typography variant="h6" gutterBottom>
        Points of Interest
      </Typography>

      <POIList pointsOfInterest={pointsOfInterest} endLocation={endLocation} />
    </Paper>
  );
};

export default PointsOfInterest;
