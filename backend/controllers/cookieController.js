const Cookie = require('../models/Cookie.js');

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

// CHANGED: only whitelisted fields are copied. Before, `...cookie` let the client send any field
// (even userId) straight into the database.
const MAX_COOKIES = 5000;

const syncCookies = async (req, res) => {
  try {
    const { cookies } = req.body;
    if (!Array.isArray(cookies)) return res.status(400).json({ message: 'cookies must be an array' });
    const userId = req.user._id;

    const docs = cookies.slice(0, MAX_COOKIES).filter((c) => c && typeof c === 'object').map((c) => ({
      userId,
      domain: str(c.domain, 255),
      name: str(c.name, 200),
      purpose: str(c.purpose, 40),
      company: str(c.company, 80),
      expirationDate: str(c.expirationDate, 40),
      secure: !!c.secure,
      httpOnly: !!c.httpOnly,
      sameSite: str(c.sameSite, 20)
    }));

    await Cookie.deleteMany({ userId });
    if (docs.length) await Cookie.insertMany(docs);

    res.json({ success: true, message: `${docs.length} cookies synced (names only, no values)` });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getUserCookies = async (req, res) => {
  try {
    const cookies = await Cookie.find({ userId: req.user._id }).sort({ syncedAt: -1 });
    res.json({ success: true, cookies });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { syncCookies, getUserCookies };
