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

  async function request(path, opts) {
    opts = opts || {};
    const { backendUrl } = await config();
    const headers = { 'Content-Type': 'application/json' };
    if (opts.auth !== false) {
      const { token } = await getSession();
      if (!token) throw new Error('Please log in first (Account tab).');
      headers.Authorization = 'Bearer ' + token;
    }
    let res;
    try {
      res = await fetch(backendUrl + path, {
        method: opts.method || 'GET', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined
      });
    } catch (e) {
      throw new Error('Cannot reach the backend at ' + backendUrl + '. Is it running?');
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (res.status === 401 && opts.auth !== false) {           // expired / invalid token: log out cleanly
      await chrome.storage.local.remove(['token', 'user']);
      throw new Error('Session expired. Please log in again.');
    }
    if (!res.ok) throw new Error(data.message || 'Request failed (' + res.status + ')');
    return data;
  }

  async function authCall(path, body) {
    const data = await request(path, { method: 'POST', body: body, auth: false });
    await chrome.storage.local.set({ token: data.token, user: data.user });
    return data;
  }

  const login = (email, password) => authCall('/auth/login', { email: email, password: password });
  const register = (email, password, name) => authCall('/auth/register', { email: email, password: password, name: name || '' });
  const logout = () => chrome.storage.local.remove(['token', 'user']);

  // Cookie list for the dashboard: names, domains, flags and purpose. NEVER cookie values.
  function syncCookies(cookies) {
    return request('/cookies/sync', { method: 'POST', body: { cookies: cookies } });
  }

  function saveReport(report) {
    return request('/reports', {
      method: 'POST',
      body: {
        domain: report.site, url: report.url, score: report.score, grade: report.grade,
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

  const findContacts = (domain) => request('/reports/contact/' + encodeURIComponent(domain));
  const domainSummary = (domain) => request('/reports/domain/' + encodeURIComponent(domain));

  root.CMAP = root.CMAP || {};
  root.CMAP.auth = {
    config, setConfig, getSession, login, register, logout, syncCookies, saveReport, findContacts, domainSummary
  };
})(typeof self !== 'undefined' ? self : globalThis);
