// auth.js - everything the popup says to the backend. Plain script (no modules): it adds
// itself to self.CMAP.auth so popup.js can call CMAP.auth.login(...) etc.
(function (root) {
  'use strict';

  const DEFAULTS = { backendUrl: 'https://cmap-k40m.onrender.com/api', dashboardUrl: 'https://my-app-dashboard-nc8j.onrender.com' };

  // Backend / dashboard addresses can be changed in the popup (Account tab) - no code edit needed.
  async function config() {
    const saved = await chrome.storage.local.get(['backendUrl', 'dashboardUrl']);
    return {
      backendUrl: (saved.backendUrl || DEFAULTS.backendUrl).replace(/\/+$/, ''),
      dashboardUrl: (saved.dashboardUrl || DEFAULTS.dashboardUrl).replace(/\/+$/, '')
    };
  }
  async function setConfig(backendUrl, dashboardUrl) {
    await chrome.storage.local.set({ backendUrl: backendUrl || '', dashboardUrl: dashboardUrl || '' });
  }

  async function getSession() {
    const { token, user } = await chrome.storage.local.get(['token', 'user']);
    return { token: token || null, user: user || null };
  }

  // NEW: how long we wait before giving up, and when we tell the person "still waiting".
  const TIMEOUT_MS = 25000;       // normal requests
  const SLOW_AFTER_MS = 4000;     // show "server may be waking up" after this long
  let slowListener = null;        // popup.js sets this with A.onSlow(fn)
  function onSlow(fn) { slowListener = fn; }

  // NEW: turns a failure into a sentence a normal person can act on.
  function friendly(status, data, backendUrl) {
    if (data && data.message) return data.message;
    if (status === 429) return 'Too many requests. Please wait a few minutes and try again.';
    if (status >= 500) return 'The server had a problem (' + status + '). Please try again in a minute.';
    if (status === 404) return 'The server does not know this address. Check the Backend API address in the Account tab (it should end in /api).';
    return 'Request failed (' + status + ').';
  }

  async function request(path, opts) {
    opts = opts || {};
    const { backendUrl } = await config();
    const headers = { 'Content-Type': 'application/json' };
    if (opts.auth !== false) {
      const { token } = await getSession();
      if (!token) throw new Error('Please log in first (Account tab).');
      headers.Authorization = 'Bearer ' + token;
    }
    const controller = new AbortController();
    const timeoutMs = opts.timeoutMs || TIMEOUT_MS;
    const killTimer = setTimeout(() => controller.abort(), timeoutMs);
    const slowTimer = setTimeout(() => { if (slowListener) slowListener(); }, SLOW_AFTER_MS);
    let res;
    try {
      res = await fetch(backendUrl + path, {
        method: opts.method || 'GET', headers: headers, signal: controller.signal,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    } catch (e) {
      if (e && e.name === 'AbortError') {
        throw new Error('The server took too long to answer. If it was asleep it needs about a minute to wake up. Wait a minute and try again.');
      }
      throw new Error('Cannot reach the server at ' + backendUrl + '. Check your internet, or the Backend API address in the Account tab.');
    } finally {
      clearTimeout(killTimer);
      clearTimeout(slowTimer);
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (res.status === 401 && opts.auth !== false) {           // expired / invalid token: log out cleanly
      await chrome.storage.local.remove(['token', 'user']);
      throw new Error('Your login ended. Please log in again (Account tab).');
    }
    if (!res.ok) throw new Error(friendly(res.status, data, backendUrl));
    return data;
  }

  // NEW: wakes the server early and tells us if it is up. Never throws.
  // Returns { ok: true } or { ok: false, reason: 'slow' | 'down' }.
  async function ping() {
    const { backendUrl } = await config();
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(backendUrl + '/health', { signal: controller.signal });
      return res.ok ? { ok: true } : { ok: false, reason: 'down' };
    } catch (e) {
      return { ok: false, reason: e && e.name === 'AbortError' ? 'slow' : 'down' };
    } finally { clearTimeout(t); }
  }

  async function authCall(path, body) {
    const data = await request(path, { method: 'POST', body: body, auth: false });
    await chrome.storage.local.set({ token: data.token, user: data.user });
    return data;
  }

  const login = (email, password) => authCall('/auth/login', { email: email, password: password });
  const register = (email, password, name) => authCall('/auth/register', { email: email, password: password, name: name || '' });
  const logout = () => chrome.storage.local.remove(['token', 'user']);

  // NEW: deletes the account and all data on the server, then logs out here too.
  async function deleteAccount(password) {
    const data = await request('/auth/delete-account', { method: 'POST', body: { password: password } });
    await chrome.storage.local.remove(['token', 'user']);
    return data;
  }

  // Cookie list for the dashboard: names, domains, flags and purpose. NEVER cookie values.
  function syncCookies(cookies) {
    return request('/cookies/sync', { method: 'POST', body: { cookies: cookies } });
  }

  // NEW: only the origin (https://example.com) is sent, never the full page address,
  // because a full address can carry private details after the "?".
  function originOf(url) {
    try { return new URL(url).origin; } catch (e) { return ''; }
  }

  function saveReport(report) {
    return request('/reports', {
      method: 'POST',
      body: {
        domain: report.site, url: originOf(report.url), score: report.score, grade: report.grade,
        dataCategories: report.dataCollected.map((d) => d.label),
        thirdParties: report.thirdParties.slice(0, 100).map((t) => ({
          host: t.host, company: t.company, purpose: t.purpose, requests: t.requests,
          consentExpected: t.consentExpected, beforeConsent: t.beforeConsent
        })),
        checks: report.checks.map((c) => ({ id: c.id, status: c.status, title: c.title, section: c.section })),
        cookieStats: report.cookieStats,
        consentAction: report.consent.action || '',
        bannerSeen: report.consent.bannerSeen
      }
    });
  }

  // NEW: tell the dashboard what the person chose on a website's cookie banner.
  // Sends ONLY the website name (example.com) and "accept" or "reject". Nothing else.
  function recordConsent(domain, action) {
    return request('/consent/record', { method: 'POST', body: { domain: domain, action: action, source: 'extension' } });
  }
  // NEW: opt-in switch. Off by default, because it sends the name of the website you are on.
  async function getAutoConsent() {
    const r = await chrome.storage.local.get('autoRecordConsent');
    return !!r.autoRecordConsent;
  }
  const setAutoConsent = (on) => chrome.storage.local.set({ autoRecordConsent: !!on });

  const findContacts = (domain) => request('/reports/contact/' + encodeURIComponent(domain), { timeoutMs: 70000 });
  const domainSummary = (domain) => request('/reports/domain/' + encodeURIComponent(domain));

  root.CMAP = root.CMAP || {};
  root.CMAP.auth = {
    config, setConfig, getSession, login, register, logout, deleteAccount, recordConsent, getAutoConsent, setAutoConsent, syncCookies, saveReport,
    findContacts, domainSummary, ping, onSlow
  };
})(typeof self !== 'undefined' ? self : globalThis);

