// Tests for the "request channel" finder (web forms such as OneTrust portals).
// No network and no database: small HTML snippets are parsed with cheerio.
const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('../backend/node_modules/cheerio');
const { extractLinks, detectRequestChannels, safeChannelUrl } = require('../backend/lib/requestChannels.js');

const FORM = 'https://privacyportal.onetrust.com/webform/9efcd77d-fbf7-40b0-a4b6-8fe108d3d374/32b3f960-c18a-4dad-96b3-28213a220bd8';
const bases = new Set(['apnews.com']);

function channelsFrom(html, pageUrl = 'https://apnews.com/privacystatement') {
  const $ = cheerio.load(html);
  return detectRequestChannels(extractLinks($, pageUrl), { source: 'scraped:/privacystatement', allowedBases: bases });
}

test('finds the OneTrust form even when the link text is just "here"', () => {
  const out = channelsFrom(`<h3>How to make your request:</h3>
    <ul><li>Submit a request through our web form available <a href="${FORM}">here</a></li>
    <li>Email us at nobody@example.org</li></ul>`);
  assert.equal(out.length, 1);
  assert.equal(out[0].url, FORM);
  assert.equal(out[0].provider, 'OneTrust');
  assert.equal(out[0].kind, 'web-form');
  assert.equal(out[0].confidence, 'high');
  assert.equal(out[0].label, 'Privacy request form (OneTrust)');
  assert.equal(out[0].host, 'privacyportal.onetrust.com');
});

test('finds a TrustArc form and a request page on the site itself', () => {
  const out = channelsFrom(`<a href="https://submit-irm.trustarc.com/services/validation/abc">Privacy Request</a>
    <a href="/privacy-request">Submit a data request</a>`);
  assert.equal(out.length, 2);
  assert.equal(out[0].provider, 'TrustArc');
  assert.equal(out[1].provider, null);
  assert.equal(out[1].confidence, 'medium');
  assert.equal(out[1].url, 'https://apnews.com/privacy-request');
});

test('ignores ordinary links and unrelated onetrust pages', () => {
  const out = channelsFrom(`<a href="/about">About us</a> <a href="/contact">Contact us</a>
    <a href="https://www.onetrust.com/products/">Powered by OneTrust</a>`);
  assert.deepEqual(out, []);
});

test('drops unsafe addresses: http, IP addresses, localhost, credentials, javascript', () => {
  const out = channelsFrom(`<a href="http://privacyportal.onetrust.com/webform/x">Privacy request</a>
    <a href="https://10.0.0.5/privacy-request">Privacy request</a>
    <a href="https://localhost/privacy-request">Privacy request</a>
    <a href="https://user:pw@evil.example/privacy-request">Privacy request</a>
    <a href="javascript:alert(1)">Submit a request</a>`);
  assert.deepEqual(out, []);
  assert.equal(safeChannelUrl('https://apnews.com/x#frag'), 'https://apnews.com/x');
});

test('an unknown third-party link is only a low-confidence suggestion, and needs clear wording', () => {
  const clear = channelsFrom('<a href="https://forms.other-host.example/f/1">Submit a privacy request</a>');
  assert.equal(clear.length, 1);
  assert.equal(clear[0].confidence, 'low');
  const vague = channelsFrom('<a href="https://other-host.example/blog">Our privacy choices blog</a>');
  assert.deepEqual(vague, []);
});

test('duplicates are merged and at most 5 channels are returned', () => {
  const links = Array.from({ length: 9 }, (_, i) => `<a href="https://privacyportal.onetrust.com/webform/id${i}">Privacy request ${i}</a>`).join('')
    + `<a href="${FORM}">here</a><a href="${FORM}">here</a>`;
  const out = channelsFrom(`<p>Submit a request through our web form ${links}</p>`);
  assert.equal(out.length, 5);
  assert.equal(new Set(out.map(c => c.url)).size, 5);
});

test('a sentence about a form does not turn every nearby link into a request page', () => {
  const out = channelsFrom(`<p>Submit a request through our web form. Read our <a href="/terms">terms</a>.</p><a href="/about">About</a>`);
  assert.deepEqual(out, []);
});
