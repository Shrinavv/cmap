const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.js');
const admin = require('../middleware/admin.js');   // NEW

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
router.post('/record', auth, recordConsent);
router.post('/withdraw', auth, withdrawConsent);
router.get('/', auth, getConsents);

// Grievance routes
router.post('/grievance', auth, fileGrievance);
router.get('/grievances', auth, getGrievances);
router.get('/admin/grievances', auth, admin, getAllGrievances);
// CHANGED: admin-only. Before, any logged-in user could change any grievance.
router.put('/grievance/:id', auth, admin, updateGrievanceStatus);

module.exports = router;
