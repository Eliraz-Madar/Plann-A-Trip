const Trip = require('../models/Trip');
const AppError = require('../utils/AppError');

const loadOwnedTrip = async (req, res, next) => {
  try {
    const trip = await Trip.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!trip) {
      return next(AppError.notFound('Trip not found'));
    }

    req.trip = trip;
    next();
  } catch (error) {
    // Malformed id should normally be caught upstream by the route's own
    // param('id').isMongoId() validation; this is a defensive fallback in
    // case that ever changes.
    next(AppError.validation('Invalid trip id'));
  }
};

module.exports = { loadOwnedTrip };
