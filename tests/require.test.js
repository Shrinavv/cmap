// The extension scripts must work BOTH ways: as plain browser scripts and with require() in Node.
// This test uses require() on its own, with nothing pre-loaded, the way a backend or another tool would.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ext = (f) => path.join(__dirname, '..', 'extension', f);

test('require() of analyzer.js works by itself and builds a report', () => {
  delete globalThis.CMAP;                       // start clean: nothing loaded by a browser
  const { buildReport } = require(ext('analyzer.js'));
  assert.equal(typeof buildReport, 'function');
  const t0 = 1_000_000;
  const state = {
    site: 'example.com', url: 'https://example.com/', startedAt: t0,
    page: { https: true, banner: { seen: false }, notice: { privacy: [], withdraw: [], grievance: [], rights: [] } },
    hosts: {}, fields: [], consent: { actions: [] }
  };
  const report = buildReport(state, [], t0 + 20000);
  assert.equal(typeof report.score, 'number');
});

test('require() of rules.js returns the same functions the browser uses', () => {
  const rules = require(ext('rules.js'));
  assert.equal(typeof rules.classifyCookie, 'function');
  assert.equal(rules.registrableDomain('shop.example.co.in'), 'example.co.in');
});
