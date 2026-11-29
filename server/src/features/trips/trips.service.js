const Trip = require('./trip.model');
const AppError = require('../../utils/AppError');

const normalizePOIs = (pois) => pois.map((poi) => ({
  id: poi.id,
  name: poi.name,
  type: poi.type,
  location: poi.location,
  description: poi.description || '',
  isDestination: !!poi.isDestination,
}));

const listForUser = (userId) => Trip.find({ user: userId }).sort({ createdAt: -1 });

const findOwned = (tripId, userId) => Trip.findOne({ _id: String(tripId), user: userId });

const getOwnedOrThrow = async (tripId, userId) => {
  const trip = await findOwned(tripId, userId);
  if (!trip) throw AppError.notFound('Trip not found');
  return trip;
};

// `data` is the zod-parsed body (unknown fields already stripped).
const create = async (userId, data) => {
  const tripData = { ...data, user: userId };
  if (tripData.pointsOfInterest) {
    tripData.pointsOfInterest = normalizePOIs(tripData.pointsOfInterest);
  }

  const trip = new Trip(tripData);
  await trip.save();
  return trip;
};

const update = async (trip, data) => {
  const changes = { ...data };
  if (changes.pointsOfInterest) {
    changes.pointsOfInterest = normalizePOIs(changes.pointsOfInterest);
  }

  return Trip.findByIdAndUpdate(trip._id, { $set: changes }, { new: true, runValidators: true });
};

const remove = (trip) => Trip.findByIdAndDelete(trip._id);

module.exports = { listForUser, findOwned, getOwnedOrThrow, create, update, remove };
