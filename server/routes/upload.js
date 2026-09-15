const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const AppError = require('../utils/AppError');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif'];

// Configure multer for file storage
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function(req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function(req, file, cb) {
    // Check the actual declared content-type, not just the filename
    // extension, which can be trivially spoofed by renaming a file.
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only image files (JPEG, PNG, GIF) are allowed!'), false);
    }
    cb(null, true);
  }
});

// Route to handle image uploads
router.post('/', auth, (req, res, next) => {
  upload.single('tripImage')(req, res, (err) => {
    if (err) {
      return next(AppError.validation(err.message));
    }

    if (!req.file) {
      return next(AppError.validation('No file uploaded'));
    }

    // Create URL path for the uploaded file
    const imageUrl = `/uploads/${req.file.filename}`;

    res.status(200).json({
      message: 'File uploaded successfully',
      imageUrl
    });
  });
});

module.exports = router;
