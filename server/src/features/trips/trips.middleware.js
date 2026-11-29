const tripsService = require('./trips.service');

// Loads the trip from :id, scoped to the logged-in user, onto req.trip.
// Runs after validate({ params: tripIdParams }), so the id is well-formed.
const loadOwnedTrip = async (req, res, next) => {
  try {
    req.trip = await tripsService.getOwnedOrThrow(req.params.id, req.user.id);
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { loadOwnedTrip };
