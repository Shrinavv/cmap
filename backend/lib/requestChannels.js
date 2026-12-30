// requestChannels.js - finds the places where a person can SUBMIT a privacy request
// (web forms such as OneTrust / TrustArc portals, "submit a request" pages), for sites that
// publish a form instead of a DPO email address.
//
// Safety rules (do not remove):
//  * Nothing here fetches a URL. We only READ links from a page the crawler already fetched.
//  * Only https links with a normal host name are returned (no IP addresses, localhost,
//    user:password@ links, javascript:, mailto:).
//  * Page text is untrusted data: it is only compared with patterns, never executed.
//  * The result is a suggestion for a HUMAN to open. Nothing is ever submitted automatically.

const SKIP_EXT = /\.(png|jpe?g|gif|svg|webp|ico|css|js|zip|mp4|mp3|docx?|xlsx?|pptx?)$/i;

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// All <a href> links of a page: { url, text, context, priority }.
// `context` is the sentence/list item around the link (needed when the link text is just "here").
const extractLinks = ($, pageUrl) => {
  const links = [];
  $('a[href]').each((_, a) => {
    const href = ($(a).attr('href') || '').trim();
    if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) return;
    let url;
    try {
      const parsed = new URL(href, pageUrl);
      parsed.hash = '';
      url = parsed;
    } catch (e) { return; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (SKIP_EXT.test(url.pathname)) return;

    const priority = $(a).parents().filter((__, el) =>
      /footer|nav/i.test(`${el.name || ''} ${(el.attribs && el.attribs.class) || ''} ${(el.attribs && el.attribs.id) || ''}`)
    ).length > 0;

    const text = clean([$(a).text(), $(a).attr('title') || '', $(a).attr('aria-label') || ''].join(' '));
    const block = $(a).closest('li, p, td, dd, dt');
    const context = clean(block.length ? block.first().text() : '').slice(0, 240);
    links.push({ url: url.toString(), text, context, priority });
  });
  return links;
};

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

module.exports = { extractLinks, detectRequestChannels, mergeChannels, providerFor, safeChannelUrl };
