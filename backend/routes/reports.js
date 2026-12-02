const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth.js');
const { saveReport, getMyReports, getDomainSummary, getContacts } = require('../controllers/reportController.js');

router.post('/', auth, saveReport);
router.get('/', auth, getMyReports);
router.get('/contact/:domain', auth, getContacts);
router.get('/domain/:domain', auth, getDomainSummary);

module.exports = router;
