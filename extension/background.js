// background.js - MV3 service worker. It is NOT persistent: Chrome stops it after ~30s idle,
// so everything we learn about a tab is kept in chrome.storage.session (and cached in memory).
// It watches network requests and cookie changes (observe-only) and builds the report on demand.
importScripts('data/trackers.js', 'data/cookie-rules.js', 'rules.js', 'analyzer.js', 'auth.js');   // data files first   // CHANGED: auth.js lets us tell the backend about a cookie choice

const { registrableDomain, classifyHost, PURPOSES } = self.CMAP.rules;

// --------------------------------------------------------------- tab state
const cache = new Map();   // tabId -> Promise<state>   (the promise makes concurrent events share ONE object)
const timers = new Map();
const key = (tabId) => 'tab:' + tabId;

function hostOf(url) {
  try { return new URL(url).hostname; } catch (e) { return ''; }
}

function newState(tabId, url, partial) {
  return {
    tabId: tabId, url: url || '', site: registrableDomain(hostOf(url)), startedAt: Date.now(), partial: !!partial,
    hosts: {}, api: {}, jsCookies: [], storageWrites: [], page: null, fields: [], formActions: [],
    consent: { actions: [] }
  };
}

function getState(tabId, urlHint) {
  if (!cache.has(tabId)) {
    cache.set(tabId, (async () => {
      const got = await chrome.storage.session.get(key(tabId));
      if (got[key(tabId)]) return got[key(tabId)];
      let url = urlHint;
      if (!url) { try { url = (await chrome.tabs.get(tabId)).url; } catch (e) { url = ''; } }
      return newState(tabId, url, true);   // partial: we did not see the navigation start
    })());
  }
  return cache.get(tabId);
}

function saveSoon(tabId) {
  clearTimeout(timers.get(tabId));
  timers.set(tabId, setTimeout(async () => {
    try {
      const s = await cache.get(tabId);
      if (s) await chrome.storage.session.set({ [key(tabId)]: s });
    } catch (e) { /* tab gone */ }
  }, 300));
}

function resetTab(tabId, url) {
  cache.set(tabId, Promise.resolve(newState(tabId, url, false)));
  saveSoon(tabId);
  setBadge(tabId, 0);
}

function setBadge(tabId, n) {
  try {
    chrome.action.setBadgeText({ tabId: tabId, text: n ? String(n) : '' });
    chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: '#b91c1c' });
  } catch (e) { /* ignore */ }
}

function updateBadge(s) {
  let n = 0;
  for (const h of Object.values(s.hosts)) {
    if (!h.third) continue;
    const c = classifyHost(h.host);
    if (c && PURPOSES[c.purpose].consent) n++;
  }
  setBadge(s.tabId, n);
}

// ------------------------------------------------------------- navigation
chrome.webNavigation.onBeforeNavigate.addListener((d) => {
  if (d.frameId === 0 && /^https?:/.test(d.url)) resetTab(d.tabId, d.url);
});

chrome.webNavigation.onCommitted.addListener(async (d) => {
  if (d.frameId !== 0 || !/^https?:/.test(d.url)) return;
  const s = await getState(d.tabId, d.url);
  s.url = d.url;
  s.site = registrableDomain(hostOf(d.url));
  for (const h of Object.values(s.hosts)) h.third = h.domain !== s.site;   // re-check after redirects
  saveSoon(d.tabId);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  cache.delete(tabId);
  clearTimeout(timers.get(tabId));
  chrome.storage.session.remove(key(tabId)).catch(() => {});
});

// --------------------------------------------------------------- requests
const ID_PARAM = /^(uid|user_?id|userid|cid|client_?id|visitor_?id|device_?id|did|idfa|gaid|aaid|anon(ymous)?_?id|fbp|fbc|ga_?id|email|em|ud\[em\]|phone|ph|lat|lon|lng|latitude|longitude|fname|lname|dob)$/i;
const EMAIL_RE = /[^\s@&=\/?]+@[^\s@&=\/?]+\.[a-z]{2,}/i;
const HASH_RE = /^[a-f0-9]{64}$/i;
const PERSONAL_KEY = /e-?mail|phone|mobile|first.?name|last.?name|full.?name|\bdob\b|birth|address|aadhaar|\bpan\b/i;

function inspectUrl(u, h) {
  try {
    for (const [k, v] of u.searchParams) {
      if (ID_PARAM.test(k) && h.idParams.length < 8 && !h.idParams.includes(k.toLowerCase())) h.idParams.push(k.toLowerCase());
      if (EMAIL_RE.test(v)) h.emailInUrl = true;
      if (HASH_RE.test(v) && /^(em|ud\[em\]|email|hem|sha256_email)/i.test(k)) h.hashedId = true;
    }
    if (EMAIL_RE.test(decodeURIComponent(u.pathname))) h.emailInUrl = true;
  } catch (e) { /* ignore malformed */ }
}

function bodyKeys(rb) {
  if (!rb) return [];
  try {
    if (rb.formData) return Object.keys(rb.formData).slice(0, 20);
    const raw = rb.raw && rb.raw[0] && rb.raw[0].bytes;
    if (!raw) return [];
    const text = new TextDecoder().decode(raw.slice(0, 4000)).trim();
    if (text[0] === '{' || text[0] === '[') {
      return Array.from(text.matchAll(/"([a-zA-Z0-9_.\-\[\]]{2,40})"\s*:/g)).map((m) => m[1]).slice(0, 30);
    }
    if (text.includes('=')) return text.split('&').map((p) => decodeURIComponent(p.split('=')[0] || '')).slice(0, 30);
  } catch (e) { /* ignore */ }
  return [];
}

chrome.webRequest.onBeforeRequest.addListener(async (d) => {
  try {
    if (d.tabId < 0) return;
    const u = new URL(d.url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    const s = await getState(d.tabId, d.type === 'main_frame' ? d.url : undefined);
    const host = u.hostname;
    const domain = registrableDomain(host);
    let h = s.hosts[host];
    if (!h) {
      h = s.hosts[host] = {
        host: host, domain: domain, count: 0, types: {}, firstSeen: d.timeStamp, lastSeen: d.timeStamp,
        third: domain !== s.site, idParams: [], emailInUrl: false, hashedId: false, personalInBody: false
      };
    }
    h.count++;
    h.lastSeen = d.timeStamp;
    h.types[d.type] = (h.types[d.type] || 0) + 1;
    if (h.third) {
      inspectUrl(u, h);
      if (d.method === 'POST' && bodyKeys(d.requestBody).some((k) => PERSONAL_KEY.test(k))) h.personalInBody = true;
    }
    updateBadge(s);
    saveSoon(d.tabId);
  } catch (e) { /* ignore */ }
}, { urls: ['http://*/*', 'https://*/*'] }, ['requestBody']);

// ---------------------------------------------------------------- cookies
// Remember when each cookie was FIRST set while the extension was running, so the report can
// tell "set during this visit" from "was already there". Values are never stored.
let cookieLogP = null;
let cookieTimer = null;
function getCookieLog() {
  if (!cookieLogP) cookieLogP = chrome.storage.session.get('cookieLog').then((r) => r.cookieLog || {});
  return cookieLogP;
}
chrome.cookies.onChanged.addListener(async (e) => {
  if (e.removed || e.cause !== 'explicit') return;
  const log = await getCookieLog();
  const k = e.cookie.domain + '|' + e.cookie.name + '|' + e.cookie.path;
  if (!log[k]) log[k] = Date.now();
  const keys = Object.keys(log);
  if (keys.length > 3000) keys.sort((a, b) => log[a] - log[b]).slice(0, 500).forEach((x) => delete log[x]);
  clearTimeout(cookieTimer);
  cookieTimer = setTimeout(() => chrome.storage.session.set({ cookieLog: log }).catch(() => {}), 500);
});

async function relevantCookies(s) {
  const all = await chrome.cookies.getAll({});
  const log = await getCookieLog();
  const domains = new Set([s.site]);
  Object.values(s.hosts).forEach((h) => domains.add(h.domain));
  return all
    .filter((c) => domains.has(registrableDomain(c.domain.replace(/^\./, ''))))
    .map((c) => ({                                   // NOTE: no cookie value is copied
      name: c.name, domain: c.domain, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite,
      session: c.session, expirationDate: c.expirationDate || null,
      firstSeen: log[c.domain + '|' + c.name + '|' + c.path] || null
    }));
}

// --------------------------------------------------------------- messages
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function handle(msg, sender) {
  switch (msg.type) {
    case 'PAGE_EVENT': {
      if (!sender.tab) return {};
      const s = await getState(sender.tab.id);
      if (msg.api === 'js-cookie') {
        if (s.jsCookies.length < 100 && !s.jsCookies.includes(msg.detail.name)) s.jsCookies.push(msg.detail.name);
      } else if (msg.api === 'storage') {
        const k = msg.detail.area + ':' + msg.detail.key;
        if (s.storageWrites.length < 100 && !s.storageWrites.includes(k)) s.storageWrites.push(k);
      } else {
        const a = s.api[msg.api] || (s.api[msg.api] = { count: 0, first: msg.t, audio: false, video: false, small: 0 });
        a.count++;
        if (msg.api === 'media') { a.audio = a.audio || !!msg.detail.audio; a.video = a.video || !!msg.detail.video; }
        if (msg.api === 'canvas' && msg.detail.w * msg.detail.h > 0 && msg.detail.w <= 500 && msg.detail.h <= 200) a.small++;
      }
      saveSoon(sender.tab.id);
      return {};
    }
    case 'PAGE_SNAPSHOT': {
      if (!sender.tab) return {};
      const s = await getState(sender.tab.id);
      const snap = msg.snapshot || {};
      const mergeFields = (list) => {
        const byId = new Map(s.fields.map((f) => [f.id, f]));
        (list || []).forEach((f) => { const c = byId.get(f.id); if (c) c.count += f.count; else byId.set(f.id, { ...f }); });
        s.fields = Array.from(byId.values());
      };
      if (snap.top) {
        s.fields = [];                       // top frame re-scan replaces the previous result
        s.formActions = [];
        s.page = {
          https: snap.https, storage: snap.storage || { local: [], session: [] }, banner: snap.banner || { seen: false },
          notice: snap.notice || { privacy: [], grievance: [], rights: [], withdraw: [] },
          contacts: snap.contacts || [], childrenWording: !!snap.childrenWording
        };
      }
      mergeFields(snap.fields);
      (snap.formActions || []).forEach((f) => {
        if (!s.formActions.some((x) => x.host === f.host && x.secure === f.secure)) s.formActions.push(f);
      });
      saveSoon(sender.tab.id);
      return {};
    }
    case 'CONSENT_ACTION': {
      if (!sender.tab) return {};
      const s = await getState(sender.tab.id);
      if (s.consent.actions.length < 10) s.consent.actions.push({ action: msg.action, at: msg.t });
      s.consent.latest = { action: msg.action, at: msg.t };
      s.consent.recorded = null;          // the newest choice is not on the dashboard yet
      s.consent.recordError = '';
      saveSoon(sender.tab.id);

      // NEW: if the person turned on "record my cookie choices" AND is logged in, tell the backend.
      // Only the website name and accept/reject are sent. Nothing is sent otherwise.
      try {
        const A = self.CMAP.auth;
        const { token } = await A.getSession();
        if (token && (await A.getAutoConsent()) && s.site) {
          await A.recordConsent(s.site, msg.action);
          s.consent.recorded = { action: msg.action, at: Date.now() };
        }
      } catch (e) {
        s.consent.recordError = String((e && e.message) || e);   // shown in the popup; the button there can retry
      }
      saveSoon(sender.tab.id);
      return {};
    }
    case 'GET_REPORT': {
      const tab = await chrome.tabs.get(msg.tabId);
      if (!tab.url || !/^https?:/.test(tab.url)) return { ok: false, error: 'Open a normal website (http/https) to see its report.' };
      try { await chrome.tabs.sendMessage(msg.tabId, { type: 'RESCAN' }); } catch (e) { /* no content script (e.g. tab opened before install) */ }
      await sleep(400);                      // let the fresh PAGE_SNAPSHOT arrive
      const s = await getState(msg.tabId, tab.url);
      const cookies = await relevantCookies(s);
      return { ok: true, report: self.CMAP.buildReport(s, cookies, Date.now()) };
    }
    default:
      return { ok: false, error: 'Unknown message type' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handle(msg, sender).then(sendResponse).catch((e) => sendResponse({ ok: false, error: String(e && e.message || e) }));
  return true;   // async response
});

