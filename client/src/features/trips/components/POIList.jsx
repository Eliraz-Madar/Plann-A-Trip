import React from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import MapIcon from '@mui/icons-material/Map';
import NearMeIcon from '@mui/icons-material/NearMe';
import LanguageIcon from '@mui/icons-material/Language';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import {
  formatDistance, formatKm, getCategoryMeta, googleMapsUrl, safeWebsiteUrl, wikipediaUrl,
} from '../../places';

const external = { target: '_blank', rel: 'noopener noreferrer' };

const distanceText = (poi) => {
  if (typeof poi.distanceMeters !== 'number') return null;
  if (poi.isDestination) return `${formatDistance(poi.distanceMeters)} from destination`;
  const off = typeof poi.offRouteMeters === 'number' ? ` · ${formatDistance(poi.offRouteMeters)} off route` : '';
  return `${formatKm(poi.distanceMeters)} km into the route${off}`;
};

export const POIItem = ({ poi, selected, onShowOnMap }) => {
  const { Icon, label } = getCategoryMeta(poi.category, poi.type);
  const [lat, lng] = poi.location;
  const website = safeWebsiteUrl(poi.website);
  const wiki = wikipediaUrl(poi.wikipedia);
  const mapsUrl = googleMapsUrl(lat, lng);
  const distance = distanceText(poi);

  return (
    <Paper
      variant="outlined"
      component="li"
      aria-current={selected ? 'true' : undefined}
      sx={{
        listStyle: 'none',
        p: 1.5,
        display: 'flex',
        gap: 1.5,
        borderRadius: 3,
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected ? 'action.selected' : 'background.paper',
        transition: 'border-color 150ms ease, background-color 150ms ease',
      }}
    >
      <Avatar sx={{ bgcolor: 'primary.light', color: 'primary.contrastText', width: 36, height: 36 }} aria-hidden>
        <Icon fontSize="small" />
      </Avatar>

      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          variant="subtitle2"
          component="h4"
          sx={{ fontStyle: poi.unnamed ? 'italic' : 'normal', overflowWrap: 'anywhere' }}
        >
          {poi.name}
        </Typography>
        <Typography variant="caption" color="text.secondary" component="div">
          {[poi.type !== label ? poi.type : null, distance].filter(Boolean).join(' · ')}
        </Typography>
        {poi.address && (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{poi.address}</Typography>
        )}
        {poi.openingHours && (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            Hours: {poi.openingHours}
          </Typography>
        )}

        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5} sx={{ mt: 0.75 }}>
          {onShowOnMap && (
            <Button size="small" variant={selected ? 'contained' : 'text'} startIcon={<NearMeIcon />} onClick={() => onShowOnMap(poi.id)} sx={{ py: 0.25, px: 1 }}>
              Show on map
            </Button>
          )}
          {mapsUrl && (
            <Button size="small" href={mapsUrl} {...external} startIcon={<MapIcon />} sx={{ py: 0.25, px: 1 }}>
              Google Maps
            </Button>
          )}
          {website && (
            <Button size="small" href={website} {...external} startIcon={<LanguageIcon />} sx={{ py: 0.25, px: 1 }}>
              Website
            </Button>
          )}
          {wiki && (
            <Button size="small" href={wiki} {...external} startIcon={<MenuBookIcon />} sx={{ py: 0.25, px: 1 }}>
              Wikipedia
            </Button>
          )}
        </Stack>
      </Box>
    </Paper>
  );
};

const groupKey = (poi) => poi.category || `type:${poi.type || 'Place'}`;

// One section ("Along your route" / "At your destination"), grouped by
// category. `expectedCategories` adds an empty state for categories that
// were searched but returned nothing.
const POISection = ({ title, pois, expectedCategories = [], selectedPoiId, onShowOnMap }) => {
  const groups = new Map(expectedCategories.map((category) => [category, []]));
  pois.forEach((poi) => {
    const key = groupKey(poi);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(poi);
  });

  if (groups.size === 0) return null;

  return (
    <Grid item xs={12} md={6}>
      <Typography variant="subtitle1" component="h3" sx={{ mb: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider', fontWeight: 600 }}>
        {title}
      </Typography>

      <Stack spacing={2}>
        {[...groups.entries()].map(([key, groupPois]) => {
          const sample = groupPois[0];
          const { Icon, label } = getCategoryMeta(sample ? sample.category : key, sample?.type);
          return (
            <Box key={key}>
              <Chip
                icon={<Icon fontSize="small" />}
                label={groupPois.length ? `${label} · ${groupPois.length}` : label}
                color={groupPois.length ? 'primary' : 'default'}
                variant={groupPois.length ? 'filled' : 'outlined'}
                size="small"
                sx={{ mb: 1 }}
              />
              {groupPois.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ pl: 0.5 }}>
                  None found nearby.
                </Typography>
              ) : (
                <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
                  {groupPois.map((poi) => (
                    <POIItem key={poi.id} poi={poi} selected={poi.id === selectedPoiId} onShowOnMap={onShowOnMap} />
                  ))}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
    </Grid>
  );
};

// Shared points-of-interest list for the planner and the saved-trip view.
// `categories` ({ route, destination }) enables per-category empty states;
// `onShowOnMap(poiId)` enables the "Show on map" action.
const POIList = ({ pointsOfInterest, categories, selectedPoiId, onShowOnMap }) => {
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
  if (typeof firstPoi === 'string') {
    return (
      <Typography variant="body2">
        This trip has {pointsOfInterest.length} points of interest saved.
        View them on the interactive map by planning this trip again.
      </Typography>
    );
  }
  if (typeof firstPoi !== 'object' || firstPoi === null || !Array.isArray(firstPoi.location)) {
    return (
      <Typography variant="body2" color="text.secondary">
        Points of interest data is incomplete. Try planning this trip again.
      </Typography>
    );
  }

  const shared = { selectedPoiId, onShowOnMap };
  return (
    <Grid container spacing={3}>
      <POISection
        title="Along your route"
        pois={pointsOfInterest.filter((poi) => !poi.isDestination)}
        expectedCategories={categories?.route}
        {...shared}
      />
      <POISection
        title="At your destination"
        pois={pointsOfInterest.filter((poi) => poi.isDestination)}
        expectedCategories={categories?.destination}
        {...shared}
      />
    </Grid>
  );
};

export default POIList;
