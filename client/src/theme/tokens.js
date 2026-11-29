// Design tokens shared by the theme and by components that need raw values
// (e.g. Leaflet path/marker colors, which can't read the MUI theme via sx).

export const palette = {
  forest: { main: '#2F5D50', light: '#4F7F70', dark: '#1E3F36' },
  sunset: { main: '#E07A3F', light: '#F09A66', dark: '#B85A24' },
  sand: '#F7F3EC',
  paper: '#FFFDF9',
  ink: '#1F2A26',
  inkMuted: '#5B6762',
};

// Marker colors for points of interest along a route, per trip type
// (legacy type names included for trips saved before the ORS profiles).
// Raw values because Leaflet divIcons can't read the MUI theme.
export const tripTypeColors = {
  'foot-hiking': '#8B4513',
  hiking: '#8B4513',
  'cycling-regular': '#3D7A9E',
  bicycling: '#3D7A9E',
  'driving-car': palette.forest.main,
  driving: palette.forest.main,
};

export const fonts = {
  heading: '"Fraunces Variable", Georgia, serif',
  body: '"Inter Variable", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};

export const radii = {
  base: 14,
  card: 18,
  field: 12,
  pill: 999,
};

export const shadows = {
  soft: '0 2px 8px rgba(31, 42, 38, 0.06), 0 8px 24px rgba(31, 42, 38, 0.06)',
  raised: '0 4px 12px rgba(31, 42, 38, 0.08), 0 16px 40px rgba(31, 42, 38, 0.10)',
};

export const gradients = {
  heroOverlay: 'linear-gradient(180deg, rgba(30,63,54,0.15) 0%, rgba(30,63,54,0.65) 100%)',
};

export const spacing = {
  sectionY: { xs: 6, md: 10 },
  pageGutter: { xs: 2, sm: 3 },
};

export const transitions = {
  hover: '200ms ease',
};
