// content.js - runs in the page's isolated world on every http(s) page and frame.
// Jobs: (1) relay hook.js events, (2) read the page's forms, storage, consent banner and
// privacy-related links, (3) notice when the user clicks Accept / Reject on a banner.
// It reads names and structure only - never what the user typed.
(function () {
  'use strict';
  if (window.__cmapContent) return;
  window.__cmapContent = true;

  const R = self.CMAP && self.CMAP.rules;
  if (!R) return;
  const IS_TOP = window.top === window;

  function send(msg) {
    try {
      const p = chrome.runtime.sendMessage(msg);
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* extension reloaded - ignore */ }
  }

  // ---------------------------------------------------------- hook.js relay
  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const d = e.data;
    if (!d || d.source !== '__CMAP_EVENT__') return;
    send({ type: 'PAGE_EVENT', api: String(d.api), detail: d.detail || {}, t: Number(d.t) || Date.now() });
  });

  // ------------------------------------------------------------- utilities
  const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n || 80);

  function visible(el) {
    try {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 20 && r.height > 20 && cs.visibility !== 'hidden' && cs.display !== 'none';
    } catch (e) { return false; }
  }

  function labelFor(el) {
    let t = '';
    try {
      if (el.id) {
        const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
        if (l) t += ' ' + l.textContent;
      }
      const p = el.closest('label');
      if (p) t += ' ' + p.textContent;
    } catch (e) { /* ignore */ }
    return clean(t, 120);
  }

  const textOf = (el) => (el && (el.innerText || el.textContent)) || '';
  const buttonText = (b) => clean(textOf(b) || b.value || b.getAttribute('aria-label') || '', 60).toLowerCase();
  const pageText = () => textOf(document.body).slice(0, 300000);

  // ---------------------------------------------------------------- forms
  function classifyInput(el) {
    const type = (el.getAttribute('type') || (el.tagName === 'TEXTAREA' ? 'textarea' : 'text')).toLowerCase();
    if (['hidden', 'submit', 'button', 'checkbox', 'radio', 'image', 'reset', 'search'].includes(type)) return null;
    return R.classifyField({
      type: type, name: el.name, id: el.id, placeholder: el.placeholder,
      autocomplete: el.getAttribute('autocomplete'), ariaLabel: el.getAttribute('aria-label'), labelText: labelFor(el)
    });
  }

  function scanFields() {
    const found = new Map();
    document.querySelectorAll('input, textarea, select').forEach((el) => {
      const rule = classifyInput(el);
      if (!rule) return;
      const cur = found.get(rule.id);
      found.set(rule.id, { id: rule.id, cat: rule.cat, label: rule.label, count: (cur ? cur.count : 0) + 1 });
    });
    return Array.from(found.values());
  }

  function scanFormActions() {
    const out = new Map();
    document.querySelectorAll('form[action]').forEach((f) => {
      try {
        const u = new URL(f.action, location.href);
        let personal = false;
        f.querySelectorAll('input, textarea, select').forEach((el) => { if (!personal && classifyInput(el)) personal = true; });
        const key = u.hostname + '|' + u.protocol;
        const cur = out.get(key);
        out.set(key, { host: u.hostname, secure: u.protocol === 'https:', personal: personal || (cur && cur.personal) || false });
      } catch (e) { /* ignore */ }
    });
    return Array.from(out.values());
  }

  // -------------------------------------------------------------- storage
  function storageKeys(area) {
    try { return Object.keys(area).slice(0, 60); } catch (e) { return []; }
  }

  // ------------------------------------------------------- consent banner
  let lastBanner = null;

  function findBanner() {
    for (const sel of R.CONSENT.bannerSelectors) {
      let nodes;
      try { nodes = document.querySelectorAll(sel); } catch (e) { continue; }
      for (const n of nodes) {
        if (!visible(n)) continue;
        if (n.querySelector('button, a, [role="button"], input[type="button"]') && textOf(n).length < 3000) return n;
      }
    }
    return null;
  }

  function scanBanner() {
    const el = findBanner();
    if (!el) return { seen: false };
    lastBanner = el;
    const texts = Array.from(el.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]'))
      .map(buttonText).filter((t) => t && t.length <= 40);
    const rejectFirst = texts.some((t) => R.CONSENT.reject.test(t));
    const accept = texts.some((t) => !R.CONSENT.reject.test(t) && R.CONSENT.accept.test(t));
    const manage = texts.some((t) => R.CONSENT.manage.test(t));
    return { seen: true, rejectAvailable: rejectFirst, acceptAvailable: accept, manageAvailable: manage, buttons: texts.slice(0, 8) };
  }

  if (IS_TOP) {
    document.addEventListener('click', (ev) => {
      const b = ev.target && ev.target.closest
        ? ev.target.closest('button, a, [role="button"], input[type="button"], input[type="submit"]') : null;
      if (!b) return;
      const text = buttonText(b);
      if (!text || text.length > 40) return;
      if (!lastBanner) scanBanner();      // NEW: the banner may have appeared after the last scan
      const inBanner = !!(lastBanner && lastBanner.contains(b));
      if (R.CONSENT.reject.test(text) && (inBanner || lastBanner)) {
        send({ type: 'CONSENT_ACTION', action: 'reject', t: Date.now() });
      } else if (R.CONSENT.accept.test(text) && inBanner) {
        send({ type: 'CONSENT_ACTION', action: 'accept', t: Date.now() });
      }
    }, true);
  }

  // --------------------------------------------- notice / rights / contacts
  function scanNotice() {
    const notice = { privacy: [], grievance: [], rights: [], withdraw: [] };
    const push = (key, value) => {
      if (notice[key].length < 3 && !notice[key].includes(value)) notice[key].push(value);
    };
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').trim();
      const text = clean((a.textContent || '') + ' ' + (a.title || '') + ' ' + (a.getAttribute('aria-label') || ''), 100);
      let link;
      let hay = text;
      if (!href || href.startsWith('#') || /^javascript:/i.test(href)) {
        link = '"' + clean(a.textContent, 40) + '" (opens on this page)';   // e.g. a "Cookie settings" pop-up
      } else {
        let u;
        try { u = new URL(href, location.href); } catch (e) { return; }
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
        link = u.origin + u.pathname;
        hay = text + ' ' + u.pathname;
      }
      for (const key of Object.keys(notice)) if (R.NOTICE[key].test(hay)) push(key, link);
    });
    // "Cookie settings" is very often a <button>, not a link
    document.querySelectorAll('button, [role="button"]').forEach((b) => {
      const t = clean(textOf(b), 40);
      if (t && R.NOTICE.withdraw.test(t)) push('withdraw', '"' + t + '" (button)');
    });
    return notice;
  }

  function scanContacts() {
    const out = [];
    try {
      const text = pageText();
      const re = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      let m;
      while ((m = re.exec(text)) && out.length < 3) {
        const around = text.slice(Math.max(0, m.index - 150), m.index + m[0].length + 150);
        if (R.NOTICE.role.test(around) && !out.includes(m[0].toLowerCase())) out.push(m[0].toLowerCase());
      }
    } catch (e) { /* ignore */ }
    return out;
  }

  function childrenWording(fields) {
    if (!fields.some((f) => f.cat === 'dob')) return false;
    try { return R.NOTICE.children.test(pageText()); }
    catch (e) { return false; }
  }

  // ------------------------------------------------------------- snapshot
  function snapshot() {
    const fields = scanFields();
    const snap = {
      top: IS_TOP, url: location.origin + location.pathname, https: location.protocol === 'https:',
      fields: fields, formActions: scanFormActions()
    };
    if (IS_TOP) {
      snap.storage = { local: storageKeys(window.localStorage), session: storageKeys(window.sessionStorage) };
      snap.banner = scanBanner();
      snap.notice = scanNotice();
      snap.contacts = scanContacts();
      snap.childrenWording = childrenWording(fields);
    }
    return snap;
  }

  function report() { send({ type: 'PAGE_SNAPSHOT', snapshot: snapshot() }); }

  // Scan after load, again after late-rendered banners/forms, and on big DOM changes (max 8 times).
  let reruns = 0;
  let timer = null;
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(() => { report(); }, delay);
  }
  function start() {
    schedule(800);
    setTimeout(report, 3500);
    try {
      new MutationObserver(() => { if (reruns++ < 8) schedule(2000); })
        .observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) { /* ignore */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  // Popup asks for a fresh scan right before building a report.
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'RESCAN') { report(); sendResponse({ ok: true }); }
  });
})();

