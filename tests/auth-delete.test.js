// Tests for POST /auth/delete-account (deleteAccount).
const test = require('node:test');
const assert = require('node:assert/strict');
// bcryptjs is installed inside backend/, so load it from there
const path = require('node:path');
const { createRequire } = require('node:module');
const bcrypt = createRequire(path.join(__dirname, '..', 'backend', 'package.json'))('bcryptjs');
const { stubModels, fakeRes } = require('./helpers/fake-models.js');

const deleted = [];
const counter = (name, n) => ({ deleteMany: async (filter) => { deleted.push([name, filter]); return { deletedCount: n }; } });
const hash = bcrypt.hashSync('correct-password', 4);

stubModels({
  User: {
    findById: async (id) => (id === 'user-1' ? { _id: 'user-1', password: hash } : null),
    deleteOne: async (filter) => { deleted.push(['User', filter]); return {}; }
  },
  Cookie: counter('Cookie', 120),
  SiteReport: counter('SiteReport', 4),
  Consent: counter('Consent', 2),
  Grievance: counter('Grievance', 1)
});
const { deleteAccount } = require('../backend/controllers/authController.js');

async function run(body, id = 'user-1') {
  const res = fakeRes();
  await deleteAccount({ user: { _id: id }, body }, res);
  return res;
}

test('no password: 400 and nothing is deleted', async () => {
  deleted.length = 0;
  const res = await run({});
  assert.equal(res.statusCode, 400);
  assert.equal(deleted.length, 0);
});

test('wrong password: 401 and nothing is deleted', async () => {
  deleted.length = 0;
  const res = await run({ password: 'wrong' });
  assert.equal(res.statusCode, 401);
  assert.equal(deleted.length, 0);
});

test('right password: the user and everything linked to them is deleted', async () => {
  deleted.length = 0;
  const res = await run({ password: 'correct-password' });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.deleted, { cookies: 120, reports: 4, consents: 2, grievances: 1 });
  const names = deleted.map((d) => d[0]).sort();
  assert.deepEqual(names, ['Consent', 'Cookie', 'Grievance', 'SiteReport', 'User']);
  // every linked collection is filtered by THIS user only
  for (const [name, filter] of deleted) {
    if (name !== 'User') assert.deepEqual(filter, { userId: 'user-1' });
  }
});

test('an account that does not exist: 404', async () => {
  const res = await run({ password: 'x' }, 'someone-else');
  assert.equal(res.statusCode, 404);
});
