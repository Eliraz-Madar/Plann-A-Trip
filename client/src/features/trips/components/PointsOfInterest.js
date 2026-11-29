import React from 'react';
import { Paper, Typography } from '@mui/material';
import POIList from './POIList';

const PointsOfInterest = ({ pointsOfInterest, categories, selectedPoiId, onShowOnMap }) => {
  if (!pointsOfInterest || pointsOfInterest.length === 0) {
    return null;
  }

  return (
    <Paper elevation={3} sx={{ p: { xs: 2, sm: 3 }, mt: 4 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Points of Interest
      </Typography>

      <POIList
        pointsOfInterest={pointsOfInterest}
        categories={categories}
        selectedPoiId={selectedPoiId}
        onShowOnMap={onShowOnMap}
      />
    </Paper>
  );
};

export default PointsOfInterest;
