const path = require('path');

// server/uploads -- kept outside src/ so uploaded files aren't mixed with code.
const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

module.exports = { UPLOADS_DIR };
