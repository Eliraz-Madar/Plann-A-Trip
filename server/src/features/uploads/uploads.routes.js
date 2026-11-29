const express = require('express');
const auth = require('../../middleware/auth');
const { uploadTripImage } = require('./uploads.middleware');
const uploadsController = require('./uploads.controller');

const router = express.Router();

router.post('/', auth, uploadTripImage, uploadsController.uploadTripImage);

module.exports = router;
