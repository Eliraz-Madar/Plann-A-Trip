const express = require('express');
const auth = require('../../middleware/auth');
const validate = require('../../middleware/validate');
const asyncHandler = require('../../utils/asyncHandler');
const { createTripBody, updateTripBody, tripIdParams } = require('./trips.schemas');
const { loadOwnedTrip } = require('./trips.middleware');
const tripsController = require('./trips.controller');

const router = express.Router();

router.use(auth);

router.get('/', asyncHandler(tripsController.getTrips));
router.get('/:id', validate({ params: tripIdParams }), loadOwnedTrip, asyncHandler(tripsController.getTripById));
router.post('/', validate({ body: createTripBody }), asyncHandler(tripsController.createTrip));
router.put('/:id', validate({ params: tripIdParams, body: updateTripBody }), loadOwnedTrip, asyncHandler(tripsController.updateTrip));
router.delete('/:id', validate({ params: tripIdParams }), loadOwnedTrip, asyncHandler(tripsController.deleteTrip));

module.exports = router;
