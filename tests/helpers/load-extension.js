// load-extension.js - loads the extension's plain scripts into Node so tests can call them.
//
// The extension has no bundler: each file attaches itself to self.CMAP (a browser global).
// In Node there is no `self`, so those files fall back to `globalThis`. This helper loads them
// in the same order the browser does, and hands back the pieces the tests need.
//
// If the extension has a data/ folder (tracker list, cookie rules), it is loaded first,
// exactly like the manifest does.
const fs = require('fs');
const path = require('path');

const EXT = path.join(__dirname, '..', '..', 'extension');

function load() {
  globalThis.CMAP = globalThis.CMAP || {};
  const dataDir = path.join(EXT, 'data');
  const files = [];
  if (fs.existsSync(dataDir)) {
    fs.readdirSync(dataDir).filter((f) => f.endsWith('.js')).sort().forEach((f) => files.push(path.join('data', f)));
  }
  files.push('rules.js', 'analyzer.js');
  for (const f of files) require(path.join(EXT, f));
  return { rules: globalThis.CMAP.rules, buildReport: globalThis.CMAP.buildReport, data: globalThis.CMAP.data || {} };
}

// A page that was opened at time `t0` (milliseconds). Everything else is empty.
// Tests add only what they need, so each test shows clearly what it is about.
function emptyState(t0) {
  return {
    site: 'example.com',
    url: 'https://example.com/page',
    startedAt: t0,
    page: {
      https: true,
      banner: { seen: false },
      notice: { privacy: [], withdraw: [], grievance: [], rights: [] }
    },
    hosts: {},
    fields: [],
    consent: { actions: [] }
  };
}

module.exports = { load, emptyState };
