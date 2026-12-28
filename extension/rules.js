// rules.js - all the "knowledge" of the extension in one place.
// The tracker list and cookie rules are DATA, in data/*.js, loaded before this file.
// Loaded as a plain script in three places: the service worker (importScripts),
// the content script (manifest "js" list) and the popup (<script> tag).
// Everything is attached to self.CMAP.rules so no bundler is needed.
(function (root) {
  'use strict';

  // NEW: the data files (data/trackers.js, data/cookie-rules.js) must be loaded BEFORE this file.
  // In the browser they put themselves on CMAP.data. In Node we load them with require().
  function loadData() {
    if (root.CMAP && root.CMAP.data && root.CMAP.data.trackers && root.CMAP.data.cookieRules) return root.CMAP.data;
    if (typeof require === 'function') {
      return { trackers: require('./data/trackers.js'), cookieRules: require('./data/cookie-rules.js') };
    }
    throw new Error('CMAP: data/trackers.js and data/cookie-rules.js must be loaded before rules.js');
  }
  const D = loadData();

  // ---------------------------------------------------------------- domains
  const TWO_LEVEL = new Set([
    'co.in', 'org.in', 'net.in', 'gov.in', 'ac.in', 'edu.in', 'res.in', 'nic.in', 'firm.in', 'gen.in', 'ind.in',
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.jp', 'com.br',
    'com.sg', 'co.za', 'com.hk', 'com.cn', 'com.mx', 'com.tr'
  ]);

  // "www.shop.example.co.in" -> "example.co.in". Good enough without shipping the full public-suffix list.
  function registrableDomain(host) {
    host = String(host || '').toLowerCase().replace(/^\./, '').replace(/\.$/, '');
    if (!host || !host.includes('.') || host.includes(':') || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return host;
    const parts = host.split('.');
    const last2 = parts.slice(-2).join('.');
    if (TWO_LEVEL.has(last2) && parts.length >= 3) return parts.slice(-3).join('.');
    return last2;
  }

  // ------------------------------------------------------------ data labels
  // risk: 0 low ... 3 high. "High" here is about harm if misused, not a legal class:
  // the DPDP Act 2023 has no separate "sensitive personal data" category.
  const DATA = {
    ip:               { label: 'IP address & rough location', risk: 1 },
    device:           { label: 'Device & browser details', risk: 1 },
    behaviour:        { label: 'Browsing behaviour (pages, clicks)', risk: 2 },
    interests:        { label: 'Interests & advertising profile', risk: 3 },
    typed_input:      { label: 'Mouse, scroll & typing activity', risk: 3 },
    social_identity:  { label: 'Social-media identity', risk: 2 },
    precise_location: { label: 'Precise location (GPS)', risk: 3 },
    camera_mic:       { label: 'Camera / microphone', risk: 3 },
    clipboard:        { label: 'Clipboard contents', risk: 3 },
    email:            { label: 'Email address', risk: 2 },
    phone:            { label: 'Phone number', risk: 2 },
    name:             { label: 'Name', risk: 1 },
    dob:              { label: 'Date of birth / age', risk: 2 },
    address:          { label: 'Address / PIN code', risk: 2 },
    gender:           { label: 'Gender', risk: 1 },
    gov_id:           { label: 'Government ID (Aadhaar / PAN / passport)', risk: 3 },
    financial:        { label: 'Payment / bank details', risk: 3 },
    credentials:      { label: 'Password / login details', risk: 2 },
    files:            { label: 'Files you upload', risk: 2 },
    health:           { label: 'Health information', risk: 3 },
    belief:           { label: 'Religion / caste', risk: 3 },
    preferences:      { label: 'Your preferences (language, theme)', risk: 0 }
  };

  // ---------------------------------------------------------------- purposes
  // consent: true = this kind of processing normally needs the user's consent (DPDP s.6)
  const PURPOSES = {
    essential:         { label: 'Essential',                         consent: false, risk: 0, data: [] },
    security:          { label: 'Security / anti-bot',               consent: false, risk: 0, data: ['device'] },
    payment:           { label: 'Payments',                          consent: false, risk: 1, data: ['device', 'financial'] },
    preferences:       { label: 'Preferences',                       consent: false, risk: 0, data: ['preferences'] },
    consent_record:    { label: 'Stores your cookie choice',         consent: false, risk: 0, data: [] },
    support_chat:      { label: 'Support chat',                      consent: false, risk: 2, data: ['ip', 'device'] },
    error_monitoring:  { label: 'Error monitoring',                  consent: false, risk: 1, data: ['ip', 'device'] },
    tag_manager:       { label: 'Tag manager (loads other trackers)', consent: false, risk: 1, data: ['ip', 'device'] },
    fonts_cdn:         { label: 'Fonts / CDN',                       consent: false, risk: 1, data: ['ip'] },
    analytics:         { label: 'Analytics',                         consent: true,  risk: 1, data: ['ip', 'device', 'behaviour'] },
    social:            { label: 'Social / embedded media',           consent: true,  risk: 2, data: ['ip', 'device', 'behaviour', 'social_identity'] },
    advertising:       { label: 'Advertising & profiling',           consent: true,  risk: 3, data: ['ip', 'device', 'behaviour', 'interests'] },
    session_recording: { label: 'Session recording',                 consent: true,  risk: 3, data: ['ip', 'device', 'behaviour', 'typed_input'] },
    unknown:           { label: 'Unclassified third party',          consent: false, risk: 1, data: ['ip'] }
  };

  // ---------------------------------------------------------------- trackers
  // The list itself lives in data/trackers.js: [domain, company, purpose]. Matched against the host
  // and all its parent domains.
  const TRACKER_LIST = D.trackers;
  const TRACKER_MAP = new Map(TRACKER_LIST.map(([d, company, purpose]) => [d, { company, purpose }]));

  // Returns { company, purpose } or null. Longest (most specific) domain wins.
  function classifyHost(host) {
    host = String(host || '').toLowerCase();
    const parts = host.split('.');
    for (let i = 0; i < parts.length - 1; i++) {
      const hit = TRACKER_MAP.get(parts.slice(i).join('.'));
      if (hit) return hit;
    }
    return null;
  }

  // ----------------------------------------------------------------- cookies
  // The known cookies live in data/cookie-rules.js:
  // [nameRegex, purpose, company, description, optionalDomainRegex]
  const COOKIE_DB = D.cookieRules;

  // Falls back to guessing from the name. guess:true means "not found in the database".
  function classifyCookie(c) {
    const name = String((c && c.name) || '');
    const domain = String((c && c.domain) || '').toLowerCase();
    for (const [re, purpose, company, description, domRe] of COOKIE_DB) {
      if (re.test(name) && (!domRe || domRe.test(domain))) return { purpose, company, description, guess: false };
    }
    if (/track|analytic|pixel|visitor|campaign|utm_|(^|_)(uid|cid)$|adid/i.test(name)) {
      return { purpose: 'analytics', company: '', description: 'Looks like a tracking identifier (guessed from the name).', guess: true };
    }
    if (/sess|auth|token|csrf|login|xsrf/i.test(name)) {
      return { purpose: 'essential', company: '', description: 'Looks like a login / security cookie (guessed from the name).', guess: true };
    }
    return { purpose: 'unknown', company: '', description: 'Purpose not recognised.', guess: true };
  }

  // ------------------------------------------------------------------ forms
  // Each rule is tested against: input type, then autocomplete, then a text blob made of
  // name + id + placeholder + aria-label + label text. First match wins, so order matters.
  const FIELD_RULES = [
    { id: 'password', cat: 'credentials', label: 'Password', types: ['password'] },
    { id: 'card', cat: 'financial', label: 'Card number / CVV', ac: /^cc-/, re: /card.?(number|no\b)|\bcvv\b|\bcvc\b|credit.?card|debit.?card/ },
    { id: 'bank', cat: 'financial', label: 'Bank account / UPI', re: /account.?(number|no\b)|\bifsc\b|\bupi\b|\bvpa\b/ },
    { id: 'aadhaar', cat: 'gov_id', label: 'Aadhaar number', re: /aadhaar|aadhar|\buidai\b/ },
    { id: 'pan', cat: 'gov_id', label: 'PAN', re: /\bpan\b|permanent.?account/ },
    { id: 'idproof', cat: 'gov_id', label: 'Passport / licence / voter ID', re: /passport|driving.?licen[cs]e|voter.?id|\bepic\b/ },
    { id: 'dob', cat: 'dob', label: 'Date of birth', ac: /bday/, re: /\bdob\b|birth|b-?day/ },
    { id: 'age', cat: 'dob', label: 'Age', re: /\bage\b/ },
    { id: 'health', cat: 'health', label: 'Health information', re: /health|medical|disease|diagnos|blood.?group|medication/ },
    { id: 'belief', cat: 'belief', label: 'Religion / caste', re: /religion|caste|ethnic/ },
    { id: 'gender', cat: 'gender', label: 'Gender', ac: /^sex$/, re: /gender|\bsex\b/ },
    { id: 'email', cat: 'email', label: 'Email address', types: ['email'], ac: /email/, re: /e-?mail/ },
    { id: 'phone', cat: 'phone', label: 'Phone number', types: ['tel'], ac: /^tel/, re: /phone|mobile|\bcell\b|whatsapp|contact.?(no|number)/ },
    { id: 'address', cat: 'address', label: 'Address / PIN code', ac: /address|postal/, re: /address|street|\bcity\b|pin.?code|postal|\bzip\b/ },
    { id: 'name', cat: 'name', label: 'Name', ac: /^(name|given-name|family-name|additional-name)$/,
      re: /full.?name|first.?name|last.?name|sur.?name|your.?name|\bname\b/, not: /user.?name|login|company|file.?name|business|nick/ },
    { id: 'file', cat: 'files', label: 'File upload', types: ['file'] }
  ];
  const FIELD_SKIP = /search|query|coupon|promo|captcha|otp/;

  function classifyField(a) {
    const type = String(a.type || 'text').toLowerCase();
    const ac = String(a.autocomplete || '').toLowerCase();
    // "pan_number", "panNumber" and "pan-number" must all look like "pan number" to the \b word tests below
    const blob = [a.name, a.id, a.placeholder, a.ariaLabel, a.labelText].join(' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-.\[\]]+/g, ' ').toLowerCase();
    if (type !== 'password' && FIELD_SKIP.test(blob)) return null;
    for (const r of FIELD_RULES) {
      if (r.types && r.types.includes(type)) return r;
      if (r.ac && r.ac.test(ac)) return r;
      if (r.re && r.re.test(blob) && !(r.not && r.not.test(blob))) return r;
    }
    return null;
  }

  // -------------------------------------------------- consent banner / notice
  const CONSENT = {
    bannerSelectors: [
      '#onetrust-banner-sdk', '#CybotCookiebotDialog', '#cookiebanner', '#cookie-banner', '#cookie-consent',
      '.cc-window', '.cookie-consent', '.cookie-banner', '.cmp-container', '#truste-consent-track',
      '[id*="cookie" i][id*="banner" i]', '[class*="cookie" i][class*="banner" i]',
      '[id*="consent" i]', '[class*="consent" i][class*="banner" i]',
      '[aria-label*="cookie" i]', '[role="dialog"][aria-label*="consent" i]'
    ],
    reject: /\b(reject|decline|deny|refuse|necessary only|only necessary|essential only|only essential|disagree|no thanks)\b/i,
    accept: /\b(accept|allow|agree|got it|ok|okay|yes)\b/i,
    manage: /\b(manage|customi[sz]e|settings|preferences|more options|choose|options)\b/i
  };

  const NOTICE = {
    privacy: /privacy|data.?protection|privacy.?notice/i,
    grievance: /grievance|\bdpo\b|data.?protection.?officer|nodal.?officer|redress/i,
    rights: /your.?(data.?)?rights|data.?(subject|principal).?rights|delete.?(my|your).?(account|data)|erase.?(my|your)|access.?(my|your).?data|data.?request|download.?(my|your).?data|privacy.?(choices|centre|center)/i,
    withdraw: /cookie.?(settings|preferences)|manage.?(cookies|consent)|withdraw.?consent|consent.?(settings|preferences)|privacy.?(settings|preferences)/i,
    children: /parent|guardian|under\s*18|below\s*18|\bminor\b|child/i,
    role: /data\s+protection\s+officer|\bdpo\b|grievance\s+(?:redressal\s+)?officer|nodal\s+officer|privacy\s+officer/i
  };

  root.CMAP = root.CMAP || {};
  root.CMAP.rules = {
    registrableDomain, classifyHost, classifyCookie, classifyField,
    DATA, PURPOSES, CONSENT, NOTICE
  };

  // NEW: also work with require() in Node (tests, backend, other tools). In the browser `module`
  // does not exist, so this line does nothing there.
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CMAP.rules;
})(typeof self !== 'undefined' ? self : globalThis);
