// channels.js - finds privacy-request web forms (OneTrust, TrustArc, ...) from a page that
// the user's OWN BROWSER fetched. Used by the popup when the server's crawler is blocked
// (many big sites answer the server with 403 but let a real browser in).
//
// The detection code below is a copy of backend/lib/requestChannels.js. A test
// (tests/browser-channels.test.js) checks both give the same answer, so keep them in step.
// Safe by design: it only reads links. Nothing is submitted and no form is opened for you.
(function (root) {
  'use strict';

  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const SKIP_EXT = /\.(png|jpe?g|gif|svg|webp|ico|css|js|zip|mp4|mp3|docx?|xlsx?|pptx?)$/i;

  // Same output as the server's extractLinks, but for a browser Document.
  function linksFromDocument(doc, pageUrl) {
    const links = [];
    doc.querySelectorAll('a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) return;
      let url;
      try { url = new URL(href, pageUrl); url.hash = ''; } catch (e) { return; }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (SKIP_EXT.test(url.pathname)) return;
      const text = clean([a.textContent, a.getAttribute('title') || '', a.getAttribute('aria-label') || ''].join(' '));
      const block = a.closest ? a.closest('li, p, td, dd, dt') : null;
      const context = clean(block ? block.textContent : '').slice(0, 240);
      links.push({ url: url.toString(), text: text, context: context, priority: false });
    });
    return links;
  }

  // Companies that run privacy-request portals for other websites.
  const PROVIDERS = [
    { name: 'OneTrust', host: 'onetrust.com', needs: (h, p) => h.startsWith('privacyportal') || /\/(webform|dsar|privacyportal)/i.test(p) },
    { name: 'TrustArc', host: 'trustarc.com' },
    { name: 'Termly', host: 'termly.io' },
    { name: 'Osano', host: 'osano.com' },
    { name: 'Transcend', host: 'transcend.io' },
    { name: 'DataGrail', host: 'datagrail.io' },
    { name: 'Securiti', host: 'securiti.ai' },
    { name: 'Ketch', host: 'ketch.com' },
    { name: 'WireWheel', host: 'wirewheel.io' },
    { name: 'MineOS', host: 'saymine.io' }
  ];

  const hostIs = (host, domain) => host === domain || host.endsWith('.' + domain);

  const providerFor = (host, pathname) => {
    for (const p of PROVIDERS) {
      if (hostIs(host, p.host) && (!p.needs || p.needs(host, pathname))) return p.name;
    }
    return null;
  };

  // Wording that clearly means "a form / page to send a request".
  const FORM_RE = /web\s?-?form|request\s+form|(submit|make|file|send)\s+(a|an|your)?\s*(data\s+|privacy\s+|access\s+|deletion\s+)?request|(privacy|data|access|deletion)\s+request|subject\s+access|\bdsar\b|exercise\s+your\s+(\w+\s+)?rights|(delete|erase|access)\s+(my|your)\s+(personal\s+)?(data|information)|grievance\s+(form|portal)/i;
  // Broader wording; only trusted on the site's own domain.
  const SOFT_RE = /privacy\s+(rights|portal|center|centre|choices)|your\s+privacy\s+(rights|choices)|data\s+rights|manage\s+your\s+(data|privacy)|do\s+not\s+sell/i;
  const PATH_RE = /(dsar|privacy[-_/]?request|data[-_/]?request|subject[-_/]?access|webform|privacy[-_/]?portal|privacy[-_/]?center|your[-_]?privacy[-_]?(rights|choices)|grievance[-_]?(form|portal))/i;
  const GENERIC_TEXT = /^(here|click here|this link|link|form|this form|click|more|read more|learn more)$/i;

  const stripWww = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
  const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

  const safeChannelUrl = (urlStr) => {
    let u;
    try { u = new URL(urlStr); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    if (u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    if (!host.includes('.') || host.startsWith('[') || IPV4_RE.test(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return null;
    u.hash = '';
    const s = u.toString();
    return s.length > 500 ? null : s;
  };

  const RANK = { high: 3, medium: 2, low: 1 };

  // links: output of extractLinks. allowedBases: Set of the site's own domains (e.g. "apnews.com").
  // Returns [{ url, host, label, kind, provider, confidence, source }], best first, max 5.
  const detectRequestChannels = (links, { source = '', allowedBases = new Set() } = {}) => {
    const bases = [...allowedBases].map(stripWww).filter(Boolean);
    const found = new Map();

    for (const link of links || []) {
      const url = safeChannelUrl(link.url);
      if (!url) continue;
      const u = new URL(url);
      const host = stripWww(u.hostname);
      const ownSite = bases.some(b => hostIs(host, b));
      const provider = providerFor(host, u.pathname);

      const text = clean(link.text);
      const context = clean(link.context);
      const formByText = FORM_RE.test(text) || FORM_RE.test(`${u.pathname}`) || PATH_RE.test(u.pathname);
      const formByContext = FORM_RE.test(context);
      const soft = SOFT_RE.test(text);

      let confidence = null;
      if (provider) confidence = 'high';
      else if (ownSite && (formByText || (formByContext && (!text || GENERIC_TEXT.test(text))))) confidence = 'medium';
      else if (ownSite && soft) confidence = 'low';
      else if (!ownSite && (FORM_RE.test(text) || (GENERIC_TEXT.test(text) && formByContext))) confidence = 'low';
      if (!confidence) continue;

      const looksLikeForm = provider || /web\s?-?form|form|portal/i.test(`${text} ${u.pathname}`) || /web\s?-?form/i.test(context);
      const kind = looksLikeForm ? 'web-form' : 'request-page';

      let label = text && !GENERIC_TEXT.test(text) && text.length <= 90 ? text : '';
      if (!label) label = provider ? `Privacy request form (${provider})` : 'Privacy request page';

      const key = url;
      const item = { url, host: u.hostname.toLowerCase(), label, kind, provider: provider || null, confidence, source };
      const cur = found.get(key);
      if (!cur || RANK[item.confidence] > RANK[cur.confidence]) found.set(key, item);
    }

    return sortChannels([...found.values()]);
  };

  const sortChannels = (list) => list
    .sort((a, b) => (RANK[b.confidence] - RANK[a.confidence]) || ((a.kind === 'web-form' ? 0 : 1) - (b.kind === 'web-form' ? 0 : 1)))
    .slice(0, 5);

  // Merge channel lists from several pages (keeps the best entry per URL).
  const mergeChannels = (a, b) => {
    const m = new Map();
    for (const c of [...a, ...b]) {
      const cur = m.get(c.url);
      if (!cur || RANK[c.confidence] > RANK[cur.confidence]) m.set(c.url, c);
    }
    return sortChannels([...m.values()]);
  };


  root.CMAP = root.CMAP || {};
  root.CMAP.channels = { linksFromDocument, detectRequestChannels, mergeChannels, safeChannelUrl, providerFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CMAP.channels;
})(typeof self !== 'undefined' ? self : globalThis);
