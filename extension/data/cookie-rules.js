// data/cookie-rules.js - known cookies, matched by NAME. DATA ONLY: no logic lives here.
//
// Each row is:  [ nameRegex, 'purpose', 'Company', 'Description', optionalDomainRegex ]
//   - The first row that matches wins, so put specific rows before general ones.
//   - optionalDomainRegex limits a row to certain domains (for example only google.*).
//   - purpose must be a key of PURPOSES in rules.js.
// A cookie that matches NO row is only ever GUESSED from its name (see classifyCookie), and a guess
// is never used for a Concern or the score.
// To add a cookie, add one row and run `npm test`.
//
// Loaded as a plain script by the manifest, the service worker and the popup, and with require() in Node.
(function (root) {
  'use strict';
  const COOKIE_RULES = [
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

  root.CMAP = root.CMAP || {};
  root.CMAP.data = root.CMAP.data || {};
  root.CMAP.data.cookieRules = COOKIE_RULES;
  if (typeof module !== 'undefined' && module.exports) module.exports = COOKIE_RULES;
})(typeof self !== 'undefined' ? self : globalThis);
