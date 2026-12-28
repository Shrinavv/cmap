// rules.js - all the "knowledge" of the extension in one place.
// Loaded as a plain script in three places: the service worker (importScripts),
// the content script (manifest "js" list) and the popup (<script> tag).
// Everything is attached to self.CMAP.rules so no bundler is needed.
(function (root) {
  'use strict';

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
  // [domain, company, purpose]. Matched against the host and all its parent domains.
  const TRACKER_LIST = [
    // Google
    ['google-analytics.com', 'Google', 'analytics'], ['analytics.google.com', 'Google', 'analytics'],
    ['googletagmanager.com', 'Google', 'tag_manager'], ['doubleclick.net', 'Google', 'advertising'],
    ['googlesyndication.com', 'Google', 'advertising'], ['googleadservices.com', 'Google', 'advertising'],
    ['googletagservices.com', 'Google', 'advertising'], ['recaptcha.net', 'Google', 'security'],
    ['fonts.googleapis.com', 'Google', 'fonts_cdn'], ['fonts.gstatic.com', 'Google', 'fonts_cdn'],
    ['ajax.googleapis.com', 'Google', 'fonts_cdn'], ['gstatic.com', 'Google', 'fonts_cdn'],
    ['youtube.com', 'Google', 'social'], ['youtube-nocookie.com', 'Google', 'social'], ['ytimg.com', 'Google', 'social'],
    // Meta
    ['facebook.net', 'Meta', 'advertising'], ['facebook.com', 'Meta', 'social'],
    ['instagram.com', 'Meta', 'social'], ['fbcdn.net', 'Meta', 'social'],
    // Microsoft
    ['clarity.ms', 'Microsoft', 'session_recording'], ['bat.bing.com', 'Microsoft', 'advertising'],
    ['bing.com', 'Microsoft', 'advertising'], ['msecnd.net', 'Microsoft', 'fonts_cdn'],
    // LinkedIn / X / TikTok / Pinterest / Snap
    ['ads.linkedin.com', 'LinkedIn', 'advertising'], ['px.ads.linkedin.com', 'LinkedIn', 'advertising'],
    ['snap.licdn.com', 'LinkedIn', 'advertising'], ['linkedin.com', 'LinkedIn', 'social'],
    ['ads-twitter.com', 'X (Twitter)', 'advertising'], ['analytics.twitter.com', 'X (Twitter)', 'advertising'],
    ['twitter.com', 'X (Twitter)', 'social'], ['x.com', 'X (Twitter)', 'social'],
    ['analytics.tiktok.com', 'TikTok', 'advertising'], ['tiktok.com', 'TikTok', 'social'],
    ['ct.pinterest.com', 'Pinterest', 'advertising'], ['pinterest.com', 'Pinterest', 'social'],
    ['sc-static.net', 'Snap', 'advertising'], ['snapchat.com', 'Snap', 'advertising'],
    // Session recording / experimentation
    ['hotjar.com', 'Hotjar', 'session_recording'], ['hotjar.io', 'Hotjar', 'session_recording'],
    ['fullstory.com', 'FullStory', 'session_recording'], ['mouseflow.com', 'Mouseflow', 'session_recording'],
    ['crazyegg.com', 'Crazy Egg', 'session_recording'], ['smartlook.com', 'Smartlook', 'session_recording'],
    ['logrocket.com', 'LogRocket', 'session_recording'], ['lr-ingest.io', 'LogRocket', 'session_recording'],
    ['inspectlet.com', 'Inspectlet', 'session_recording'],
    ['optimizely.com', 'Optimizely', 'analytics'], ['vwo.com', 'VWO', 'analytics'],
    ['visualwebsiteoptimizer.com', 'VWO', 'analytics'],
    // Product analytics / CRM / engagement
    ['mixpanel.com', 'Mixpanel', 'analytics'], ['segment.io', 'Segment', 'analytics'], ['segment.com', 'Segment', 'analytics'],
    ['amplitude.com', 'Amplitude', 'analytics'], ['heap.io', 'Heap', 'analytics'], ['heapanalytics.com', 'Heap', 'analytics'],
    ['hs-analytics.net', 'HubSpot', 'analytics'], ['hs-scripts.com', 'HubSpot', 'analytics'],
    ['hsforms.com', 'HubSpot', 'analytics'], ['hubspot.com', 'HubSpot', 'analytics'],
    ['clevertap-prod.com', 'CleverTap', 'analytics'], ['clevertap.com', 'CleverTap', 'analytics'],
    ['moengage.com', 'MoEngage', 'analytics'], ['webengage.com', 'WebEngage', 'analytics'], ['webengage.co', 'WebEngage', 'analytics'],
    ['branch.io', 'Branch', 'advertising'], ['app.link', 'Branch', 'advertising'],
    ['appsflyer.com', 'AppsFlyer', 'advertising'], ['adjust.com', 'Adjust', 'advertising'],
    ['scorecardresearch.com', 'Comscore', 'analytics'], ['demdex.net', 'Adobe', 'advertising'],
    ['omtrdc.net', 'Adobe', 'analytics'], ['2o7.net', 'Adobe', 'analytics'],
    ['cloudflareinsights.com', 'Cloudflare', 'analytics'],
    // Ad tech
    ['criteo.com', 'Criteo', 'advertising'], ['criteo.net', 'Criteo', 'advertising'],
    ['taboola.com', 'Taboola', 'advertising'], ['outbrain.com', 'Outbrain', 'advertising'],
    ['adsrvr.org', 'The Trade Desk', 'advertising'], ['quantserve.com', 'Quantcast', 'advertising'],
    ['adnxs.com', 'Xandr', 'advertising'], ['rubiconproject.com', 'Magnite', 'advertising'],
    ['pubmatic.com', 'PubMatic', 'advertising'], ['openx.net', 'OpenX', 'advertising'],
    ['casalemedia.com', 'Index Exchange', 'advertising'], ['amazon-adsystem.com', 'Amazon', 'advertising'],
    // Monitoring
    ['sentry.io', 'Sentry', 'error_monitoring'], ['datadoghq.com', 'Datadog', 'error_monitoring'],
    ['bugsnag.com', 'Bugsnag', 'error_monitoring'], ['newrelic.com', 'New Relic', 'error_monitoring'],
    ['nr-data.net', 'New Relic', 'error_monitoring'],
    // Support chat
    ['intercom.io', 'Intercom', 'support_chat'], ['intercomcdn.com', 'Intercom', 'support_chat'],
    ['zendesk.com', 'Zendesk', 'support_chat'], ['zdassets.com', 'Zendesk', 'support_chat'],
    ['freshchat.com', 'Freshworks', 'support_chat'], ['freshworks.com', 'Freshworks', 'support_chat'],
    ['tawk.to', 'Tawk.to', 'support_chat'], ['crisp.chat', 'Crisp', 'support_chat'], ['drift.com', 'Drift', 'support_chat'],
    // Payments
    ['razorpay.com', 'Razorpay', 'payment'], ['stripe.com', 'Stripe', 'payment'], ['stripe.network', 'Stripe', 'payment'],
    ['paypal.com', 'PayPal', 'payment'], ['cashfree.com', 'Cashfree', 'payment'], ['juspay.in', 'Juspay', 'payment'],
    ['phonepe.com', 'PhonePe', 'payment'], ['paytm.com', 'Paytm', 'payment'],
    // Security
    ['challenges.cloudflare.com', 'Cloudflare', 'security'], ['hcaptcha.com', 'hCaptcha', 'security'],
    // CDNs
    ['cdnjs.cloudflare.com', 'Cloudflare', 'fonts_cdn'], ['jsdelivr.net', 'jsDelivr', 'fonts_cdn'],
    ['unpkg.com', 'unpkg', 'fonts_cdn'], ['cloudfront.net', 'Amazon CloudFront', 'fonts_cdn'],
    ['akamaihd.net', 'Akamai', 'fonts_cdn'], ['fastly.net', 'Fastly', 'fonts_cdn'], ['jquery.com', 'jQuery', 'fonts_cdn']
  ];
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
  // [nameRegex, purpose, company, description, optionalDomainRegex]
  const COOKIE_DB = [
    [/^_ga(_.+)?$/, 'analytics', 'Google', 'Google Analytics: tells visitors and sessions apart.'],
    [/^(_gid|_gat.*|_gac_.+|_gaexp)$/, 'analytics', 'Google', 'Google Analytics: visitor / campaign tracking.'],
    [/^_gcl_.+$/, 'advertising', 'Google', 'Google Ads: remembers which ad led you here.'],
    [/^(IDE|DSID|ANID|test_cookie)$/, 'advertising', 'Google', 'Google DoubleClick: ad targeting and measurement.'],
    [/^(NID|1P_JAR|AEC)$/, 'advertising', 'Google', 'Google: ad personalisation and anti-abuse.', /google\./],
    [/^(SID|HSID|SSID|APISID|SAPISID|SIDCC|__Secure-[13]PS?ID.*|__Secure-[13]PAPISID|SOCS|CONSENT)$/, 'security', 'Google', 'Google: sign-in, security and consent state.', /google\.|youtube\./],
    [/^(_fbp|_fbc)$/, 'advertising', 'Meta', 'Meta Pixel: identifies your browser for ad measurement.'],
    [/^(fr|datr|sb)$/, 'advertising', 'Meta', 'Meta: ad delivery and security.', /facebook\.|instagram\./],
    [/^(c_user|xs)$/, 'essential', 'Meta', 'Meta: keeps you signed in.', /facebook\.|instagram\./],
    [/^_hj.+/, 'session_recording', 'Hotjar', 'Hotjar: records how you move and click.'],
    [/^(_clck|_clsk|CLID|SRM_B)$/, 'session_recording', 'Microsoft', 'Microsoft Clarity: session recording and heatmaps.'],
    [/^(MUID|MR|SM|ANONCHK|_uet.+)$/, 'advertising', 'Microsoft', 'Microsoft Advertising: ad tracking.'],
    [/^__utm.+$/, 'analytics', 'Google', 'Legacy Google Analytics campaign tracking.'],
    [/^ajs_(user_id|anonymous_id|group_id)$/, 'analytics', 'Segment', 'Segment: anonymous visitor ID.'],
    [/^(mp_.+_mixpanel|mixpanel.*)$/, 'analytics', 'Mixpanel', 'Mixpanel: product analytics ID.'],
    [/^(amplitude_id.*|amp_.+)$/, 'analytics', 'Amplitude', 'Amplitude: product analytics ID.'],
    [/^(li_.+|bcookie|bscookie|lidc|UserMatchHistory|AnalyticsSyncHistory|lms_.+)$/, 'advertising', 'LinkedIn', 'LinkedIn: ad targeting and analytics.'],
    [/^(personalization_id|guest_id.*)$/, 'advertising', 'X (Twitter)', 'X: personalisation and ad tracking.'],
    [/^(_ttp|_tt_.+|tt_.+|ttwid)$/, 'advertising', 'TikTok', 'TikTok: ad tracking.'],
    [/^(_pin_unauth|_pinterest_.+|_routing_id)$/, 'advertising', 'Pinterest', 'Pinterest: ad tracking.'],
    [/^(_scid|sc_at|_sctr)$/, 'advertising', 'Snap', 'Snap Pixel: ad tracking.'],
    [/^(__hs.+|hubspotutk)$/, 'analytics', 'HubSpot', 'HubSpot: visitor tracking and lead attribution.'],
    [/^(_dd_s|dd_cookie_test.*)$/, 'error_monitoring', 'Datadog', 'Datadog: performance monitoring session.'],
    [/^(_vwo.+|_vis_opt.+|optimizely.*)$/, 'analytics', 'A/B testing tool', 'A/B testing: which variant you were shown.'],
    [/^(WZRK.+|_wzrk.+|clevertap.*)$/i, 'analytics', 'CleverTap', 'CleverTap: engagement tracking.'],
    [/^(_cfuvid|cf_clearance|__cf_bm|__cflb|cf_chl_.+)$/, 'security', 'Cloudflare', 'Cloudflare: bot protection.'],
    [/^(OptanonConsent|OptanonAlertBoxClosed|CookieConsent|cookieconsent_status|euconsent-v2|cookie_consent.*|cmplz_.+|moove_gdpr.+|borlabs-cookie)$/i,
      'consent_record', 'Consent banner', 'Remembers the cookie choice you made.'],
    [/^(PHPSESSID|JSESSIONID|ASP\.NET_SessionId|connect\.sid|sessionid|session|sid|laravel_session|_session_id|express:sess.*|_csrf|csrftoken|XSRF-TOKEN|csrf_token|__RequestVerificationToken)$/i,
      'essential', '', 'Keeps you logged in / protects forms (session or CSRF).'],
    [/^(lang|locale|language|theme|currency|country|i18n.*|NEXT_LOCALE)$/i, 'preferences', '', 'Remembers a display preference.']
  ];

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
