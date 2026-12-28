const mongoose = require('mongoose');

// One row per person per website: "what I chose on this website's cookie banner, and when".
// The extension fills it when you click Accept / Reject (only if you turned that on, or pressed the button).
// OLD rows (before this version) have no `domain`; they are kept and still shown.
const consentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  // NEW
  domain: { type: String, lowercase: true, trim: true },                          // example.com
  action: { type: String, enum: ['accept', 'reject', 'withdrawn'] },              // what the person did
  source: { type: String, enum: ['extension', 'manual'], default: 'extension' },
  history: [{ _id: false, action: String, at: { type: Date, default: Date.now } }],   // last 20 changes

  // kept from the old version
  cookieId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cookie' },
  consentType: { type: String, enum: ['necessary', 'analytics', 'marketing', 'preferences'] },
  consentGiven: { type: Boolean, default: true },       // accept = true, reject / withdrawn = false
  withdrawnAt: Date,
  timestamp: { type: Date, default: Date.now }
});

// One row per user + website. Old rows without a domain are left out of this rule.
consentSchema.index(
  { userId: 1, domain: 1 },
  { unique: true, partialFilterExpression: { domain: { $type: 'string' } } }
);

module.exports = mongoose.model('Consent', consentSchema);
