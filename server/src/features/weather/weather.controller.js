const weatherService = require('./weather.service');

exports.getForecast = async (req, res) => {
  const forecast = await weatherService.getForecast(req.query);
  res.json(forecast);
};
