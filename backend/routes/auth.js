const express = require('express');
const router = express.Router();
const { register, login, deleteAccount } = require('../controllers/authController.js');
const protect = require('../middleware/auth.js');
const rateLimit = require('../middleware/rateLimit.js');

// NEW: limits. 10 login tries and 5 sign-ups per 15 minutes / hour for each IP address.
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many login attempts. Please wait 15 minutes and try again.' });
const registerLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: 'Too many sign-ups from this network. Please try again in an hour.' });
const deleteLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many attempts. Please wait 15 minutes and try again.' });

router.post('/register', registerLimit, register);
router.post('/login', loginLimit, login);
router.post('/delete-account', protect, deleteLimit, deleteAccount);   // NEW

module.exports = router;
