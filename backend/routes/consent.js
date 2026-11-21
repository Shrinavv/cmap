const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.js');

const consentController = require('../controllers/consentController.js');

console.log('--- DEBUG IMPORT CHECK ---');
console.log('auth:', typeof auth);
console.log('recordConsent:', typeof consentController.recordConsent);
console.log('withdrawConsent:', typeof consentController.withdrawConsent);
console.log('fileGrievance:', typeof consentController.fileGrievance);
console.log('getConsents:', typeof consentController.getConsents);
console.log('getGrievances:', typeof consentController.getGrievances);
console.log('updateGrievanceStatus:', typeof consentController.updateGrievanceStatus);
console.log('getAllGrievances:', typeof consentController.getAllGrievances);
console.log('--------------------------');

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
router.get('/admin/grievances', auth, getAllGrievances);
router.put('/grievance/:id', auth, updateGrievanceStatus);

module.exports = router;
