// popup.js - the popup window. Three tabs: Privacy report, Cookies (manager), Account.
// All text coming from websites (cookie names, domains, link URLs) is inserted with
// textContent, never innerHTML, so a malicious site cannot inject markup into the popup.
(function () {
  'use strict';

  const R = self.CMAP.rules;
  const A = self.CMAP.auth;
  const $ = (id) => document.getElementById(id);

  // tiny DOM builder: h('div', {class:'x', onclick:fn}, 'text', childNode, ...)
  function h(tag, props) {
    const el = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v === undefined || v === null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    });
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  let currentTab = null;
  let lastReport = null;

  // ------------------------------------------------------------------ tabs
  document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => showTab(btn.dataset.tab)));
  function showTab(name) {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + name));
    if (name === 'cookies' && !$('cookieTableBody').rows.length) loadCookies();
    if (name === 'account') renderAccount();
  }

  // ---------------------------------------------------------------- report
  // CHANGED: observation words instead of verdicts. (The saved status codes pass/warn/fail stay the same.)
  const LABEL = { pass: 'OK', warn: 'Check', fail: 'Concern', info: 'Info', na: 'N/A', unknown: 'Unknown' };
  async function loadReport() {
    const root = $('reportRoot');
    root.className = 'muted';
    root.textContent = 'Scanning this page...';
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    try { $('siteLine').textContent = new URL(tab.url).hostname; } catch (e) { $('siteLine').textContent = ''; }
    let res;
    try { res = await chrome.runtime.sendMessage({ type: 'GET_REPORT', tabId: tab.id }); }
    catch (e) { res = { ok: false, error: e.message }; }
    if (!res || !res.ok) {
      root.textContent = (res && res.error) || 'Could not build a report for this tab.';
      return;
    }
    lastReport = res.report;
    renderReport(res.report);
  }

  function renderReport(r) {
    const root = $('reportRoot');
    root.className = '';
    root.replaceChildren();

    // 1. headline + grade
    root.append(h('div', { class: 'card head' },
      h('div', { class: 'grade g-' + r.grade }, h('div', { class: 'letter', text: r.grade }), h('div', { class: 'score', text: r.score + '/100' })),
      h('div', { class: 'headtext' },
        h('div', { class: 'headline', text: r.headline }),
        h('div', { class: 'muted small', text: 'Indicative transparency score based on what this browser could observe.' }))
    ));
    r.caveats.slice(0, r.partial ? 3 : 2).forEach((c) => root.append(h('div', { class: 'caveat', text: c })));
    // NEW: what you clicked on the cookie banner, and whether the dashboard knows
    if (r.consent.latestAction) {
      const note = r.consent.recorded ? ' (recorded on your dashboard)'
        : r.consent.recordError ? ' (could not record: ' + r.consent.recordError + ')' : ' (not recorded)';
      root.append(h('div', { class: 'muted small', text: 'Your cookie choice on this site: ' + r.consent.latestAction + note }));
    }

    // 2. what is taken
    root.append(h('h2', { text: 'Data this page takes' }));
    if (!r.dataCollected.length) root.append(h('p', { class: 'muted', text: 'Nothing observed.' }));
    const chips = h('div', { class: 'chips' });
    r.dataCollected.forEach((d) => chips.append(
      h('span', { class: 'chip risk' + d.risk, title: d.sources.join('\n'), text: d.label })
    ));
    root.append(chips, h('div', { class: 'muted small', text: 'Hover a label to see where it comes from.' }));

    // 3. who receives it
    root.append(h('h2', { text: 'Who receives it (' + r.thirdParties.length + ')' }));
    if (r.thirdParties.length) {
      const body = h('tbody');
      r.thirdParties.slice(0, 40).forEach((t) => {
        const when = t.afterReject ? 'After you rejected'
          : t.beforeConsent ? (r.consent.action ? 'Before your choice' : 'No choice made yet')
          : t.consentExpected ? 'After your choice' : '-';
        body.append(h('tr', { class: t.beforeConsent || t.afterReject ? 'bad' : '' },
          h('td', { text: t.company ? t.company + ' (' + t.host + ')' : t.host }),
          h('td', { text: t.purposeLabel }),
          h('td', { text: t.requests }),
          h('td', { text: when })
        ));
      });
      root.append(h('div', { class: 'table-wrapper small-table' },
        h('table', null, h('thead', null, h('tr', null, h('th', { text: 'Service' }), h('th', { text: 'Purpose' }), h('th', { text: 'Calls' }), h('th', { text: 'When' }))), body)));
    }

    // 4. DPDP checks
    root.append(h('h2', { text: 'What we observed, against DPDP duties' }));
    root.append(h('div', { class: 'muted small', text: 'These are observations from this one visit, not a legal finding. "Concern" means worth a closer look. Open Details to see the evidence.' }));
    r.checks.forEach((c) => {
      const row = h('div', { class: 'check st-' + c.status },
        h('div', { class: 'ico' }, h('span', { class: 'badge b-' + c.status, text: LABEL[c.status] || '' })),
        h('div', { class: 'ctext' },
          h('div', { class: 'ctitle' }, c.title, h('span', { class: 'sec', text: c.section })),
          h('div', { class: 'cplain', text: c.plain })));
      if (c.details && c.details.length) {
        row.querySelector('.ctext').append(h('details', null, h('summary', { text: 'Details (' + c.details.length + ')' }),
          h('ul', null, ...c.details.slice(0, 15).map((d) => h('li', { text: d })))));
      }
      root.append(row);
    });

    // 5. cookies
    root.append(h('h2', { text: 'Cookies (' + r.cookieStats.total + ')' }));
    root.append(h('p', { class: 'muted', text: r.cookieStats.tracking + ' look like tracking cookies; ' + r.cookieStats.beforeConsent + ' were set before you made a choice.' +
      (r.cookieStats.uncertain ? ' ' + r.cookieStats.uncertain + ' more are only a guess from their name and are not counted.' : '') }));
    if (r.cookies.length) {
      const body = h('tbody');
      r.cookies.slice(0, 60).forEach((c) => body.append(h('tr', { class: c.beforeConsent ? 'bad' : '', title: c.description },
        h('td', { text: c.name }), h('td', { text: c.purposeLabel + (c.guess ? ' (guess)' : '') }),
        h('td', { text: c.firstParty ? 'This site' : 'Third party' }),
        h('td', { text: c.session ? 'Session' : (c.expiresInDays === null ? '-' : c.expiresInDays + ' days') }))));
      root.append(h('details', null, h('summary', { text: 'Show cookie list' }),
        h('div', { class: 'table-wrapper small-table' },
          h('table', null, h('thead', null, h('tr', null, h('th', { text: 'Name' }), h('th', { text: 'Purpose' }), h('th', { text: 'Owner' }), h('th', { text: 'Lasts' }))), body))));
    }

    // 6. actions
    root.append(h('h2', { text: 'Actions' }));
    root.append(h('div', { class: 'controls wrap' },
      h('button', { class: 'btn', onclick: loadReport, text: 'Rescan' }),
      h('button', { class: 'btn', onclick: onSaveReport, text: 'Save to dashboard' }),
      r.consent.latestAction && !r.consent.recorded
        ? h('button', { class: 'btn', onclick: onRecordConsent, text: 'Record my cookie choice' }) : null,
      h('button', { class: 'btn', onclick: onFindContact, text: 'Find grievance contact' }),
      h('button', { class: 'btn', onclick: onFileGrievance, text: 'File a grievance' }),
      h('button', { class: 'btn', onclick: onExport, text: 'Export JSON' })
    ));
    root.append(h('div', { id: 'actionMsg', class: 'msg' }));
    root.append(h('div', { id: 'contactBox' }));
  }

  function actionMsg(text, bad) {
    const el = $('actionMsg');
    if (!el) return;
    el.textContent = text;
    el.className = 'msg' + (bad ? ' err' : '');
  }

  async function onSaveReport() {
    try {
      const { token } = await A.getSession();
      if (!token) { showTab('account'); $('authMessage').textContent = 'Log in first, then press "Save to dashboard" again.'; return; }
      await A.saveReport(lastReport);
      actionMsg('Saved. Open the Reports page on your dashboard to see it.');
    } catch (e) { actionMsg(e.message, true); }
  }

  // NEW: manual version of the automatic recording (works even if the opt-in is off)
  async function onRecordConsent() {
    try {
      const { token } = await A.getSession();
      if (!token) { showTab('account'); $('authMessage').textContent = 'Log in first, then press "Record my cookie choice" again.'; return; }
      await A.recordConsent(lastReport.site, lastReport.consent.latestAction);
      actionMsg('Recorded: you chose "' + lastReport.consent.latestAction + '" on ' + lastReport.site + '. See the Consent page on your dashboard.');
    } catch (e) { actionMsg(e.message, true); }
  }

  async function onFindContact() {
    const box = $('contactBox');
    box.replaceChildren(h('p', { class: 'muted', text: 'Searching the site for a grievance / DPO email or a request form. This can take up to 40 seconds...' }));
    try {
      const data = await A.findContacts(lastReport.site);
      const contacts = data.contacts || [];
      let channels = data.channels || [];   // older servers do not send this
      let fromBrowser = false;
      if (!channels.length) {
        // The server may be blocked by the site (403). Try again from this browser.
        channels = await browserChannels();
        fromBrowser = channels.length > 0;
      }
      let pages = data.pages || [];
      if (!pages.length) { const n = (lastReport.checks || []).find((c) => c.id === 'notice'); pages = ((n && n.details) || []).filter((u) => /^https:\/\//i.test(u)).slice(0, 3); }
      box.replaceChildren();

      if (contacts.length) {
        box.append(h('p', { text: 'Possible contacts found:' }),
          h('ul', null, ...contacts.map((c) => h('li', { text: c.email + '  (' + c.confidence + ' confidence, ' + c.source + ')' }))));
      }

      if (channels.length) {
        box.append(h('p', { text: contacts.length ? 'Or send your request through the site\'s own form:' : 'No DPO email found, but the site has a request form:' }),
          h('ul', null, ...channels.map((c) => h('li', null,
            h('div', { text: c.label }),
            h('div', { class: 'muted small', text: c.host + '  (' + c.confidence + ' confidence' + (c.provider ? ', ' + c.provider : '') + (fromBrowser ? ', read by your browser' : '') + ')' }),
            h('button', { class: 'btn small', text: 'Open form', onclick: () => openChannel(c.url) })))),
          h('p', { class: 'muted small', text: 'Check the web address before you type any personal details. Nothing is sent from here.' }));
      }

      if (channels.length || contacts.length) {
        box.append(h('p', { class: 'muted small', text: 'The checks above only read this one page. This site-wide search found a way to contact them or make a request, so "Contact & grievance" and "Your rights" may be less bad than they look.' }));
      }

      if (!contacts.length && !channels.length) {
        box.append(h('p', { text: 'No grievance email or request form found automatically. These pages may explain how to contact them:' }));
        if (pages.length) {
          box.append(h('ul', null, ...pages.map((u) => h('li', null,
            h('div', { class: 'muted small', text: u }),
            h('button', { class: 'btn small', text: 'Open page', onclick: () => openChannel(u) })))));
        }
      }
    } catch (e) { box.replaceChildren(h('p', { class: 'msg err', text: e.message })); }
  }

  // Fallback: read the site's privacy pages with THIS browser (the server is often blocked).
  // Only https pages of the same website are fetched, at most 3, each with a 10 second limit.
  async function browserChannels() {
    try {
      if (!root_CMAP().channels) return [];
      const C = root_CMAP().channels;
      const site = String(lastReport.site || '').toLowerCase().replace(/^www\./, '');
      const notice = (lastReport.checks || []).find((c) => c.id === 'notice');
      const urls = ((notice && notice.details) || []).filter((u) => {
        try { const x = new URL(u); return x.protocol === 'https:' && (x.hostname.replace(/^www\./, '') === site || x.hostname.endsWith('.' + site)); }
        catch (e) { return false; }
      }).slice(0, 3);
      let all = [];
      for (const u of urls) {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 10000);
        try {
          const res = await fetch(u, { signal: ctrl.signal, credentials: 'include' });
          const type = res.headers.get('content-type') || '';
          if (!res.ok || !/html/i.test(type)) continue;
          const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
          const found = C.detectRequestChannels(C.linksFromDocument(doc, res.url || u),
            { source: 'your browser:' + new URL(u).pathname, allowedBases: new Set([site]) });
          all = C.mergeChannels(all, found);
        } catch (e) { /* this page could not be read; try the next */ } finally { clearTimeout(t); }
      }
      return all;
    } catch (e) { return []; }
  }
  function root_CMAP() { return self.CMAP || {}; }

  // Only http(s) addresses are opened (the server already filters, this is a second check).
  function openChannel(url) {
    if (!/^https:\/\//i.test(url)) return;
    chrome.tabs.create({ url });
  }

  async function onFileGrievance() {
    const { dashboardUrl } = await A.config();
    chrome.tabs.create({ url: dashboardUrl + '/consent?domain=' + encodeURIComponent(lastReport.site) });
  }

  function onExport() {
    const blob = new Blob([JSON.stringify(lastReport, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'privacy-report-' + lastReport.site + '.json' });
    document.body.append(a);
    a.click();
    a.remove();
  }

  // --------------------------------------------------------------- cookies
  async function loadCookies() {
    const cookies = await chrome.cookies.getAll({});
    const body = $('cookieTableBody');
    body.replaceChildren();
    const frag = document.createDocumentFragment();
    cookies.forEach((c) => {
      const k = R.classifyCookie(c);
      const url = (c.secure ? 'https://' : 'http://') + c.domain.replace(/^\./, '') + c.path;
      const btn = h('button', { class: 'btn small delete-btn', text: 'Delete' });
      btn.dataset.url = url; btn.dataset.name = c.name; btn.dataset.store = c.storeId || '';
      frag.append(h('tr', null,
        h('td', { text: c.domain || 'N/A' }), h('td', { text: c.name || 'N/A' }),
        h('td', { text: R.PURPOSES[k.purpose].label + (k.guess ? ' (guess)' : ''), title: k.description }),
        h('td', { text: c.expirationDate ? new Date(c.expirationDate * 1000).toLocaleDateString() : 'Session' }),
        h('td', null, btn)));
    });
    body.append(frag);
    searchCookies();
  }

  $('cookieTableBody').addEventListener('click', async (e) => {
    const btn = e.target.closest('.delete-btn');
    if (!btn) return;
    await chrome.cookies.remove({ url: btn.dataset.url, name: btn.dataset.name, storeId: btn.dataset.store || undefined });
    btn.closest('tr').remove();
    searchCookies();
  });

  function searchCookies() {
    const q = $('searchInput').value.toLowerCase();
    let visible = 0;
    for (const row of $('cookieTableBody').rows) {
      const match = !q || row.cells[0].textContent.toLowerCase().includes(q) || row.cells[1].textContent.toLowerCase().includes(q);
      row.style.display = match ? '' : 'none';
      if (match) visible++;
    }
    // Deleting "everything shown" is only allowed when the user has typed a filter.
    $('clearFilteredBtn').disabled = !q || visible === 0;
  }
  $('searchInput').addEventListener('input', searchCookies);

  $('clearFilteredBtn').addEventListener('click', async () => {
    const rows = Array.from($('cookieTableBody').rows).filter((r) => r.style.display !== 'none');
    if (!confirm('Delete ' + rows.length + ' cookie(s)? You may be logged out of those sites.')) return;
    for (const row of rows) {
      const btn = row.querySelector('.delete-btn');
      await chrome.cookies.remove({ url: btn.dataset.url, name: btn.dataset.name, storeId: btn.dataset.store || undefined });
      row.remove();
    }
    searchCookies();
  });

  // --------------------------------------------------------------- account
  async function renderAccount() {
    const { token, user } = await A.getSession();
    $('loggedOut').classList.toggle('hidden', !!token);
    $('loggedIn').classList.toggle('hidden', !token);
    $('deleteBox').classList.toggle('hidden', !token);
    $('autoConsent').checked = await A.getAutoConsent();
    if (token && user) $('whoami').textContent = user.email;
    const cfg = await A.config();
    $('backendUrlInput').value = cfg.backendUrl;
    $('dashboardUrlInput').value = cfg.dashboardUrl;
  }

  function authMsg(text, bad) { $('authMessage').textContent = text; $('authMessage').className = 'msg' + (bad ? ' err' : ''); }

  $('loginBtn').addEventListener('click', async () => {
    try { await A.login($('loginEmail').value.trim(), $('loginPassword').value); $('loginPassword').value = ''; authMsg('Logged in.'); renderAccount(); }
    catch (e) { authMsg(e.message, true); }
  });
  $('registerBtn').addEventListener('click', async () => {
    try { await A.register($('loginEmail').value.trim(), $('loginPassword').value, 'User'); $('loginPassword').value = ''; authMsg('Registered and logged in.'); renderAccount(); }
    catch (e) { authMsg(e.message, true); }
  });
  $('logoutBtn').addEventListener('click', async () => { await A.logout(); authMsg('Logged out.'); renderAccount(); });

  // NEW: delete my account (asks for the password again, and one more "are you sure")
  $('deleteBtn').addEventListener('click', async () => {
    const pw = $('deletePassword').value;
    if (!pw) { authMsg('Type your password to confirm.', true); return; }
    if (!confirm('Delete your account and ALL data linked to it? This cannot be undone.')) return;
    try {
      const r = await A.deleteAccount(pw);
      $('deletePassword').value = '';
      authMsg(r.message || 'Account deleted.');
      renderAccount();
    } catch (e) { authMsg(e.message, true); }
  });

  // Sends cookie NAMES, domain, flags and purpose. Never the cookie value.
  $('syncBtn').addEventListener('click', async () => {
    try {
      const cookies = await chrome.cookies.getAll({});
      const safe = cookies.map((c) => {
        const k = R.classifyCookie(c);
        return {
          domain: c.domain, name: c.name, purpose: k.purpose, company: k.company,
          expirationDate: c.expirationDate ? new Date(c.expirationDate * 1000).toISOString() : 'Session',
          secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite
        };
      });
      const r = await A.syncCookies(safe);
      authMsg(r.message || 'Synced.');
    } catch (e) { authMsg(e.message, true); }
  });

  $('autoConsent').addEventListener('change', async () => {
    await A.setAutoConsent($('autoConsent').checked);
    authMsg($('autoConsent').checked ? 'Cookie choices will be recorded on your dashboard.' : 'Cookie choices will no longer be recorded.');
  });

  $('saveCfgBtn').addEventListener('click', async () => {
    await A.setConfig($('backendUrlInput').value.trim(), $('dashboardUrlInput').value.trim());
    authMsg('Addresses saved.');
  });

  // ------------------------------------------------------------------ server status (NEW)
  // The free server sleeps when nobody uses it. We knock on /health as soon as the popup opens,
  // which wakes it, so it is ready by the time you press "Save to dashboard".
  function serverNote(text) {
    const el = $('serverNote');
    el.textContent = text || '';
    el.classList.toggle('hidden', !text);
  }
  A.onSlow(() => serverNote('The server is slow to answer. It may be waking up (this can take about a minute). Please wait...'));

  async function checkServer() {
    const r = await A.ping();
    if (r.ok) serverNote('');
    else if (r.reason === 'slow') serverNote('The server is waking up (about a minute). Reports still work; saving needs the server.');
    else serverNote('Cannot reach the server. Reports still work on your computer; saving and sync need the server.');
  }

  // ------------------------------------------------------------------ boot
  loadReport();
  checkServer();
})();

