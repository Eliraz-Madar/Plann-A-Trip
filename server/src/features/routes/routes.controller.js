const routesService = require('./routes.service');

exports.getDirections = async (req, res) => {
  const result = await routesService.getDirections({
    profile: req.params.profile,
    ...req.body,
  });
  res.json(result);
};
