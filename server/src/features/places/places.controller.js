const placesService = require('./places.service');

const send = (res, { pois, partial, cached }) => {
  res.set('X-Cache', cached ? 'HIT' : 'MISS');
  res.json({ pois, partial: Boolean(partial) });
};

exports.findAlongRoute = async (req, res) => {
  send(res, await placesService.findAlongRoute(req.body));
};

exports.findNearby = async (req, res) => {
  send(res, await placesService.findNearby(req.query));
};
