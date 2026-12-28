// Tests for backend/middleware/rateLimit.js
const test = require('node:test');
const assert = require('node:assert/strict');
const rateLimit = require('../backend/middleware/rateLimit.js');
const { fakeRes } = require('./helpers/fake-models.js');

function call(mw, req) {
  const res = fakeRes();
  let passed = false;
  mw(req, res, () => { passed = true; });
  return { res, passed };
}

test('lets requests through until the limit, then answers 429', () => {
  const mw = rateLimit({ windowMs: 60_000, max: 3 });
  const req = { ip: '1.2.3.4' };
  assert.equal(call(mw, req).passed, true);
  assert.equal(call(mw, req).passed, true);
  assert.equal(call(mw, req).passed, true);
  const fourth = call(mw, req);
  assert.equal(fourth.passed, false);
  assert.equal(fourth.res.statusCode, 429);
  assert.ok(fourth.res.body.retryAfterSeconds > 0);
  assert.ok(fourth.res.headers['Retry-After']);
});

test('counts each visitor separately', () => {
  const mw = rateLimit({ windowMs: 60_000, max: 1 });
  assert.equal(call(mw, { ip: '1.1.1.1' }).passed, true);
  assert.equal(call(mw, { ip: '2.2.2.2' }).passed, true);
  assert.equal(call(mw, { ip: '1.1.1.1' }).passed, false);
});

test('a logged-in user is counted by user id, not by address', () => {
  const mw = rateLimit({ windowMs: 60_000, max: 1 });
  assert.equal(call(mw, { ip: '1.1.1.1', user: { _id: 'u1' } }).passed, true);
  // same person from another address is still the same person
  assert.equal(call(mw, { ip: '9.9.9.9', user: { _id: 'u1' } }).passed, false);
  // a different person from the first address is allowed
  assert.equal(call(mw, { ip: '1.1.1.1', user: { _id: 'u2' } }).passed, true);
});

test('uses the message it was given', () => {
  const mw = rateLimit({ windowMs: 60_000, max: 1, message: 'Slow down please.' });
  call(mw, { ip: '5.5.5.5' });
  assert.equal(call(mw, { ip: '5.5.5.5' }).res.body.message, 'Slow down please.');
});
