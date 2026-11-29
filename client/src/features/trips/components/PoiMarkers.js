import React, { useEffect, useRef } from 'react';
import { Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useTheme } from '@mui/material';
import { tripTypeColors } from '../../../theme/tokens';
import { googleMapsUrl, safeWebsiteUrl, wikipediaUrl } from '../../places';

const SELECTED_ZOOM = 16;

const prefersReducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const markerIcon = (color, selected) => {
  const size = selected ? 18 : 10;
  const ring = selected ? `box-shadow: 0 0 0 4px ${color}55;` : '';
  return L.divIcon({
    className: 'custom-poi-icon',
    html: `<div style="background-color: ${color}; width: ${size}px; height: ${size}px; border-radius: 50%; border: 2px solid white; ${ring}"></div>`,
    iconSize: [size + 5, size + 5],
    iconAnchor: [(size + 5) / 2, (size + 5) / 2],
  });
};

const linkStyle = { display: 'inline-block', marginRight: 10, marginTop: 4 };

const PoiPopup = ({ poi, linkColor }) => {
  const [lat, lng] = poi.location;
  const website = safeWebsiteUrl(poi.website);
  const wiki = wikipediaUrl(poi.wikipedia);
  const external = { target: '_blank', rel: 'noopener noreferrer', style: { ...linkStyle, color: linkColor } };

  return (
    <div>
      <strong>{poi.name}</strong>
      <br />
      {poi.type}
      {poi.address && (<><br />{poi.address}</>)}
      {poi.openingHours && (<><br />{poi.openingHours}</>)}
      <br />
      <a href={googleMapsUrl(lat, lng)} {...external}>Google Maps</a>
      {website && <a href={website} {...external}>Website</a>}
      {wiki && <a href={wiki} {...external}>Wikipedia</a>}
    </div>
  );
};

// POI markers for a trip map. When `selectedPoiId` changes, the map flies
// to that marker, opens its popup, and draws it larger with a halo.
// Must be rendered inside a react-leaflet <MapContainer>.
const PoiMarkers = ({ pois, tripType, selectedPoiId, onSelect }) => {
  const map = useMap();
  const theme = useTheme();
  const markerRefs = useRef({});

  useEffect(() => {
    if (!selectedPoiId) return;
    const poi = pois.find((p) => p.id === selectedPoiId);
    const marker = markerRefs.current[selectedPoiId];
    if (!poi || !marker) return;

    const zoom = Math.max(map.getZoom(), SELECTED_ZOOM);
    if (prefersReducedMotion()) map.setView(poi.location, zoom);
    else map.flyTo(poi.location, zoom, { duration: 0.8 });
    marker.openPopup();
  }, [selectedPoiId, pois, map]);

  return pois
    .filter((poi) => Array.isArray(poi.location) && poi.location.length === 2)
    .map((poi) => {
      const color = poi.isDestination
        ? theme.palette.secondary.main
        : tripTypeColors[tripType] || theme.palette.primary.main;
      const selected = poi.id === selectedPoiId;

      return (
        <Marker
          key={poi.id}
          position={poi.location}
          icon={markerIcon(color, selected)}
          zIndexOffset={selected ? 1000 : 0}
          ref={(marker) => {
            if (marker) markerRefs.current[poi.id] = marker;
            else delete markerRefs.current[poi.id];
          }}
          eventHandlers={onSelect ? { click: () => onSelect(poi.id) } : undefined}
        >
          <Popup>
            <PoiPopup poi={poi} linkColor={theme.palette.primary.main} />
          </Popup>
        </Marker>
      );
    });
};

export default PoiMarkers;
