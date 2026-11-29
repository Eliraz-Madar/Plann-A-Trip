const mongoose = require('mongoose');

const CACHE_TTL_SECONDS = 24 * 60 * 60;

// Cached POI search results. `key` is a hash of the provider-agnostic
// request (coordinates rounded to 3 decimals, buffer, categories, limit);
// MongoDB's TTL monitor deletes entries ~24h after createdAt.
const poiCacheSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  createdAt: { type: Date, default: Date.now, expires: CACHE_TTL_SECONDS },
});

const PoiCache = mongoose.model('PoiCache', poiCacheSchema);

module.exports = { PoiCache, CACHE_TTL_SECONDS };
