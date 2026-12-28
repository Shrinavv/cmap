const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.js');
const admin = require('../middleware/admin.js');   // NEW
const rateLimit = require('../middleware/rateLimit.js');

// REMOVED: the "--- DEBUG IMPORT CHECK ---" console.log block.
const {
  recordConsent,
  withdrawConsent,
  fileGrievance,
  getConsents,
  getGrievances,
  updateGrievanceStatus,
  getAllGrievances
} = require('../controllers/consentController.js');

// Consent routes
// NEW: at most 120 consent updates per user per hour (a person never clicks that many banners)
router.post('/record', auth, rateLimit({ windowMs: 60 * 60 * 1000, max: 120, message: 'Too many consent updates. Please try again later.' }), recordConsent);
router.post('/withdraw', auth, withdrawConsent);
router.get('/', auth, getConsents);

// Grievance routes
router.post('/grievance', auth, fileGrievance);
router.get('/grievances', auth, getGrievances);
router.get('/admin/grievances', auth, admin, getAllGrievances);
// CHANGED: admin-only. Before, any logged-in user could change any grievance.
router.put('/grievance/:id', auth, admin, updateGrievanceStatus);

module.exports = router;

