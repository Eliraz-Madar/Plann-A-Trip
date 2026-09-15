const Trip = require('../models/Trip');
const AppError = require('../utils/AppError');

const normalizePOIs = (pois) => {
  if (!Array.isArray(pois)) return pois;
  return pois.map((poi) => ({
    id: String(poi.id || `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name: String(poi.name || '').trim(),
    type: String(poi.type || '').trim(),
    location: Array.isArray(poi.location) ? poi.location.map(Number) : [0, 0],
    description: String(poi.description || ''),
    isDestination: !!poi.isDestination,
  }));
};

exports.getTrips = async (req, res, next) => {
  try {
    const trips = await Trip.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.json(trips);
  } catch (err) {
    next(err);
  }
};

exports.getTripById = async (req, res, next) => {
  try {
    const trip = req.trip || await Trip.findOne({ _id: req.params.id, user: req.user.id });

    if (!trip) {
      return next(AppError.notFound('Trip not found'));
    }

    return res.json(trip);
  } catch (err) {
    next(err);
  }
};

exports.createTrip = async (req, res, next) => {
  try {
    const tripData = {
      ...req.body,
      user: req.user.id,
    };

    if (tripData.pointsOfInterest) {
      tripData.pointsOfInterest = normalizePOIs(tripData.pointsOfInterest);
    }

    const trip = new Trip(tripData);
    await trip.save();
    return res.status(201).json(trip);
  } catch (err) {
    next(err);
  }
};

exports.updateTrip = async (req, res, next) => {
  try {
    const existingTrip = req.trip || await Trip.findOne({ _id: req.params.id, user: req.user.id });

    if (!existingTrip) {
      return next(AppError.notFound('Trip not found'));
    }

    delete req.body.user;

    if (req.body.pointsOfInterest) {
      req.body.pointsOfInterest = normalizePOIs(req.body.pointsOfInterest);
    }

    const updatedTrip = await Trip.findByIdAndUpdate(
      existingTrip._id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    return res.json(updatedTrip);
  } catch (err) {
    next(err);
  }
};

exports.deleteTrip = async (req, res, next) => {
  try {
    const trip = req.trip || await Trip.findOne({ _id: req.params.id, user: req.user.id });

    if (!trip) {
      return next(AppError.notFound('Trip not found'));
    }

    await Trip.findByIdAndDelete(trip._id);
    return res.json({ message: 'Trip deleted successfully' });
  } catch (err) {
    next(err);
  }
};
