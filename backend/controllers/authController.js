const User = require('../models/User.js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Cookie = require('../models/Cookie.js');
const SiteReport = require('../models/SiteReport.js');
const Consent = require('../models/Consent.js');
const Grievance = require('../models/Grievance.js');

const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, role: user.role });

const register = async (req, res) => {
  try {
    const { name } = req.body;
    const email = String(req.body.email || '').trim().toLowerCase();   // CHANGED: emails are case-insensitive
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email and password required' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });  // NEW

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);

    // REMOVED: "admin@cmp.com is automatically admin". Anyone could register that address.
    // Make an admin on purpose with:  node scripts/makeAdmin.js you@example.com
    const user = await User.create({ name, email, password: hashedPassword, role: 'user' });

    res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid credentials' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    res.json({ success: true, token: signToken(user), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// NEW: "Delete my account". The person must type their password again, then we remove the
// account and everything linked to it (cookie list, saved reports, consents, grievances).
// Note: a grievance email that was already sent to a website cannot be taken back.
const deleteAccount = async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (!password) return res.status(400).json({ message: 'Please type your password to confirm.' });

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'Account not found.' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: 'That password is not correct.' });

    const filter = { userId: user._id };
    const [cookies, reports, consents, grievances] = await Promise.all([
      Cookie.deleteMany(filter),
      SiteReport.deleteMany(filter),
      Consent.deleteMany(filter),
      Grievance.deleteMany(filter)
    ]);
    await User.deleteOne({ _id: user._id });

    res.json({
      success: true,
      message: 'Your account and all data linked to it were deleted.',
      deleted: {
        cookies: cookies.deletedCount, reports: reports.deletedCount,
        consents: consents.deletedCount, grievances: grievances.deletedCount
      }
    });
  } catch (error) {
    console.error('deleteAccount error:', error);
    res.status(500).json({ message: 'Could not delete the account. Please try again.' });
  }
};

module.exports = { register, login, deleteAccount };

