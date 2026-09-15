// Helper functions to extract city/country from a free-text "City, Country" location string.
export const extractCity = (locationString) => {
  if (!locationString) return 'Unknown';

  const parts = locationString.split(',');
  return parts[0].trim();
};

export const extractCountry = (locationString) => {
  if (!locationString) return 'Unknown';

  const parts = locationString.split(',');
  return parts.length > 1 ? parts[parts.length - 1].trim() : 'Unknown';
};
