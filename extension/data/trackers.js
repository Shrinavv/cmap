// data/trackers.js - the list of known tracker / third-party hosts. DATA ONLY: no logic lives here.
//
// Each row is:  [ 'domain', 'Company', 'purpose' ]
//   - domain   lowercase, no "www." and no path. A row also matches every sub-domain of it
//              (so 'doubleclick.net' also covers 'ad.doubleclick.net').
//   - purpose  must be one of the keys in PURPOSES inside rules.js
//              (analytics, advertising, tag_manager, security, fonts_cdn, social, session_recording ...).
// To add a tracker, add one row and run `npm test` (tests/data.test.js checks the shape).
//
// Loaded as a plain script by the manifest, the service worker and the popup, and with require() in Node.
(function (root) {
  'use strict';
  const TRACKERS = [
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

  root.CMAP = root.CMAP || {};
  root.CMAP.data = root.CMAP.data || {};
  root.CMAP.data.trackers = TRACKERS;
  if (typeof module !== 'undefined' && module.exports) module.exports = TRACKERS;
})(typeof self !== 'undefined' ? self : globalThis);
