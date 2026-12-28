// Tests for extension/rules.js: domains, tracker hosts and cookie names.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/load-extension.js');

const { rules } = load();

test('registrableDomain handles normal and two-part endings', () => {
  assert.equal(rules.registrableDomain('www.example.com'), 'example.com');
  assert.equal(rules.registrableDomain('shop.example.co.in'), 'example.co.in');
  assert.equal(rules.registrableDomain('a.b.example.co.uk'), 'example.co.uk');
});

test('registrableDomain leaves IP addresses and localhost alone', () => {
  assert.equal(rules.registrableDomain('127.0.0.1'), '127.0.0.1');
  assert.equal(rules.registrableDomain('localhost'), 'localhost');
});

test('classifyHost finds a known tracker and its parent domains', () => {
  const hit = rules.classifyHost('www.google-analytics.com');
  assert.equal(hit.company, 'Google');
  assert.equal(hit.purpose, 'analytics');
  assert.equal(rules.classifyHost('ad.doubleclick.net').purpose, 'advertising');
});

test('classifyHost returns null for a host that is not on the list', () => {
  assert.equal(rules.classifyHost('static.example.com'), null);
});

test('classifyCookie: a known cookie name is NOT a guess', () => {
  const c = rules.classifyCookie({ name: '_ga', domain: '.example.com' });
  assert.equal(c.purpose, 'analytics');
  assert.equal(c.company, 'Google');
  assert.equal(c.guess, false);
});

test('classifyCookie: session and CSRF cookies are essential', () => {
  assert.equal(rules.classifyCookie({ name: 'PHPSESSID', domain: 'example.com' }).purpose, 'essential');
  assert.equal(rules.classifyCookie({ name: 'csrftoken', domain: 'example.com' }).purpose, 'essential');
});

test('classifyCookie: a name that only LOOKS like tracking is marked as a guess', () => {
  const c = rules.classifyCookie({ name: 'tracking_id_x', domain: 'example.com' });
  assert.equal(c.purpose, 'analytics');
  assert.equal(c.guess, true);
});

test('classifyCookie: an unknown name is unknown and a guess', () => {
  const c = rules.classifyCookie({ name: 'zzqq', domain: 'example.com' });
  assert.equal(c.purpose, 'unknown');
  assert.equal(c.guess, true);
});

test('classifyCookie: domain-limited rules only match the right domain', () => {
  // "NID" is a Google cookie only on google domains.
  assert.equal(rules.classifyCookie({ name: 'NID', domain: '.google.com' }).guess, false);
  assert.equal(rules.classifyCookie({ name: 'NID', domain: 'example.com' }).guess, true);
});
