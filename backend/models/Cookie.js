const mongoose = require('mongoose');

// CHANGED: the `value` field is gone. Cookie values can be session tokens, so they are never stored.
// ADDED: `purpose` and `company` (classified by the extension).
const cookieSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  domain: String,
  name: String,
  purpose: String,
  company: String,
  expirationDate: String,
  secure: Boolean,
  httpOnly: Boolean,
  sameSite: String,
  syncedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Cookie', cookieSchema);
