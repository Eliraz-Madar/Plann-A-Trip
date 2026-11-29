const imagesService = require('./images.service');

exports.searchImage = async (req, res) => {
  const image = await imagesService.searchImage(req.query.q || req.query.query || 'travel');
  // 200 with nulls rather than 404: "no match" isn't an error, and a 404
  // looked like a broken route in the browser console.
  res.json(image || { imageUrl: null, photographer: null, description: null });
};
