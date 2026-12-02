const mongoose = require('mongoose');

// One saved privacy report = what the extension observed on ONE website at ONE moment.
// Only summary data is stored: no cookie values, no page content, no full URL path.
const thirdPartySchema = new mongoose.Schema({
  host: String,
  company: String,
  purpose: String,
  requests: Number,
  consentExpected: Boolean,
  beforeConsent: Boolean
}, { _id: false });

const checkSchema = new mongoose.Schema({
  id: String,                 // notice, consent, choice, withdraw, grievance, rights, children, security, leak ...
  status: String,             // pass | warn | fail | info | na | unknown
  title: String,
  section: String             // e.g. "DPDP Act s.6 (consent)"
}, { _id: false });

const siteReportSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  domain: { type: String, required: true, index: true },
  url: String,                // origin only, e.g. https://www.example.com
  score: { type: Number, min: 0, max: 100 },
  grade: { type: String, enum: ['A', 'B', 'C', 'D', 'E'] },
  dataCategories: [String],
  thirdParties: [thirdPartySchema],
  checks: [checkSchema],
  cookieStats: { total: Number, tracking: Number, beforeConsent: Number },
  consentAction: { type: String, enum: ['', 'accept', 'reject'], default: '' },
  bannerSeen: Boolean,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('SiteReport', siteReportSchema);
