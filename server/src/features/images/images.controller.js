const imagesService = require('./images.service');

exports.searchImage = async (req, res) => {
  const image = await imagesService.searchImage(req.query.q || req.query.query || 'travel');
  res.json(image);
};
