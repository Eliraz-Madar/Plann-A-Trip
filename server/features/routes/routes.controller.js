const routesService = require('./routes.service');

exports.getDirections = async (req, res, next) => {
  try {
    const result = await routesService.getDirections({
      profile: req.params.profile,
      ...req.body,
    });
    return res.json(result);
  } catch (err) {
    next(err);
  }
};
