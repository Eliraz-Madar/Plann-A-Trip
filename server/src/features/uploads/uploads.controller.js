exports.uploadTripImage = (req, res) => {
  res.status(200).json({
    message: 'File uploaded successfully',
    imageUrl: `/uploads/${req.file.filename}`,
  });
};
