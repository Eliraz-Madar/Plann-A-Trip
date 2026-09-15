const express = require('express');
const router = express.Router();
const { body, param, validationResult } = require('express-validator');
const auth = require('../middleware/auth');
const { loadOwnedTrip } = require('../middleware/ownership');
const tripController = require('../controllers/tripController');
const AppError = require('../utils/AppError');

const ALLOWED_TRIP_TYPES = ['hiking', 'bicycling', 'driving', 'foot-hiking', 'cycling-regular', 'driving-car'];
const MAX_POIS = 100;

const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => ({ field: e.path || e.param, message: e.msg }));
    return next(AppError.validation('Validation failed', details));
  }
  next();
};

const idParamValidation = [
  param('id').isMongoId().withMessage('Invalid trip id'),
];

const tripBodyValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('type').isIn(ALLOWED_TRIP_TYPES).withMessage(`Type must be one of: ${ALLOWED_TRIP_TYPES.join(', ')}`),
  body('totalDistance').isFloat({ min: 0 }).withMessage('Total distance must be a non-negative number'),
  body('startDate').isISO8601().withMessage('Start date must be a valid date'),
  body('endDate').isISO8601().withMessage('End date must be a valid date'),

  body('startLocation.coordinates').isArray({ min: 2, max: 2 }).withMessage('Start location coordinates must be [longitude, latitude]'),
  body('startLocation.coordinates.*').isFloat().withMessage('Start location coordinates must be numeric'),
  body('startLocation.coordinates.0').isFloat({ min: -180, max: 180 }).withMessage('Start longitude must be between -180 and 180'),
  body('startLocation.coordinates.1').isFloat({ min: -90, max: 90 }).withMessage('Start latitude must be between -90 and 90'),
  body('startLocation.city').trim().notEmpty().withMessage('Start location city is required'),
  body('startLocation.country').trim().notEmpty().withMessage('Start location country is required'),

  body('endLocation.coordinates').isArray({ min: 2, max: 2 }).withMessage('End location coordinates must be [longitude, latitude]'),
  body('endLocation.coordinates.*').isFloat().withMessage('End location coordinates must be numeric'),
  body('endLocation.coordinates.0').isFloat({ min: -180, max: 180 }).withMessage('End longitude must be between -180 and 180'),
  body('endLocation.coordinates.1').isFloat({ min: -90, max: 90 }).withMessage('End latitude must be between -90 and 90'),
  body('endLocation.city').trim().notEmpty().withMessage('End location city is required'),
  body('endLocation.country').trim().notEmpty().withMessage('End location country is required'),

  body('route.coordinates').isArray({ min: 2 }).withMessage('Route must have at least 2 coordinates'),

  body('pointsOfInterest').optional().isArray({ max: MAX_POIS }).withMessage(`pointsOfInterest cannot have more than ${MAX_POIS} entries`),
];

// PUT allows partial updates, so body fields are only checked when present.
const tripUpdateValidation = tripBodyValidation.map((chain) => chain.optional());

router.get('/', auth, tripController.getTrips);
router.get('/:id', auth, idParamValidation, handleValidation, loadOwnedTrip, tripController.getTripById);
router.post('/', auth, tripBodyValidation, handleValidation, tripController.createTrip);
router.put('/:id', auth, idParamValidation, tripUpdateValidation, handleValidation, loadOwnedTrip, tripController.updateTrip);
router.delete('/:id', auth, idParamValidation, handleValidation, loadOwnedTrip, tripController.deleteTrip);

module.exports = router;
