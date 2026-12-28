// Tests for the data files (extension/data/*.js) and for the order the extension loads its scripts.
// These are the tests to run after EVERY edit to a data file (add a tracker, add a cookie).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load } = require('./helpers/load-extension.js');

const EXT = path.join(__dirname, '..', 'extension');
const { rules, data } = load();
const PURPOSES = Object.keys(rules.PURPOSES);

test('trackers: every row is [domain, company, purpose] with a valid shape', () => {
  assert.ok(Array.isArray(data.trackers) && data.trackers.length > 50, 'the tracker list is loaded');
  for (const row of data.trackers) {
    assert.equal(row.length, 3, 'row needs 3 items: ' + JSON.stringify(row));
    const [domain, company, purpose] = row;
    assert.match(domain, /^[a-z0-9.-]+\.[a-z]{2,}$/, 'domain looks wrong (lowercase, no path): ' + domain);
    assert.ok(!domain.startsWith('www.'), 'leave out "www.": ' + domain);
    assert.ok(company && typeof company === 'string', 'company missing for ' + domain);
    assert.ok(PURPOSES.includes(purpose), `unknown purpose "${purpose}" for ${domain}`);
  }
});

test('trackers: no domain is listed twice', () => {
  const seen = new Set();
  for (const [domain] of data.trackers) {
    assert.ok(!seen.has(domain), 'duplicate tracker: ' + domain);
    seen.add(domain);
  }
});

test('trackers: every listed domain is found by classifyHost', () => {
  for (const [domain, company, purpose] of data.trackers) {
    const hit = rules.classifyHost('sub.' + domain);
    assert.ok(hit, 'not found: ' + domain);
    assert.equal(hit.company, company);
    assert.equal(hit.purpose, purpose);
  }
});

test('cookie rules: every row is [regex, purpose, company, description, optional domain regex]', () => {
  assert.ok(Array.isArray(data.cookieRules) && data.cookieRules.length > 20, 'the cookie rules are loaded');
  for (const row of data.cookieRules) {
    const [re, purpose, company, description, domRe] = row;
    assert.ok(row.length === 4 || row.length === 5, 'row needs 4 or 5 items');
    assert.ok(re instanceof RegExp, 'first item must be a regular expression');
    assert.ok(PURPOSES.includes(purpose), `unknown purpose "${purpose}" for ${re}`);
    assert.equal(typeof company, 'string');
    assert.ok(description && typeof description === 'string', 'description missing for ' + re);
    if (domRe !== undefined) assert.ok(domRe instanceof RegExp, 'domain filter must be a regular expression');
  }
});

// ---------------------------------------------------------------- load order
// Data files must come BEFORE rules.js everywhere rules.js is loaded. A wrong order is a silent
// browser error that tests on the functions alone would never see, so check the three places.
const idx = (list, name) => list.findIndex((x) => x === name);   // exact name, so 'rules.js' is not 'data/cookie-rules.js'
function assertDataFirst(list, where) {
  const t = idx(list, 'data/trackers.js'), c = idx(list, 'data/cookie-rules.js'), r = idx(list, 'rules.js');
  assert.ok(t >= 0 && c >= 0 && r >= 0, where + ': trackers.js, cookie-rules.js and rules.js must all be listed');
  assert.ok(t < r && c < r, where + ': data files must come before rules.js');
}

test('load order: manifest content script', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
  const withRules = manifest.content_scripts.find((c) => c.js.includes('rules.js'));
  assert.ok(withRules);
  assertDataFirst(withRules.js, 'manifest.json');
});

test('load order: service worker (importScripts)', () => {
  const src = fs.readFileSync(path.join(EXT, 'background.js'), 'utf8');
  const m = src.match(/importScripts\(([^)]*)\)/);
  assert.ok(m, 'importScripts call found');
  const list = m[1].split(',').map((s) => s.trim().replace(/['"]/g, ''));
  assertDataFirst(list, 'background.js');
});

test('load order: popup page', () => {
  const html = fs.readFileSync(path.join(EXT, 'popup.html'), 'utf8');
  const list = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assertDataFirst(list, 'popup.html');
});

test('every script file named in the manifest, popup and service worker exists', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
  const files = new Set(manifest.content_scripts.flatMap((c) => c.js));
  files.add(manifest.background.service_worker);
  const bg = fs.readFileSync(path.join(EXT, 'background.js'), 'utf8').match(/importScripts\(([^)]*)\)/)[1];
  bg.split(',').forEach((s) => files.add(s.trim().replace(/['"]/g, '')));
  for (const m of fs.readFileSync(path.join(EXT, 'popup.html'), 'utf8').matchAll(/<script src="([^"]+)"/g)) files.add(m[1]);
  for (const f of files) assert.ok(fs.existsSync(path.join(EXT, f)), 'missing file: ' + f);
});
