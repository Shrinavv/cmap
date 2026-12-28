// Tests for extension/analyzer.js (buildReport): what the report says for known situations.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load, emptyState } = require('./helpers/load-extension.js');

const { buildReport } = load();
const T0 = 1_000_000;                 // page start (ms)
const NOW = T0 + 20_000;              // 20 seconds later, so the "page is too new" note does not appear

const analyticsHost = (afterMs, count) => ({
  host: 'www.google-analytics.com', domain: 'google-analytics.com', third: true,
  count, firstSeen: T0 + afterMs, lastSeen: T0 + afterMs + 2000,
  idParams: [], emailInUrl: false, hashedId: false, personalInBody: false
});

const byId = (report, id) => report.checks.find((c) => c.id === id);

test('a tracker contacted with no banner is a Concern, with timing evidence', () => {
  const s = emptyState(T0);
  s.hosts.ga = analyticsHost(400, 12);
  const r = buildReport(s, [], NOW);

  const consent = byId(r, 'consent');
  assert.ok(consent, 'the consent check exists');
  assert.equal(consent.status, 'fail');
  const text = JSON.stringify(consent.details);
  assert.match(text, /0\.4 s after page start/);
  assert.match(text, /12 request/);
});

test('a cookie classified only by its name never causes a Concern', () => {
  const s = emptyState(T0);
  const cookies = [{ name: 'tracking_id_x', domain: 'example.com', firstSeen: T0 + 100, session: true }];
  const r = buildReport(s, cookies, NOW);

  assert.notEqual(byId(r, 'consent').status, 'fail');
  assert.equal(r.cookieStats.uncertain, 1);
  assert.equal(r.cookieStats.tracking, 0);
  assert.ok(r.caveats.some((c) => /only by their name/.test(c)));
});

test('a known tracking cookie (_ga) is counted as tracking, not as a guess', () => {
  const s = emptyState(T0);
  const cookies = [{ name: '_ga', domain: '.example.com', firstSeen: T0 + 100, session: false, expirationDate: T0 / 1000 + 1e7 }];
  const r = buildReport(s, cookies, NOW);
  assert.equal(r.cookieStats.tracking, 1);
  assert.equal(r.cookieStats.uncertain, 0);
});

test('the score follows the stated formula: 100 - 18 per Concern - 7 per Check', () => {
  const s = emptyState(T0);
  s.hosts.ga = analyticsHost(400, 12);
  const r = buildReport(s, [], NOW);
  const fails = r.checks.filter((c) => c.status === 'fail').length;
  const warns = r.checks.filter((c) => c.status === 'warn').length;
  assert.equal(r.score, Math.max(0, 100 - fails * 18 - warns * 7));
});

test('the report says it is an observation, and points to the methodology', () => {
  const r = buildReport(emptyState(T0), [], NOW);
  assert.match(r.method.basis, /Not a legal finding/);
  assert.match(r.method.doc, /methodology/);
});

test('a page opened very recently gets a "wait and rescan" note', () => {
  const r = buildReport(emptyState(T0), [], T0 + 2000);
  assert.ok(r.caveats.some((c) => /Rescan/.test(c)));
});

test('the report never contains cookie values', () => {
  const s = emptyState(T0);
  const cookies = [{ name: '_ga', domain: '.example.com', value: 'SECRET-VALUE-123', firstSeen: T0, session: true }];
  const r = buildReport(s, cookies, NOW);
  assert.equal(JSON.stringify(r).includes('SECRET-VALUE-123'), false);
});

test('the report records the newest cookie choice and that it is not yet recorded', () => {
  const s = emptyState(T0);
  s.consent.actions.push({ action: 'accept', at: T0 + 5000 });
  s.consent.latest = { action: 'accept', at: T0 + 5000 };
  const r = buildReport(s, [], NOW);
  assert.equal(r.consent.latestAction, 'accept');
  assert.equal(r.consent.recorded, null);
});
