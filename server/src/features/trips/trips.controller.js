const tripsService = require('./trips.service');

exports.getTrips = async (req, res) => {
  const trips = await tripsService.listForUser(req.user.id);
  res.json(trips);
};

exports.getTripById = async (req, res) => {
  res.json(req.trip);
};

exports.createTrip = async (req, res) => {
  const trip = await tripsService.create(req.user.id, req.body);
  res.status(201).json(trip);
};

exports.updateTrip = async (req, res) => {
  const updatedTrip = await tripsService.update(req.trip, req.body);
  res.json(updatedTrip);
};

exports.deleteTrip = async (req, res) => {
  await tripsService.remove(req.trip);
  res.json({ message: 'Trip deleted successfully' });
};
