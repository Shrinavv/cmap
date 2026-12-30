// The browser-side copy of the request-form finder (extension/channels.js) must behave exactly
// like the server version (backend/lib/requestChannels.js). No browser needed: a tiny fake
// Document is used for the link reading step.
const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('../backend/node_modules/cheerio');
const server = require('../backend/lib/requestChannels.js');
const browser = require('../extension/channels.js');

const FORM = 'https://privacyportal.onetrust.com/webform/9efcd77d-fbf7-40b0-a4b6-8fe108d3d374/32b3f960-c18a-4dad-96b3-28213a220bd8';
const HTML = `<ul><li>Submit a request through our web form available <a href="${FORM}">here</a></li></ul>
  <a href="/privacy-request">Submit a data request</a>
  <a href="http://insecure.example/privacy-request">Privacy request</a>
  <a href="https://10.1.1.1/privacy-request">Privacy request</a>
  <a href="/about">About</a>`;
const opts = { source: 's', allowedBases: new Set(['apnews.com']) };

// minimal stand-in for a browser Document, built from the cheerio parse
function fakeDoc(html) {
  const $ = cheerio.load(html);
  const anchors = $('a[href]').toArray().map((el) => {
    const a = $(el);
    return {
      getAttribute: (n) => a.attr(n) || null,
      textContent: a.text(),
      closest: () => { const b = a.closest('li, p, td, dd, dt'); return b.length ? { textContent: b.first().text() } : null; },
      parentElement: { textContent: a.parent().text() }
    };
  });
  return { querySelectorAll: () => anchors };
}

test('browser and server versions give the same channels', () => {
  const s = server.detectRequestChannels(server.extractLinks(cheerio.load(HTML), 'https://apnews.com/privacystatement'), opts);
  const b = browser.detectRequestChannels(browser.linksFromDocument(fakeDoc(HTML), 'https://apnews.com/privacystatement'), opts);
  assert.equal(b.length, 2);
  assert.deepEqual(b, s);
  assert.equal(b[0].url, FORM);
  assert.equal(b[0].provider, 'OneTrust');
});

test('browser version drops unsafe addresses too', () => {
  assert.equal(browser.safeChannelUrl('http://x.example/a'), null);
  assert.equal(browser.safeChannelUrl('https://127.0.0.1/a'), null);
});
