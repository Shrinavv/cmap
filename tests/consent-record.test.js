// Tests for POST /consent/record (recordConsent) and the grievance daily limit.
// The database is replaced by fakes, so no MongoDB is needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { stubModels, fakeRes } = require('./helpers/fake-models.js');

const calls = [];
let grievanceCount = 0;
stubModels({
  Consent: { findOneAndUpdate: async (filter, update, opts) => { calls.push({ filter, update, opts }); return { domain: filter.domain }; } },
  Grievance: { countDocuments: async () => grievanceCount, create: async () => { throw new Error('should not be reached'); } }
});
const controller = require('../backend/controllers/consentController.js');

const user = { _id: 'user-1' };
async function record(body) {
  const res = fakeRes();
  await controller.recordConsent({ user, body }, res);
  return res;
}

test('a valid accept is saved for that user and website', async () => {
  calls.length = 0;
  const res = await record({ domain: 'mckinsey.com', action: 'accept' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls[0].filter, { userId: 'user-1', domain: 'mckinsey.com' });
  assert.equal(calls[0].update.$set.consentGiven, true);
  assert.equal(calls[0].update.$set.action, 'accept');
  assert.equal(calls[0].opts.upsert, true);
});

test('a reject sets consentGiven to false', async () => {
  calls.length = 0;
  await record({ domain: 'example.com', action: 'reject' });
  assert.equal(calls[0].update.$set.consentGiven, false);
});

test('the website name is tidied (case and leading dot)', async () => {
  calls.length = 0;
  await record({ domain: '.Example.COM', action: 'accept' });
  assert.equal(calls[0].filter.domain, 'example.com');
});

test('only the website NAME is accepted, never an address with a path', async () => {
  calls.length = 0;
  for (const bad of ['http://example.com/a?x=1', 'example.com/path', 'no spaces.com', 'localhost', '']) {
    const res = await record({ domain: bad, action: 'accept' });
    assert.equal(res.statusCode, 400, 'should reject: ' + bad);
  }
  assert.equal(calls.length, 0, 'nothing was saved');
});

test('an unknown action is refused', async () => {
  const res = await record({ domain: 'example.com', action: 'maybe' });
  assert.equal(res.statusCode, 400);
});

test('only accept and reject can be recorded, never a made-up status like "withdrawn"', async () => {
  const res = await record({ domain: 'example.com', action: 'withdrawn' });
  assert.equal(res.statusCode, 400);
});

test('the 6th grievance in 24 hours is refused with 429', async () => {
  grievanceCount = 5;
  const res = fakeRes();
  await controller.fileGrievance({
    user, body: { domain: 'example.com', subject: 'A subject', description: 'A long enough description of the problem.' }
  }, res);
  assert.equal(res.statusCode, 429);
  assert.match(res.body.message, /5 grievances per day/);
});

test('a grievance with missing fields is refused with 400', async () => {
  grievanceCount = 0;
  const res = fakeRes();
  await controller.fileGrievance({ user, body: { domain: 'example.com' } }, res);
  assert.equal(res.statusCode, 400);
});
