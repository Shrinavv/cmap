const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('./config/db.js');
const authRoutes = require('./routes/auth.js');
const cookieRoutes = require('./routes/cookies.js');
const consentRoutes = require('./routes/consent.js');
const reportRoutes = require('./routes/reports.js');   // NEW

const mongoose = require('mongoose');

const app = express();

// NEW: Render (and most hosts) put a proxy in front of the app. This makes req.ip the
// real visitor address, which the rate limiter needs.
app.set('trust proxy', 1);

// CHANGED: CORS is now an allow-list instead of "origin: true" (every website).
//   CORS_ORIGINS  comma separated dashboard origins, default http://localhost:5173
//   EXTENSION_ID  optional: lock the API to ONE extension (chrome://extensions shows the id)
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173')
  .split(',').map((s) => s.trim()).filter(Boolean);
const extensionOrigin = process.env.EXTENSION_ID ? `chrome-extension://${process.env.EXTENSION_ID}` : null;

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);                                    // curl, server-to-server
    if (allowedOrigins.includes(origin)) return cb(null, true);            // dashboard
    if (origin.startsWith('chrome-extension://') && (!extensionOrigin || origin === extensionOrigin)) return cb(null, true);
    return cb(null, false);
  }
}));

// CHANGED: 2 MB limit (the default 100 KB is too small for a full cookie list).
app.use(express.json({ limit: '2mb' }));

connectDB();

// NEW: health check. The dashboard and extension call this to see if the server is awake.
// It does not need a login and shows nothing private.
const health = (req, res) => res.json({
  ok: true,
  db: mongoose.connection.readyState === 1,   // 1 = connected to MongoDB
  time: new Date().toISOString()
});
app.get('/health', health);
app.get('/api/health', health);

app.use('/api/auth', authRoutes);
app.use('/api/cookies', cookieRoutes);
app.use('/api/consent', consentRoutes);
app.use('/api/reports', reportRoutes);   // NEW

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Backend running on http://localhost:${PORT}`));

