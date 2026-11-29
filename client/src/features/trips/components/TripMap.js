import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { useMediaQuery, useTheme } from '@mui/material';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { tripTypeColors } from '../../../theme/tokens';

// Above this many points, the rendered Polyline is decimated (every Nth
// point kept) purely for display -- distance/day math elsewhere always uses
// the full, un-decimated route.
const DECIMATION_THRESHOLD = 2000;

const decimateForDisplay = (route) => {
  if (!route || route.length <= DECIMATION_THRESHOLD) return route;

  const step = Math.ceil(route.length / DECIMATION_THRESHOLD);
  const decimated = route.filter((_, i) => i % step === 0);

  // Always keep the exact last point so the line still reaches the end marker.
  const lastPoint = route[route.length - 1];
  if (decimated[decimated.length - 1] !== lastPoint) {
    decimated.push(lastPoint);
  }

  return decimated;
};

// Map controller component to handle view updates
const MapController = ({ route }) => {
  const map = useMap();

  useEffect(() => {
    if (route && route.length > 0) {
      // Create a bounds object from all route points
      const bounds = L.latLngBounds(route);

      // Fit the map to these bounds with some padding
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, route]);

  return null;
};

const TripMap = ({ route, pointsOfInterest, tripType }) => {
  const defaultCenter = [51.505, -0.09]; // Default center (London) if no route
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const minHeight = isMobile ? '350px' : '600px';

  const displayRoute = useMemo(() => decimateForDisplay(route), [route]);

  return (
    <MapContainer
      center={defaultCenter}
      zoom={13}
      style={{ height: '100%', width: '100%', minHeight }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />

      {route.length > 0 && (
        <>
          {/* Start marker */}
          <Marker position={route[0]}>
            <Popup>Start Location</Popup>
          </Marker>

          {/* End marker */}
          <Marker position={route[route.length - 1]}>
            <Popup>End Location</Popup>
          </Marker>

          {/* Route line (decimated for very long routes -- see decimateForDisplay) */}
          <Polyline positions={displayRoute} color={theme.palette.secondary.main} weight={4} opacity={0.85} />

          {/* POI Markers */}
          {pointsOfInterest.map(poi => (
            <Marker
              key={poi.id}
              position={poi.location}
              icon={L.divIcon({
                className: 'custom-poi-icon',
                html: `<div style="background-color: ${poi.isDestination
                  ? theme.palette.secondary.main
                  : tripTypeColors[tripType] || theme.palette.primary.main
                }; width: 10px; height: 10px; border-radius: 50%; border: 2px solid white;"></div>`,
                iconSize: [15, 15],
                iconAnchor: [7, 7]
              })}
            >
              <Popup>
                <strong>{poi.name}</strong><br />
                Type: {poi.type}<br />
                {poi.description && `${poi.description}<br />`}
                {poi.isDestination ? '(At Destination)' : '(Along Route)'}<br />
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(poi.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: theme.palette.primary.main, marginTop: '5px', display: 'inline-block', padding: '4px 0' }}
                >
                  Search on Google
                </a>
              </Popup>
            </Marker>
          ))}

          {/* Map controller to auto-adjust view */}
          <MapController route={route} />
        </>
      )}
    </MapContainer>
  );
};

export default TripMap;
