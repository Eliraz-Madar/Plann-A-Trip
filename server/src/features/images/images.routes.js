const express = require('express');
const { z } = require('zod');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const asyncHandler = require('../../utils/asyncHandler');
const imagesController = require('./images.controller');

const router = express.Router();

const searchTerm = z.string().trim().max(200).optional();
const searchQuery = z.object({ q: searchTerm, query: searchTerm });

router.get('/search', auth, validate({ query: searchQuery }), asyncHandler(imagesController.searchImage));

module.exports = router;
