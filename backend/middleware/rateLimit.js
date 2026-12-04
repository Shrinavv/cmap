// rateLimit.js - a tiny "too many tries" guard. No extra package needed.
// It remembers, in the server's memory, when each caller last made a request.
// If the server restarts, the counters reset - that is fine for a small project.
//
// Usage:  router.post('/login', rateLimit({ windowMs: 15*60*1000, max: 10 }), login);

function rateLimit(opts) {
  const windowMs = opts.windowMs;
  const max = opts.max;
  const message = opts.message || 'Too many attempts. Please wait a few minutes and try again.';
  const hits = new Map(); // key -> array of timestamps

  // Clean old entries once a minute so memory does not grow forever.
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, times] of hits) {
      const fresh = times.filter((t) => t > cutoff);
      if (fresh.length) hits.set(key, fresh); else hits.delete(key);
    }
  }, 60 * 1000);
  if (timer.unref) timer.unref();

  return function (req, res, next) {
    // Use the logged-in user when we know them, otherwise the caller's IP address.
    const key = (req.user && String(req.user._id)) || req.ip || 'unknown';
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => t > now - windowMs);

    if (recent.length >= max) {
      const retryAfter = Math.ceil((recent[0] + windowMs - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({ message: message, retryAfterSeconds: retryAfter });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

module.exports = rateLimit;
