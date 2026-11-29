import React from 'react';
import { Typography, Grid, Box } from '@mui/material';

const groupPOIsByType = (pois) => pois.reduce((categories, poi) => {
  const category = poi.type.charAt(0).toUpperCase() + poi.type.slice(1).replace(/_/g, ' ');
  if (!categories[category]) {
    categories[category] = [];
  }
  categories[category].push(poi);
  return categories;
}, {});

const POIColumn = ({ title, pois, endLocation }) => {
  if (pois.length === 0) return null;

  return (
    <Grid item xs={12} md={6}>
      <Typography variant="subtitle1" gutterBottom sx={{ mb: 2, borderBottom: 1, borderColor: 'divider', pb: 1 }}>
        {title}
      </Typography>

      {Object.entries(groupPOIsByType(pois)).map(([category, categoryPois]) => (
        <Box key={category} sx={{ mb: 3 }}>
          <Typography variant="h6" sx={{ fontSize: '1rem', color: 'primary.main' }}>
            {category}
          </Typography>
          <Box component="ul" sx={{ pl: 2, mt: 0.5 }}>
            {categoryPois.map(poi => (
              <Box component="li" key={poi.id}>
                <Typography variant="body2">
                  <Box
                    component="a"
                    href={`https://www.google.com/search?q=${encodeURIComponent(endLocation ? `${poi.name} ${endLocation}` : poi.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      color: 'primary.main',
                      textDecoration: 'none',
                      display: 'inline-block',
                      py: 0.5,
                      '&:hover': {
                        textDecoration: 'underline',
                        fontWeight: 'medium'
                      }
                    }}
                  >
                    {poi.name}
                  </Box>
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Grid>
  );
};

// Shared points-of-interest list, grouped by category into "Along Your
// Route" / "At Your Destination" columns, each linking out to a Google
// search. Used by both the live trip-planning view (PointsOfInterest.js)
// and the saved-trip detail view (MyTrips.js) so the two don't diverge in
// styling or behavior.
const POIList = ({ pointsOfInterest, endLocation }) => {
  if (!pointsOfInterest || pointsOfInterest.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No points of interest saved for this trip.
      </Typography>
    );
  }

  // Older saved trips may have POIs stored as plain ID strings, or objects
  // missing a location -- handle those gracefully instead of crashing.
  const firstPoi = pointsOfInterest[0];
  const arePoiStrings = typeof firstPoi === 'string';
  const arePoiObjects = typeof firstPoi === 'object' && firstPoi !== null;

  if (arePoiStrings) {
    return (
      <Typography variant="body2">
        This trip has {pointsOfInterest.length} points of interest saved.
        View them on the interactive map by planning this trip again.
      </Typography>
    );
  }

  if (!arePoiObjects || !firstPoi.location) {
    return (
      <Typography variant="body2" color="text.secondary">
        Points of interest data is incomplete. Try planning this trip again.
      </Typography>
    );
  }

  const routePOIs = pointsOfInterest.filter(poi => !poi.isDestination);
  const destinationPOIs = pointsOfInterest.filter(poi => poi.isDestination);

  return (
    <Grid container spacing={3}>
      <POIColumn title="Along Your Route:" pois={routePOIs} endLocation={endLocation} />
      <POIColumn title="At Your Destination:" pois={destinationPOIs} endLocation={endLocation} />
    </Grid>
  );
};

export default POIList;
