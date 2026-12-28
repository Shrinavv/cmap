// analyzer.js - turns what the extension OBSERVED on a tab into a plain-language report.
// Pure function (no chrome.* calls) so it is easy to test: buildReport(state, cookies, now).
// Loaded by the service worker with importScripts('rules.js', 'analyzer.js').
(function (root) {
  'use strict';
  // In the browser, rules.js was loaded first and put itself on CMAP. In Node, load it ourselves.
  const R = (root.CMAP && root.CMAP.rules) || require('./rules.js');
  const DAY = 86400000;

  // Core DPDP notice/consent duties start applying about 18 months after the Rules (Nov 2025).
  const CORE_DUTIES_FROM = Date.UTC(2027, 4, 13);

  const SECTION = {
    notice: 'DPDP Act s.5 (notice)',
    consent: 'DPDP Act s.6 (consent)',
    choice: 'DPDP Act s.6(1) (free, specific, unambiguous consent)',
    withdraw: 'DPDP Act s.6(4) (withdraw as easily as you gave)',
    grievance: 'DPDP Act s.8(9)-(10), s.13 (contact & grievance)',
    rights: 'DPDP Act s.11-12 (access, correction, erasure)',
    children: 'DPDP Act s.9 (children)',
    security: 'DPDP Act s.8(5) (reasonable security)',
    leak: 'DPDP Act s.6 & s.8(5) (sharing personal data)',
    device: 'Information only',
    fingerprint: 'DPDP Act s.5-6 (hidden tracking)',
    sharing: 'Information only'
  };

  // CHANGED: how sure are we? "observed" = we saw it happen. "guessed" = only the name matched a list.
  const METHOD = {
    version: 2,
    basis: 'Observed in this browser during one visit. Not a legal finding.',
    doc: 'docs/methodology.md'
  };

  // NEW: "0.4 s" / "12 s" text for evidence lines.
  function secs(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return null;
    return ms < 10000 ? (ms / 1000).toFixed(1) + ' s' : Math.round(ms / 1000) + ' s';
  }

  function check(id, status, title, plain, details) {
    return { id: id, status: status, title: title, section: SECTION[id] || '', plain: plain, details: details || [] };
  }

  function buildReport(s, cookies, now) {
    now = now || Date.now();
    const PUR = R.PURPOSES;
    const firstAction = s.consent && s.consent.actions && s.consent.actions.length ? s.consent.actions[0] : null;
    const cutoff = firstAction ? firstAction.at : Infinity;
    const page = s.page || null;
    const bannerSeen = !!(page && page.banner && page.banner.seen);

    // ---------------------------------------------------- third parties
    const thirdParties = Object.values(s.hosts || {}).filter((h) => h.third).map((h) => {
      const c = R.classifyHost(h.host);
      const purpose = c ? c.purpose : 'unknown';
      const consentExpected = PUR[purpose].consent;
      const before = consentExpected && h.firstSeen < cutoff;
      const afterReject = consentExpected && !!firstAction && firstAction.action === 'reject' && h.lastSeen > firstAction.at;
      // NEW: evidence - how long after the page started did we first see this request?
      const firstAfterMs = s.startedAt ? h.firstSeen - s.startedAt : null;
      return {
        firstAfterMs: firstAfterMs,
        evidence: (secs(firstAfterMs) ? 'first request ' + secs(firstAfterMs) + ' after page start, ' : '') + h.count + ' request(s)',
        host: h.host, company: c ? c.company : '', purpose: purpose, purposeLabel: PUR[purpose].label,
        requests: h.count, consentExpected: consentExpected, beforeConsent: before, afterReject: afterReject,
        idParams: h.idParams || [], emailInUrl: !!h.emailInUrl, hashedId: !!h.hashedId, personalInBody: !!h.personalInBody
      };
    }).sort((a, b) => (b.consentExpected - a.consentExpected) || (b.beforeConsent - a.beforeConsent) || (b.requests - a.requests));

    // ----------------------------------------------------------- cookies
    const cookieRows = (cookies || []).map((c) => {
      const k = R.classifyCookie(c);
      const consentExpected = PUR[k.purpose].consent;
      const createdThisVisit = !!(c.firstSeen && c.firstSeen >= (s.startedAt || 0) - 2000);
      const days = c.session || !c.expirationDate ? null : Math.round((c.expirationDate * 1000 - now) / DAY);
      return {
        name: c.name, domain: c.domain, purpose: k.purpose, purposeLabel: PUR[k.purpose].label,
        company: k.company, description: k.description, guess: k.guess,
        firstParty: R.registrableDomain(String(c.domain).replace(/^\./, '')) === s.site,
        session: !!c.session, expiresInDays: days, consentExpected: consentExpected,
        createdThisVisit: createdThisVisit,
        beforeConsent: createdThisVisit && consentExpected && c.firstSeen < cutoff
      };
    }).sort((a, b) => (b.consentExpected - a.consentExpected) || a.name.localeCompare(b.name));

    // --------------------------------------------------- what is collected
    const collected = new Map();   // dataId -> Set(source)
    const add = (id, source) => {
      if (!R.DATA[id]) return;
      if (!collected.has(id)) collected.set(id, new Set());
      collected.get(id).add(source);
    };
    const fields = (s.fields || []);
    fields.forEach((f) => add(f.cat, 'A "' + f.label + '" field on this page'));
    thirdParties.forEach((t) => {
      if (t.purpose === 'unknown' && !t.idParams.length) { add('ip', t.host); return; }
      PUR[t.purpose].data.forEach((d) => add(d, (t.company || t.host) + ' (' + t.purposeLabel + ')'));
    });
    cookieRows.filter((c) => c.consentExpected).forEach((c) => {
      PUR[c.purpose].data.forEach((d) => add(d, 'cookie ' + c.name));
    });
    const api = s.api || {};
    if (api.geolocation) add('precise_location', 'The page asked for your location');
    if (api.media) add('camera_mic', 'The page asked for ' + [api.media.video ? 'camera' : '', api.media.audio ? 'microphone' : ''].filter(Boolean).join(' + '));
    if (api.screen) add('camera_mic', 'The page asked to capture your screen');
    if (api.clipboard) add('clipboard', 'The page tried to read your clipboard');
    if (thirdParties.length) add('ip', thirdParties.length + ' outside servers see your IP address');

    const dataCollected = Array.from(collected.entries()).map(([id, src]) => ({
      id: id, label: R.DATA[id].label, risk: R.DATA[id].risk, sources: Array.from(src).slice(0, 6)
    })).sort((a, b) => b.risk - a.risk || a.label.localeCompare(b.label));

    // ------------------------------------------------------------ checks
    const trackers = thirdParties.filter((t) => t.consentExpected);
    // CHANGED: a cookie whose purpose was only GUESSED from its name is never used for a "concern".
    // It is listed as "possible" instead (see docs/methodology.md).
    const trackerCookies = cookieRows.filter((c) => c.consentExpected && c.createdThisVisit && !c.guess);
    const guessedCookies = cookieRows.filter((c) => c.consentExpected && c.createdThisVisit && c.guess);
    const anyTracking = trackers.length > 0 || trackerCookies.length > 0;
    const anyCollect = anyTracking || fields.length > 0 || thirdParties.length > 0;
    const checks = [];

    // 1 notice
    if (!page) {
      checks.push(check('notice', 'unknown', 'Privacy notice', 'The page has not been read yet. Reload the page and reopen this popup.'));
    } else if (page.notice && page.notice.privacy.length) {
      checks.push(check('notice', 'pass', 'Privacy notice', 'A privacy policy link is on the page. We cannot judge what it says; read it for the data list and purposes.', page.notice.privacy));
    } else if (anyCollect) {
      checks.push(check('notice', 'warn', 'Privacy notice', 'This site collects data but we found no privacy policy link on this page. It may be on another page.'));
    } else {
      checks.push(check('notice', 'na', 'Privacy notice', 'Nothing collected, so nothing to check.'));
    }

    // 2 consent before tracking
    if (!anyTracking) {
      checks.push(check('consent', 'pass', 'Consent before tracking', 'We saw no analytics, advertising or recording trackers.'));
    } else {
      const bad = trackers.filter((t) => t.beforeConsent || t.afterReject);
      const badCookies = trackerCookies.filter((c) => c.beforeConsent);
      const details = bad.map((t) => (t.company || t.host) + ' - ' + t.purposeLabel + ' (' + t.evidence + ')' + (t.afterReject ? ' - requests continued after you rejected' : ''))
        .concat(badCookies.map((c) => 'Cookie ' + c.name + ' - ' + c.purposeLabel + ' (set before any choice)'))
        .concat(guessedCookies.filter((c) => c.beforeConsent).map((c) => 'Possible: cookie ' + c.name + ' looks like ' + c.purposeLabel + ' from its name only (not confirmed)'));
      if (!firstAction) {
        checks.push(check('consent', 'fail', 'Consent before tracking',
          'We saw ' + trackers.length + ' tracking-type service(s) contacted before any cookie choice was made' +
          (bannerSeen ? '.' : ', and we found no consent banner.'), details));
      } else if (details.length) {
        checks.push(check('consent', 'fail', 'Consent before tracking',
          'We saw tracking-type requests before your choice, or after you rejected.', details));
      } else {
        checks.push(check('consent', 'pass', 'Consent before tracking',
          'Trackers only started after you chose "' + firstAction.action + '".'));
      }
    }

    // 3 quality of the choice
    if (bannerSeen) {
      const b = page.banner;
      if (b.rejectAvailable) checks.push(check('choice', 'pass', 'A real choice', 'The banner offers a reject option as well as accept.', b.buttons));
      else checks.push(check('choice', 'warn', 'A real choice', 'You can accept in one click, but we did not see a reject option on the first screen.', b.buttons));
    } else if (anyTracking) {
      checks.push(check('choice', 'fail', 'A real choice', 'We saw tracking-type activity but found no consent banner or choice on this page.'));
    } else {
      checks.push(check('choice', 'na', 'A real choice', 'No tracking seen, so no choice was needed.'));
    }

    // 4 withdraw
    if (anyTracking || bannerSeen) {
      const w = page && page.notice ? page.notice.withdraw : [];
      checks.push(w.length
        ? check('withdraw', 'pass', 'Withdrawing consent', 'A cookie / consent settings link is on the page.', w)
        : check('withdraw', 'warn', 'Withdrawing consent', 'We found no "cookie settings" or "withdraw consent" link. Withdrawing must be as easy as agreeing.'));
    } else {
      checks.push(check('withdraw', 'na', 'Withdrawing consent', 'No consent-based tracking seen.'));
    }

    // 5 grievance / DPO contact
    const g = page && page.notice ? page.notice.grievance : [];
    const contacts = page && page.contacts ? page.contacts : [];
    if (g.length || contacts.length) {
      checks.push(check('grievance', 'pass', 'Contact & grievance', 'A grievance / DPO link or contact was found.', g.concat(contacts)));
    } else if (anyCollect) {
      checks.push(check('grievance', 'warn', 'Contact & grievance', 'No Data Protection Officer or grievance contact on this page. Use "Find grievance contact" below to search the site.'));
    } else {
      checks.push(check('grievance', 'na', 'Contact & grievance', 'Nothing collected.'));
    }

    // 6 rights
    const rights = page && page.notice ? page.notice.rights : [];
    if (rights.length) checks.push(check('rights', 'pass', 'Your rights', 'A link about your data rights (access / delete) was found.', rights));
    else if (anyCollect) checks.push(check('rights', 'warn', 'Your rights', 'We found no link to access, correct or delete your data.'));
    else checks.push(check('rights', 'na', 'Your rights', 'Nothing collected.'));

    // 7 children
    if (fields.some((f) => f.cat === 'dob')) {
      checks.push(page && page.childrenWording
        ? check('children', 'pass', 'Children', 'The page asks for age / date of birth and mentions parents, guardians or minors.')
        : check('children', 'warn', 'Children', 'The page asks for age / date of birth but we saw no mention of parental consent. Under-18s need verifiable parental consent, and tracking children is barred.'));
    } else {
      checks.push(check('children', 'na', 'Children', 'No age or date-of-birth field seen.'));
    }

    // 8 transport security
    const riskyField = fields.some((f) => R.DATA[f.cat] && R.DATA[f.cat].risk >= 2);
    const insecureForms = (s.formActions || []).filter((f) => !f.secure && f.personal);
    if ((page && !page.https && riskyField) || insecureForms.length) {
      checks.push(check('security', 'fail', 'Secure connection',
        'Personal fields are on an unencrypted (http) page or are sent to an http address.', insecureForms.map((f) => f.host)));
    } else if (page && !page.https) {
      checks.push(check('security', 'warn', 'Secure connection', 'This page is not served over https.'));
    } else {
      checks.push(check('security', 'pass', 'Secure connection', 'Page and its forms use https.'));
    }

    // 9 identifiers leaking to third parties
    const leaks = thirdParties.filter((t) => t.emailInUrl || t.personalInBody);
    const hashed = thirdParties.filter((t) => t.hashedId && !(t.emailInUrl || t.personalInBody));
    const postedAway = (s.formActions || []).filter((f) => f.personal && f.host && R.registrableDomain(f.host) !== s.site);
    if (leaks.length || postedAway.length) {
      checks.push(check('leak', 'fail', 'Personal data sent to others',
        'Personal details appear to be sent to outside companies.',
        leaks.map((t) => (t.company || t.host) + (t.emailInUrl ? ' (email address in the request URL)' : ' (personal field names in the request)'))
          .concat(postedAway.map((f) => 'A form on this page posts personal fields to ' + f.host))));
    } else if (hashed.length) {
      checks.push(check('leak', 'warn', 'Personal data sent to others',
        'Hashed identifiers (for example a hashed email) are sent to ad or analytics companies.', hashed.map((t) => t.company || t.host)));
    } else {
      checks.push(check('leak', 'pass', 'Personal data sent to others', 'No obvious personal details were sent to third parties.'));
    }

    // 10 device access (information)
    const access = [];
    if (api.geolocation) access.push('Location (' + api.geolocation.count + ' request(s))');
    if (api.media) access.push('Camera / microphone');
    if (api.screen) access.push('Screen capture');
    if (api.clipboard) access.push('Clipboard read');
    if (api.notification) access.push('Notification permission');
    if (access.length) checks.push(check('device', 'info', 'Device access requested', 'This page used browser features that can reveal personal data.', access));

    // 11 fingerprinting
    if (api.canvas && api.canvas.small > 0) {
      checks.push(check('fingerprint', 'warn', 'Possible device fingerprinting',
        'The page reads back small canvas images, a common way to recognise a device without cookies. It can also be harmless.',
        [api.canvas.small + ' canvas read(s)']));
    }

    // 12 sharing summary (information)
    const unknown = thirdParties.filter((t) => t.purpose === 'unknown');
    checks.push(check('sharing', 'info', 'Third parties contacted',
      thirdParties.length + ' outside service(s) contacted, ' + trackers.length + ' of them tracking-type, ' + unknown.length + ' we could not classify.'));

    // ------------------------------------------------------------- score
    const fails = checks.filter((c) => c.status === 'fail').length;
    const warns = checks.filter((c) => c.status === 'warn').length;
    const score = Math.max(0, 100 - fails * 18 - warns * 7);
    const grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : score >= 30 ? 'D' : 'E';

    const beforeCount = trackers.filter((t) => t.beforeConsent).length;
    const headline = thirdParties.length
      ? thirdParties.length + ' outside service(s) receive data from this page' +
        (trackers.length ? '; ' + trackers.length + ' are tracking-type' : '') +
        (beforeCount ? ', and ' + beforeCount + ' started before you made a choice.' : '.')
      : 'No outside services were contacted by this page.';

    const caveats = [];
    if (s.partial) caveats.push('The extension started watching after this page began loading. Reload the page for a complete picture.');
    if (now < CORE_DUTIES_FROM) caveats.push('The DPDP Act\'s core notice and consent duties apply from about May 2027. This report shows readiness, not a legal finding.');
    if (guessedCookies.length) caveats.push(guessedCookies.length + ' cookie(s) were classified only by their name, so they were not used for any concern or the score. See docs/methodology.md.');
    if (s.startedAt && now - s.startedAt < 8000) caveats.push('The page was opened less than 8 seconds ago. Some trackers load later, so wait a little and press Rescan.');
    caveats.push('Server-side processing, data sent from the website\'s own servers and anything in the privacy policy text cannot be seen from the browser.');

    return {
      site: s.site, url: s.url, generatedAt: now, partial: !!s.partial,
      score: score, grade: grade, headline: headline, method: METHOD,
      consent: {
        bannerSeen: bannerSeen, action: firstAction ? firstAction.action : null, banner: page && page.banner ? page.banner : null,
        // NEW: the NEWEST choice on this page and whether it already reached the dashboard
        latestAction: s.consent && s.consent.latest ? s.consent.latest.action : null,
        latestAt: s.consent && s.consent.latest ? s.consent.latest.at : null,
        recorded: s.consent && s.consent.recorded ? s.consent.recorded : null,
        recordError: (s.consent && s.consent.recordError) || ''
      },
      dataCollected: dataCollected, thirdParties: thirdParties, cookies: cookieRows, checks: checks,
      storage: page && page.storage ? { local: page.storage.local.length, session: page.storage.session.length } : null,
      cookieStats: {
        total: cookieRows.length,
        tracking: cookieRows.filter((c) => c.consentExpected && !c.guess).length,
        uncertain: cookieRows.filter((c) => c.consentExpected && c.guess).length,
        beforeConsent: cookieRows.filter((c) => c.beforeConsent && !c.guess).length
      },
      caveats: caveats
    };
  }

  root.CMAP = root.CMAP || {};
  root.CMAP.buildReport = buildReport;

  // NEW: also work with require() in Node. Does nothing in the browser (no `module` there).
  if (typeof module !== 'undefined' && module.exports) module.exports = { buildReport: buildReport };
})(typeof self !== 'undefined' ? self : globalThis);

