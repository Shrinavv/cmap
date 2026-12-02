// NEW: use after auth.js on any route only admins may call.
module.exports = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ message: 'Access denied. Admin only.' });
};
