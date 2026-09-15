const express = require('express');
const axios = require('axios');
const { query, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const AppError = require('../utils/AppError');

const router = express.Router();

const getUnsplashImage = async (queryTerm) => {
  const apiKey = process.env.UNSPLASH_API_KEY;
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
    timeout: 10000,
  });

  const results = response.data?.results || [];
  if (!results.length) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * Math.min(5, results.length));
  const image = results[randomIndex];

  return {
    imageUrl: image.urls?.regular || image.urls?.small,
    photographer: image.user?.name || 'Unknown',
    description: image.description || image.alt_description || `Image of ${queryTerm}`,
  };
};

router.get('/search', auth, [
  query('q').optional({ nullable: true, checkFalsy: true }).isString().trim().isLength({ min: 1, max: 200 }),
  query('query').optional({ nullable: true, checkFalsy: true }).isString().trim().isLength({ min: 1, max: 200 }),
], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => ({ field: e.path || e.param, message: e.msg }));
    return next(AppError.validation('Validation failed', details));
  }

  const queryTerm = req.query.q || req.query.query || 'travel';

  try {
    const image = await getUnsplashImage(queryTerm);
    if (!image) {
      return next(AppError.notFound('No Unsplash image found for this query'));
    }

    return res.json(image);
  } catch (error) {
    console.error('Error fetching image from Unsplash:', error);
    return next(AppError.badGateway('Unable to load image from Unsplash'));
  }
});

module.exports = router;
