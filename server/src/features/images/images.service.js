const axios = require('axios');
const { getEnv } = require('../../config/env');
const AppError = require('../../utils/AppError');

const UNSPLASH_TIMEOUT_MS = 10000;

const fetchFromUnsplash = async (queryTerm) => {
  const apiKey = getEnv().UNSPLASH_API_KEY;
  if (!apiKey) {
    throw new Error('Unsplash API key is not configured');
  }

  const response = await axios.get('https://api.unsplash.com/search/photos', {
    params: {
      query: queryTerm,
      per_page: 5,
      orientation: 'landscape',
      content_filter: 'high',
      order_by: 'relevant',
    },
    headers: {
      Authorization: `Client-ID ${apiKey}`,
    },
    timeout: UNSPLASH_TIMEOUT_MS,
  });

  return response.data?.results || [];
};

// Returns one of the top results at random, or throws 404 / 502 AppErrors.
const searchImage = async (queryTerm) => {
  let results;
  try {
    results = await fetchFromUnsplash(queryTerm);
  } catch (error) {
    console.error('Error fetching image from Unsplash:', error.message);
    throw AppError.badGateway('Unable to load image from Unsplash');
  }

  if (!results.length) {
    throw AppError.notFound('No Unsplash image found for this query');
  }

  const image = results[Math.floor(Math.random() * Math.min(5, results.length))];
  return {
    imageUrl: image.urls?.regular || image.urls?.small,
    photographer: image.user?.name || 'Unknown',
    description: image.description || image.alt_description || `Image of ${queryTerm}`,
  };
};

module.exports = { searchImage };
