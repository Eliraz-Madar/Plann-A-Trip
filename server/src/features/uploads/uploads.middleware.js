const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { UPLOADS_DIR } = require('../../config/paths');
const AppError = require('../../utils/AppError');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif'];

const storage = multer.diskStorage({
  destination(req, file, cb) {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename(req, file, cb) {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter(req, file, cb) {
    // Check the declared content-type, not just the (spoofable) extension.
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new Error('Only image files (JPEG, PNG, GIF) are allowed!'), false);
    }
    cb(null, true);
  },
});

// Runs multer for a single `tripImage` file and maps its errors to 400s.
const uploadTripImage = (req, res, next) => {
  upload.single('tripImage')(req, res, (err) => {
    if (err) return next(AppError.validation(err.message));
    if (!req.file) return next(AppError.validation('No file uploaded'));
    next();
  });
};

module.exports = { uploadTripImage };
