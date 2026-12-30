const SiteReport = require('../models/SiteReport.js');
// findDpdpResult is the crawler already built in consentController.js (now exported).
const { findDpdpResult } = require('./consentController.js');

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const STATUSES = new Set(['pass', 'warn', 'fail', 'info', 'na', 'unknown']);
const GRADES = new Set(['A', 'B', 'C', 'D', 'E']);

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const objects = (v, n) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, n) : []);

const normaliseDomain = (d) => {
  const v = String(d || '').trim().toLowerCase().replace(/^\./, '');
  return DOMAIN_RE.test(v) ? v : '';
};

// POST /api/reports   (extension: "Save to dashboard")
const saveReport = async (req, res) => {
  try {
    const b = req.body || {};
    const domain = normaliseDomain(b.domain);
    if (!domain) return res.status(400).json({ message: 'A valid domain is required' });

    let origin = '';
    try { origin = new URL(b.url).origin; } catch (e) { /* keep empty */ }

    const stats = b.cookieStats || {};
    const doc = await SiteReport.create({
      userId: req.user._id,
      domain,
      url: origin,
      score: Math.min(100, Math.max(0, num(b.score))),
      grade: GRADES.has(b.grade) ? b.grade : 'E',
      dataCategories: (Array.isArray(b.dataCategories) ? b.dataCategories : []).slice(0, 40).map((x) => str(x, 80)),
      thirdParties: objects(b.thirdParties, 100).map((t) => ({
        host: str(t.host, 255), company: str(t.company, 80), purpose: str(t.purpose, 40),
        requests: num(t.requests), consentExpected: !!t.consentExpected, beforeConsent: !!t.beforeConsent
      })),
      checks: objects(b.checks, 30).map((c) => ({
        id: str(c.id, 30), status: STATUSES.has(c.status) ? c.status : 'unknown',
        title: str(c.title, 100), section: str(c.section, 120)
      })),
      cookieStats: { total: num(stats.total), tracking: num(stats.tracking), beforeConsent: num(stats.beforeConsent) },
      consentAction: b.consentAction === 'accept' || b.consentAction === 'reject' ? b.consentAction : '',
      bannerSeen: !!b.bannerSeen
    });

    res.status(201).json({ success: true, id: doc._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/reports   (dashboard "Reports" page)
const getMyReports = async (req, res) => {
  try {
    const reports = await SiteReport.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, reports });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/reports/domain/:domain   (what other saved reports say about the same site)
const getDomainSummary = async (req, res) => {
  try {
    const domain = normaliseDomain(req.params.domain);
    if (!domain) return res.status(400).json({ message: 'Invalid domain' });

    const [agg] = await SiteReport.aggregate([
      { $match: { domain } },
      { $group: { _id: null, reports: { $sum: 1 }, avgScore: { $avg: '$score' } } }
    ]);
    const recent = await SiteReport.find({ domain }).sort({ createdAt: -1 }).limit(50).select('thirdParties').lean();

    const tally = {};
    recent.forEach((r) => (r.thirdParties || []).forEach((t) => {
      if (!t.consentExpected) return;
      const k = t.company || t.host;
      tally[k] = (tally[k] || 0) + 1;
    }));
    const topTrackers = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([name, seenInReports]) => ({ name, seenInReports }));

    res.json({
      success: true, domain,
      reports: agg ? agg.reports : 0,
      avgScore: agg ? Math.round(agg.avgScore) : null,
      topTrackers
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET /api/reports/contact/:domain   (crawls the site for a DPO / grievance email, up to ~40 s)
// One crawl per user every 10 seconds, so the endpoint cannot be used to hammer other websites.
const lastCrawl = new Map();
const COOLDOWN_MS = 10000;

const getContacts = async (req, res) => {
  try {
    const domain = normaliseDomain(req.params.domain);
    if (!domain) return res.status(400).json({ message: 'Invalid domain' });

    const key = String(req.user._id);
    if (Date.now() - (lastCrawl.get(key) || 0) < COOLDOWN_MS) {
      return res.status(429).json({ message: 'Please wait a few seconds before searching again.' });
    }
    lastCrawl.set(key, Date.now());
    const t = setTimeout(() => lastCrawl.delete(key), COOLDOWN_MS);
    if (t.unref) t.unref();

    const { contacts, channels, pages } = await findDpdpResult(domain);
    res.json({ success: true, domain, contacts, channels, pages });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { saveReport, getMyReports, getDomainSummary, getContacts };
