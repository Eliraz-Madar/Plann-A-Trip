import { useState } from 'react';
import { getUnsplashImage } from '../services/unsplashService';
import { getDefaultImageByTripType } from '../utils/tripImages';

const getActivityTerm = (type) =>
  type === 'foot-hiking' ? 'hiking' :
  type === 'cycling-regular' ? 'cycling' : 'road trip';

const buildSearchQueries = (location, type) => {
  const cleanLocation = String(location || '').replace(/\d+/g, '').trim();
  const locationParts = cleanLocation.split(',').map(part => part.trim());
  const city = locationParts[0];
  const country = locationParts.length > 1 ? locationParts[locationParts.length - 1] : '';
  const activityTerm = getActivityTerm(type);
  const queries = [
    `${cleanLocation} ${activityTerm}`,
    city ? `${city} ${activityTerm}` : null,
    country ? `${country} ${activityTerm}` : null,
    cleanLocation,
    city,
    country,
    `${activityTerm} scenic`,
    activityTerm,
  ].filter(Boolean);

  return [...new Set(queries)];
};

// Fetches a trip image from the backend proxy so the real Unsplash key stays server-side.
export default function useTripImage() {
  const [imageUrl, setImageUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  const applyImage = (url) => setImageUrl(url);

  const applyDefaultImage = (type, logMsg) => {
    if (logMsg) console.warn(logMsg);
    const url = getDefaultImageByTripType(type);
    applyImage(url);
    return url;
  };

  const fetchTripImage = async (location, type) => {
    try {
      setLoading(true);

      const searchQueries = buildSearchQueries(location, type);

      for (const query of searchQueries) {
        try {
          const result = await getUnsplashImage(query);
          if (result.success) {
            console.log(`Found image using query: "${query}" by ${result.photographer}`);
            applyImage(result.imageUrl);
            return;
          }
        } catch (queryError) {
          console.warn(`Image query failed: "${query}"`, queryError);
        }
      }

      applyDefaultImage(type, 'No images found via backend proxy. Using default image.');
    } catch (err) {
      console.error('Error fetching trip image:', err);
      applyDefaultImage(type, `Using fallback image due to API error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const resetImage = () => setImageUrl(null);

  return { imageUrl, fetchTripImage, resetImage, loading };
}
