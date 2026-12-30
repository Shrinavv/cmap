const Consent = require('../models/Consent.js');
const Grievance = require('../models/Grievance.js');
const nodemailer = require('nodemailer');
const http = require('http');
const https = require('https');
const zlib = require('zlib');
const net = require('net');
const dnsLib = require('dns');
const { extractLinks, detectRequestChannels, mergeChannels } = require('../lib/requestChannels.js');

// Optional dependencies. Without cheerio the crawler is skipped and the old guessed
// addresses are used, so the controller keeps working until you install them:
//   npm i cheerio            (required for the crawler)
//   npm i pdf-parse@1.1.1    (optional: lets the crawler read PDF privacy policies)
let cheerio = null;
try {
  cheerio = require('cheerio');
} catch (e) {
  console.warn('[DPDP finder] "cheerio" is not installed (npm i cheerio) - using guessed grievance addresses only.');
}
let pdfParse = null;
try {
  pdfParse = require('pdf-parse/lib/pdf-parse.js');
  if (typeof pdfParse !== 'function') pdfParse = null;
} catch (e) { /* optional */ }

// Create email transporter
const transporter = nodemailer.createTransport({     // ← Fixed: createTransport (not createTransporter)
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ===========================================================================
// DPO / Grievance Officer discovery (bounded, depth-limited crawl)
//
//   depth 0  homepage             -> links (footer/nav first) that look like privacy /
//                                    legal / grievance / DPO / contact pages
//   depth 1  privacy/legal pages  -> internal links containing dpo / grievance / india /
//                                    addendum / contact / rights / redressal
//   depth 2  sub pages            -> last hop (MAX_DEPTH)
//
// Emails are scored by co-occurrence with role keywords (DPO, Grievance Officer,
// Nodal Officer, ...) inside the same DOM container. Cloudflare-protected emails,
// "name [at] domain [dot] com" obfuscation and PDF policies are supported.
// ===========================================================================
const MAX_DEPTH = 2;                  // homepage = 0; raise to 3 for one more hop
const MAX_PAGES = 15;                 // hard cap on pages fetched per domain
const MAX_LINKS_PER_PAGE = 6;
const REQUEST_TIMEOUT_MS = 5000;      // idle timeout per request
const HARD_REQUEST_TIMEOUT_MS = 10000;// absolute timeout per request
const CRAWL_DEADLINE_MS = 40000;      // overall time budget for the crawl
const MAX_PAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 40;
const MAX_CONTEXT_CHARS = 800;        // max size of the "same container" for role co-occurrence
const MAX_RECIPIENTS = 3;

const CRAWL_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; CookieCMP-DPDP-Bot/1.0; +https://yourdomain.com/bot)',
  'Accept': 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5',
  'Accept-Language': 'en-IN,en;q=0.9',
  'Accept-Encoding': 'identity'
};

// keyword -> weight. Depth 0 -> 1: entry points found on the homepage.
const ENTRY_KEYWORDS = {
  'grievance': 4, 'grievance redressal': 4, 'dpo': 4,
  'data protection officer': 4, 'nodal officer': 4,
  'privacy': 3, 'privacy policy': 3, 'data protection': 3,
  'legal': 2, 'contact us': 2,
  'terms': 1, 'contact': 1
};
// Depth 1 -> 2: sub-URLs / addendums linked from a privacy/legal page.
const SUBPAGE_KEYWORDS = {
  'dpo': 4, 'grievance': 4, 'redressal': 4, 'nodal officer': 4,
  'data protection officer': 4,
  'india': 3, 'addendum': 3,
  'contact': 2, 'rights': 2
};

// Used ONLY when the homepage has no privacy/legal/contact links at all (for example when the
// footer is rendered by JavaScript and is missing from the raw HTML).
const FALLBACK_PATHS = [
  '/privacy-policy', '/privacy', '/privacypolicy',
  '/pages/privacy-policy', '/pages/privacypolicy', '/legal/privacy',
  '/grievance-redressal', '/grievance', '/pages/grievance-redressal', '/pages/grievance-redressal-mechanism',
  '/data-protection', '/contact-us', '/contact'
];

const PDF_LINK_RE = /privacy|grievance|dpo|data.?protection|redressal|nodal/i;

const EMAIL_RE_G = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const ROLE_RE = /data\s+protection\s+officer|\bdpo\b|grievance\s+(?:redressal\s+)?officer|nodal\s+officer|privacy\s+officer|designated\s+officer|grievance\s+redressal/i;
const DPDP_RE = /digital\s+personal\s+data\s+protection|\bdpdp\b/i;
const INDIA_CONTACT_RE = /\b[1-9]\d{5}\b|\+91[\s-]?\d/;   // PIN code / Indian phone
const PRIVACY_LOCAL_KEYWORDS = ['grievance', 'dpo', 'privacy', 'data', 'compliance', 'legal'];
const IGNORED_TLDS = new Set(['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'css', 'js', 'ico', 'woff', 'woff2']);
const AT_RE = /\s*[\[({<]\s*at\s*[\])}>]\s*/gi;
const DOT_RE = /\s*[\[({<]\s*dot\s*[\])}>]\s*/gi;

const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL_VALID_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONFIDENCE_RANK = { high: 2, medium: 1, low: 0 };

// ---------- network safety --------------------------------------------------
// The crawler fetches pages from a user-supplied domain, so it must never reach
// internal addresses (localhost, private ranges, cloud metadata, ...). The check runs
// at connection time, so redirects and DNS tricks are covered too.
// DPDP_ALLOW_PRIVATE_HOSTS=1 disables it - for local testing only, never in production.
const ALLOW_PRIVATE_HOSTS = process.env.DPDP_ALLOW_PRIVATE_HOSTS === '1';

// Set DPDP_DEBUG=1 to log every page the crawler requests and why a request failed.
const dpdpLog = (...args) => { if (process.env.DPDP_DEBUG === '1') console.log('[DPDP finder]', ...args); };

const isPrivateIp = (ip) => {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
    return /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  }
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some(Number.isNaN)) return true;
  const [a, b] = p;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
};

const safeLookup = (hostname, options, callback) => {
  dnsLib.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return callback(err);
    if (!ALLOW_PRIVATE_HOSTS && (!addrs.length || addrs.some(a => isPrivateIp(a.address)))) {
      return callback(new Error('blocked non-public address'));
    }
    if (options && options.all) return callback(null, addrs);
    callback(null, addrs[0].address, addrs[0].family);
  });
};

// ---------- small helpers ---------------------------------------------------
const stripWww = (host) => {
  host = (host || '').toLowerCase();
  return host.startsWith('www.') ? host.slice(4) : host;
};
const inSite = (host, bases) => {
  host = stripWww(host);
  for (const b of bases) if (host === b || host.endsWith('.' + b)) return true;
  return false;
};
const urlKey = (url) => url.replace(/\/+$/, '');
// lowercase + collapse non-alphanumerics so "privacy-policy" == "Privacy Policy"
const norm = (s) => ' ' + s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
const keywordWeight = (hayNorm, keywords) => {
  let best = 0;
  for (const [kw, w] of Object.entries(keywords)) {
    const hit = kw.length <= 3 ? hayNorm.includes(` ${kw} `) : hayNorm.includes(kw);
    if (hit && w > best) best = w;
  }
  return best;
};
// "privacy [at] domain [dot] com" -> "privacy@domain.com"
const deobfuscateText = (text) => (text ? text.replace(AT_RE, '@').replace(DOT_RE, '.') : text);
// Cloudflare email protection (data-cfemail / /cdn-cgi/l/email-protection#...)
const decodeCfEmail = (encoded) => {
  try {
    const key = parseInt(encoded.slice(0, 2), 16);
    if (Number.isNaN(key)) return '';
    let out = '';
    for (let i = 2; i < encoded.length; i += 2) {
      const code = parseInt(encoded.slice(i, i + 2), 16);
      if (Number.isNaN(code)) return '';
      out += String.fromCharCode(code ^ key);
    }
    return out;
  } catch (e) {
    return '';
  }
};

// ---------- fetching --------------------------------------------------------
const httpGet = (urlStr, redirectsLeft = 5) =>
  new Promise((resolve) => {
    let u;
    try { u = new URL(urlStr); } catch (e) { return resolve(null); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return resolve(null);
    if (net.isIP(u.hostname.replace(/^\[|\]$/g, ''))) return resolve(null); // no IP-literal targets

    const lib = u.protocol === 'https:' ? https : http;
    let settled = false;
    let timer = null;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };

    const req = lib.request(u, {
      method: 'GET',
      headers: CRAWL_HEADERS,
      timeout: REQUEST_TIMEOUT_MS,
      lookup: safeLookup,
      rejectUnauthorized: false,
      agent: false
    }, (res) => {
      const status = res.statusCode;
      dpdpLog('GET', urlStr, '->', status);
      if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) return finish(null);
        let next;
        try { next = new URL(res.headers.location, u).toString(); } catch (e) { return finish(null); }
        return finish(httpGet(next, redirectsLeft - 1));
      }
      if (status !== 200) {
        res.resume();
        return finish(null);
      }

      const chunks = [];
      let size = 0;
      const build = () => {
        let body = Buffer.concat(chunks);
        const enc = String(res.headers['content-encoding'] || '').toLowerCase();
        try {
          const opts = { maxOutputLength: MAX_PAGE_BYTES };
          if (enc === 'gzip') body = zlib.gunzipSync(body, opts);
          else if (enc === 'deflate') body = zlib.inflateSync(body, opts);
          else if (enc === 'br') body = zlib.brotliDecompressSync(body, opts);
        } catch (e) {
          return null;
        }
        return { body, contentType: String(res.headers['content-type'] || '').toLowerCase(), finalUrl: u.toString() };
      };
      res.on('data', (chunk) => {
        chunks.push(chunk);
        size += chunk.length;
        if (size >= MAX_PAGE_BYTES) {
          finish(build());
          res.destroy();
        }
      });
      res.on('end', () => finish(build()));
      res.on('error', () => finish(null));
    });

    timer = setTimeout(() => { dpdpLog('GET', urlStr, 'timed out'); req.destroy(); finish(null); }, HARD_REQUEST_TIMEOUT_MS);
    req.on('timeout', () => req.destroy());
    req.on('error', (e) => { dpdpLog('GET', urlStr, 'failed:', e.message); finish(null); });
    req.end();
  });

const extractPdfText = async (buffer) => {
  if (!pdfParse) return '';
  try {
    // pdf-parse's bundled pdf.js misreads pooled Node Buffers ("bad XRef entry"),
    // so hand it a standalone copy of the bytes.
    const data = new Uint8Array(buffer.length);
    data.set(buffer);
    const result = await pdfParse(data, { max: MAX_PDF_PAGES });
    return (result && result.text) || '';
  } catch (e) {
    return '';
  }
};

// ---------- DOM helpers (cheerio / domhandler nodes) --------------------------
const isSkippedTag = (node) => node.name === 'script' || node.name === 'style';

// Text of a node with a space between text fragments (so "DPO</h3><p>x" does not become "DPOx")
const getText = (node) => {
  const parts = [];
  const walk = (n) => {
    if (n.type === 'text') parts.push(n.data);
    else if (n.children && !isSkippedTag(n)) n.children.forEach(walk);
  };
  walk(node);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
};

const forEachTextNode = (rootNode, cb) => {
  const stack = [rootNode];
  while (stack.length) {
    const node = stack.pop();
    if (node.type === 'text') {
      cb(node);
    } else if (node.children && !isSkippedTag(node)) {
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
    }
  }
};


const fetchPage = async (urlStr) => {
  const res = await httpGet(urlStr);
  if (!res) return null;

  const isPdf = res.contentType.includes('pdf') || /\.pdf$/i.test(new URL(res.finalUrl).pathname) ||
    res.body.slice(0, 5).toString('latin1') === '%PDF-';
  if (isPdf) {
    const text = await extractPdfText(res.body);
    return text ? { url: res.finalUrl, $: null, text, links: [], isPdf: true } : null;
  }

  if (res.contentType && !res.contentType.includes('html') && !res.contentType.includes('xml')) return null;
  const $ = cheerio.load(res.body.toString('utf8'));
  const links = extractLinks($, res.finalUrl);   // before analysis mutates the DOM
  return { url: res.finalUrl, $, text: '', links, isPdf: false };
};

const pickLinks = (page, keywords, allowedBases, visited, limit) => {
  const scored = [];
  for (const link of page.links) {
    if (visited.has(urlKey(link.url))) continue;
    let parsed;
    try { parsed = new URL(link.url); } catch (e) { continue; }
    const weight = keywordWeight(norm(`${link.text} ${parsed.pathname}`), keywords);
    if (!weight) continue;
    if (/\.pdf$/i.test(parsed.pathname)) {
      // PDFs are only worth parsing for privacy/grievance style documents and may live on a CDN
      if (!PDF_LINK_RE.test(`${link.text} ${parsed.pathname}`)) continue;
    } else if (!inSite(parsed.hostname, allowedBases)) {
      continue;
    }
    scored.push({ score: weight + (link.priority ? 1 : 0), url: link.url });
  }
  scored.sort((a, b) => b.score - a.score);

  const out = [];
  const seen = new Set();
  for (const s of scored) {
    if (seen.has(urlKey(s.url))) continue;
    seen.add(urlKey(s.url));
    out.push(s.url);
    if (out.length >= limit) break;
  }
  return out;
};

// ---------- contact extraction ----------------------------------------------
const appendEmail = ($, el, email) => {
  if (!email || !EMAIL_VALID_RE.test(email) || /[<>"'\s]/.test(email)) return;
  if (getText(el).toLowerCase().includes(email.toLowerCase())) return;
  $(el).append($('<span></span>').text(` ${email} `));
};

// Make Cloudflare-protected, mailto: and "[at]/[dot]" emails visible as plain text.
const revealHiddenEmails = ($) => {
  $('[data-cfemail]').each((_, el) => {
    appendEmail($, el, decodeCfEmail($(el).attr('data-cfemail') || ''));
  });

  $('a[href]').each((_, a) => {
    const href = ($(a).attr('href') || '').trim();
    if (href.includes('email-protection#')) {
      appendEmail($, a, decodeCfEmail(href.split('#')[1] || ''));
    } else if (/^mailto:/i.test(href)) {
      let raw = href.slice(7).split('?')[0];
      try { raw = decodeURIComponent(raw); } catch (e) { /* keep raw */ }
      raw.split(/[;,]/).map(s => s.trim()).filter(s => s.includes('@'))
        .forEach(addr => appendEmail($, a, addr));
    }
  });

  forEachTextNode($.root()[0], (node) => {
    if (/[\[({<]/.test(node.data)) {
      const replaced = deobfuscateText(node.data);
      if (replaced !== node.data) node.data = replaced;
    }
  });
};

// Walk up from a text node (max 5 levels, max MAX_CONTEXT_CHARS) looking for a role keyword
// (DPO / Grievance Officer / ...) in the same paragraph / section / container.
const containerContext = (node) => {
  let cur = node.parent;
  for (let i = 0; i < 5; i++) {
    if (!cur || !cur.name || cur.type === 'root' || cur.name === 'html' || cur.name === 'body') break;
    const text = getText(cur);
    if (text.length > MAX_CONTEXT_CHARS) break;
    if (ROLE_RE.test(text)) return { ctx: text, hasRole: true };
    cur = cur.parent;
  }
  const own = node.parent && node.parent.name ? getText(node.parent) : node.data;
  return { ctx: own.slice(0, MAX_CONTEXT_CHARS), hasRole: false };
};

const scoreEmail = (email, ctx, hasRole, pageBonus, allowedBases) => {
  const at = email.indexOf('@');
  const local = email.slice(0, at);
  const dom = email.slice(at + 1);
  if (IGNORED_TLDS.has(dom.split('.').pop())) return null;
  if (/no-?reply|do-?not-?reply/.test(local)) return null;   // cannot receive a grievance

  const kwLocal = PRIVACY_LOCAL_KEYWORDS.some(k => local.includes(k));
  // same site, or a sibling domain of the same brand (e.g. crawling swiggy.com, email at swiggy.in)
  const sameBrand = [...allowedBases].some(b => {
    const label = b.split('.')[0];
    return label.length >= 4 && dom.split('.').includes(label);
  });
  const sameSite = inSite(dom, allowedBases) || sameBrand;
  if (!(hasRole || kwLocal || sameSite)) return null;        // unrelated third-party address

  let score = pageBonus;
  if (hasRole) {
    score += 4;
    if (INDIA_CONTACT_RE.test(ctx)) score += 1;
  }
  if (kwLocal) score += 3;
  if (sameSite) score += 1;
  return { email, confidence: (hasRole || kwLocal) ? 'high' : 'medium', score };
};

const analyzePage = (page, allowedBases) => {
  const pathname = new URL(page.url).pathname.toLowerCase();
  const hits = [];   // { email, hasRole, ctx }
  let pageText;

  if (page.isPdf) {
    const text = deobfuscateText(page.text);
    pageText = text;
    for (const m of text.matchAll(EMAIL_RE_G)) {
      const window = text.slice(Math.max(0, m.index - 250), m.index + m[0].length + 250);
      hits.push({ email: m[0], hasRole: ROLE_RE.test(window), ctx: window });
    }
  } else {
    const $ = page.$;
    revealHiddenEmails($);
    // hidden tab panels / accordions that are already in the raw DOM are included here
    pageText = getText($.root()[0]);
    forEachTextNode($.root()[0], (node) => {
      if (!node.data.includes('@')) return;
      const emails = node.data.match(EMAIL_RE_G);
      if (!emails) return;
      const { ctx, hasRole } = containerContext(node);
      for (const email of emails) hits.push({ email, hasRole, ctx });
    });
  }

  let pageBonus = 0;
  if (/india|dpdp/.test(pathname)) pageBonus += 2;
  else if (/grievance|dpo|redressal|nodal|data.?protection|privacy/.test(pathname)) pageBonus += 1;
  if (DPDP_RE.test(pageText)) pageBonus += 2;

  const out = [];
  for (const h of hits) {
    const scored = scoreEmail(h.email.toLowerCase(), h.ctx, h.hasRole, pageBonus, allowedBases);
    if (scored) out.push(scored);
  }
  return out;
};

const sourceLabel = (url, primaryHost) => {
  const p = new URL(url);
  const host = p.hostname || '';
  if (primaryHost && host && stripWww(host) !== stripWww(primaryHost)) return `scraped:${host}${p.pathname || '/'}`;
  return `scraped:${p.pathname || '/'}`;
};

const collectContacts = (found, page, allowedBases, primaryHost) => {
  const source = sourceLabel(page.url, primaryHost);
  for (const hit of analyzePage(page, allowedBases)) {
    const cur = found.get(hit.email);
    const better = !cur ||
      CONFIDENCE_RANK[hit.confidence] > CONFIDENCE_RANK[cur.confidence] ||
      (CONFIDENCE_RANK[hit.confidence] === CONFIDENCE_RANK[cur.confidence] && hit.score > cur.score);
    if (better) found.set(hit.email, { ...hit, source });
  }
};

// ---------- crawl -----------------------------------------------------------
// Returns { contacts: [{ email, source, confidence }], channels: [...], pages: [url] }.
const crawlSite = async (domain) => {
  const deadline = Date.now() + CRAWL_DEADLINE_MS;
  const bare = stripWww(domain);
  const startUrls = [`https://${domain}`];
  if (domain === bare) startUrls.push(`https://www.${bare}`);
  startUrls.push(`http://${domain}`);

  // Depth 0: homepage
  let home = null;
  let startUrl = null;
  for (startUrl of startUrls) {
    home = await fetchPage(startUrl);
    if (home) break;
  }
  if (!home) {
    console.warn(`[DPDP finder] ${domain}: homepage could not be fetched (tried ${startUrls.join(', ')}). Set DPDP_DEBUG=1 to see why.`);
    return { contacts: [], channels: [], pages: [] };
  }
  dpdpLog('homepage', home.url, 'links found:', home.links.length,
    '| in footer/nav:', home.links.filter(l => l.priority).length);
  dpdpLog('sample homepage links:', home.links.slice(0, 30)
    .map(l => `${l.priority ? '*' : ''}"${l.text.slice(0, 25)}" ${new URL(l.url).pathname}`).join(' | '));

  const primaryHost = new URL(home.url).hostname;
  const allowedBases = new Set([stripWww(domain), stripWww(primaryHost)]);
  allowedBases.delete('');

  const visited = new Set([urlKey(startUrl), urlKey(home.url)]);
  const found = new Map();
  let pagesFetched = 1;
  collectContacts(found, home, allowedBases, primaryHost);
  let channels = [];
  const pages = [];
  const addChannels = (pg) => {
    channels = mergeChannels(channels, detectRequestChannels(pg.links, { source: sourceLabel(pg.url, primaryHost), allowedBases }));
  };
  addChannels(home);

  // Depth 1..MAX_DEPTH: follow keyword-matching links, bounded by page/time caps
  let frontier = [home];
  for (let depth = 1; depth <= MAX_DEPTH; depth++) {
    const keywords = depth === 1 ? ENTRY_KEYWORDS : SUBPAGE_KEYWORDS;
    const nextFrontier = [];
    for (const page of frontier) {
      let urls = pickLinks(page, keywords, allowedBases, visited, MAX_LINKS_PER_PAGE);
      if (depth === 1 && page === home && urls.length === 0) {
        dpdpLog('no privacy/legal/contact links on the homepage - trying well-known paths');
        const origin = new URL(home.url).origin;
        urls = FALLBACK_PATHS.map(pth => origin + pth).filter(u => !visited.has(urlKey(u)));
      }
      for (const url of urls) {
        if (pagesFetched >= MAX_PAGES || Date.now() > deadline) break;
        visited.add(urlKey(url));
        dpdpLog('depth', depth, 'following', url);
        const sub = await fetchPage(url);
        if (!sub) { dpdpLog('could not use', url); continue; }
        visited.add(urlKey(sub.url));
        pagesFetched++;
        collectContacts(found, sub, allowedBases, primaryHost);
        addChannels(sub);
        if (pages.length < 3 && inSite(new URL(sub.url).hostname, allowedBases)) pages.push(sub.url);
        nextFrontier.push(sub);
      }
    }
    frontier = nextFrontier;
    if (!frontier.length || pagesFetched >= MAX_PAGES || Date.now() > deadline) break;
  }

  const contacts = [...found.values()]
    .sort((a, b) =>
      (CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence]) || (b.score - a.score))
    .map(v => ({ email: v.email, source: v.source, confidence: v.confidence }));
  return { contacts, channels, pages };
};

const crawlForContacts = async (domain) => (await crawlSite(domain)).contacts;

// Full result: emails + request channels (web forms) + privacy pages worth reading.
const findDpdpResult = async (domain) => {
  const empty = { contacts: [], channels: [], pages: [] };
  if (!cheerio) {
    console.warn('[DPDP finder] skipped: "cheerio" is not installed (run npm i cheerio in the backend folder).');
    return empty;
  }
  if (!DOMAIN_RE.test(domain)) {
    console.warn('[DPDP finder] skipped: not a crawlable domain name:', domain);
    return empty;
  }
  const result = await crawlSite(domain);
  const found = result.contacts;
  console.log(`[DPDP finder] ${domain}: ${found.length} candidate(s), ${result.channels.length} request channel(s)` +
    (found.length ? ' ' + JSON.stringify(found) : ' - using the guessed addresses'));
  return result;
};

// Emails only (kept as before: used by the grievance email sender).
const findDpdpContacts = async (domain) => (await findDpdpResult(domain)).contacts;

// Prefer "high" confidence contacts, then "medium"; otherwise the original guesses.
const pickRecipients = (candidates, domain) => {
  const valid = candidates.filter(c => c && typeof c.email === 'string' && EMAIL_VALID_RE.test(c.email));
  const byTier = (level) => valid.filter(c => c.confidence === level).map(c => c.email.toLowerCase());

  let picked = byTier('high');
  if (picked.length === 0) picked = byTier('medium');
  picked = [...new Set(picked)].slice(0, MAX_RECIPIENTS);
  if (picked.length > 0) return picked;

  return [
    `grievance@${domain}`,
    `dpo@${domain}`,
    `privacy@${domain}`,
    `support@${domain}`
  ].filter(email => email && email.includes('@') && !email.startsWith('@'));
};

const findGrievanceRecipients = async (domain) => {
  let candidates = [];
  try {
    candidates = await findDpdpContacts(domain);
  } catch (e) {
    console.error('DPDP contact discovery failed:', e.message);
  }
  return pickRecipients(candidates, domain);
};

// NEW: user-typed text is put into an HTML email, so special characters must be escaped
// (otherwise a user could inject markup / links into mail sent from your account).
const escapeHtml = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// Looks up the right contact and sends the notification email.
// Never throws: a failure here must not affect the saved grievance.
const notifyFiduciary = async ({ grievance, domain, subject, description }) => {
  try {
    const possibleEmails = await findGrievanceRecipients(domain);

    if (possibleEmails.length > 0) {
      await transporter.sendMail({
        from: `"Cookie CMP" <${process.env.EMAIL_USER}>`,
        to: possibleEmails,
        subject: `DPDP Act Grievance: ${String(subject).replace(/[\r\n]+/g, ' ').slice(0, 150)} [${domain}]`,
        html: `
            <h3>Dear Grievance Officer / DPO,</h3>
            <p>A user has raised a grievance against your domain <strong>${escapeHtml(domain)}</strong> through our Consent Management Platform.</p>

            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <p><strong>Description:</strong></p>
            <p>${escapeHtml(description)}</p>

            <p>Please respond as per the timelines prescribed under the DPDP Act, 2023.</p>
            <p><strong>Grievance ID:</strong> ${grievance._id}</p>

            <p>Best regards,<br><strong>Cookie CMP Dashboard</strong></p>
          `
      });
      console.log(`Grievance email sent for domain: ${domain} (to: ${possibleEmails.join(', ')})`);
    }
  } catch (emailError) {
    console.error("Email sending failed (non-blocking):", emailError.message);
    // We still save the grievance even if email fails
  }
};

// NEW: a website name like example.com (no http://, no path)
const CONSENT_DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

// POST /api/consent/record
// NEW way (the extension): { "domain": "example.com", "action": "accept" | "reject" }
//   -> one row per user + website; sending it again updates the row and adds to its history.
// OLD way (kept so nothing breaks): { cookieId, consentType, consentGiven }
const recordConsent = async (req, res) => {
  try {
    const userId = req.user._id;

    if (req.body.domain !== undefined) {
      const domain = String(req.body.domain || '').trim().toLowerCase().replace(/^\./, '');
      const action = String(req.body.action || '').toLowerCase();
      if (!CONSENT_DOMAIN_RE.test(domain)) {
        return res.status(400).json({ message: 'Please send a website name like example.com' });
      }
      if (!['accept', 'reject'].includes(action)) {
        return res.status(400).json({ message: 'action must be "accept" or "reject"' });
      }
      const source = req.body.source === 'manual' ? 'manual' : 'extension';
      const now = new Date();

      const consent = await Consent.findOneAndUpdate(
        { userId, domain },
        {
          $set: { action, consentGiven: action === 'accept', source, timestamp: now },
          $unset: { withdrawnAt: '' },
          $push: { history: { $each: [{ action, at: now }], $slice: -20 } }
        },
        { upsert: true, new: true, runValidators: true }
      );
      return res.json({ success: true, consent });
    }

    // ---- old way ----
    const { cookieId, consentType, consentGiven } = req.body;

    const consent = await Consent.findOneAndUpdate(
      { userId, cookieId },
      { consentType, consentGiven, timestamp: Date.now() },
      { upsert: true, new: true }
    );

    res.json({ success: true, consent });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const withdrawConsent = async (req, res) => {
  try {
    const { consentId } = req.body;
    // CHANGED: match on userId too, so one user cannot withdraw another user's consent.
    const updated = await Consent.findOneAndUpdate(
      { _id: consentId, userId: req.user._id },
      {
        $set: { consentGiven: false, withdrawnAt: new Date(), action: 'withdrawn' },
        $push: { history: { $each: [{ action: 'withdrawn', at: new Date() }], $slice: -20 } }
      },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: "Consent not found" });
    res.json({ success: true, message: "Consent withdrawn" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const fileGrievance = async (req, res) => {
  try {
    let { domain, subject, description } = req.body;

    if (!domain || !subject || !description) {
      return res.status(400).json({ message: "Domain, subject and description are required" });
    }

    // Clean domain (remove leading dot if present)
    domain = domain.replace(/^\./, '').trim().toLowerCase();

    // Basic validation
    if (!domain || !domain.includes('.')) {
      return res.status(400).json({ message: "Please enter a valid domain (e.g. google.com)" });
    }

    // NEW: at most 5 grievances per person per 24 hours, so nobody can use the tool to spam a website.
    const DAILY_LIMIT = 5;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const todayCount = await Grievance.countDocuments({ userId: req.user._id, createdAt: { $gte: since } });
    if (todayCount >= DAILY_LIMIT) {
      return res.status(429).json({
        message: `You can file ${DAILY_LIMIT} grievances per day. Please try again tomorrow.`
      });
    }

    const grievance = await Grievance.create({
      userId: req.user._id,
      domain,
      subject,
      description,
      status: 'notified'
    });

    // Find the DPO / grievance contact and send the notification email in the
    // background (the crawl can take a while). It is non-blocking: the grievance
    // is already saved even if lookup or email fails. Add `await` here if you
    // prefer the response to wait for the email attempt.
    notifyFiduciary({ grievance, domain, subject, description });

    res.status(201).json({
      success: true,
      grievance,
      message: `Grievance filed successfully for ${domain}. Notification attempt made to the website.`
    });

  } catch (error) {
    console.error("fileGrievance error:", error);
    res.status(500).json({ message: error.message });
  }
};

const getConsents = async (req, res) => {
  try {
    const consents = await Consent.find({ userId: req.user._id }).sort({ timestamp: -1 });
    res.json({ success: true, consents });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getGrievances = async (req, res) => {
  try {
    const grievances = await Grievance.find({ userId: req.user._id })
      .sort({ createdAt: -1 });
    res.json({ success: true, grievances });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ADMIN - Update grievance status and/or reply
const updateGrievanceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, fiduciaryReply } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Grievance ID is required" });
    }

    const updateData = {};
    if (status) updateData.status = status;
    if (fiduciaryReply !== undefined) {
      updateData.fiduciaryReply = fiduciaryReply;
      updateData.repliedAt = Date.now();      // CHANGED: only set when a reply is actually saved
    }

    const grievance = await Grievance.findByIdAndUpdate(
      id,
      updateData,
      { new: true }
    );

    if (!grievance) {
      return res.status(404).json({ message: "Grievance not found" });
    }

    res.json({
      success: true,
      message: "Grievance updated successfully",
      grievance
    });
  } catch (error) {
    console.error("Update grievance error:", error);
    res.status(500).json({ message: error.message });
  }
};
// ADMIN ONLY - Get ALL grievances
const getAllGrievances = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "Access denied. Admin only." });
    }

    const grievances = await Grievance.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, grievances });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  recordConsent,
  withdrawConsent,
  fileGrievance,
  getConsents,
  getGrievances,
  updateGrievanceStatus,
  getAllGrievances,
  findDpdpResult,      // NEW: emails + request channels
  findDpdpContacts     // NEW: used by reportController ("Find grievance contact")
};

