// fake-models.js - lets backend tests run WITHOUT a database.
// Call stubModels({...}) BEFORE requiring a controller. Each key is a file in backend/models/,
// each value is the fake object the controller will receive instead of the real Mongoose model.
const path = require('path');

const MODELS = ['User', 'Cookie', 'Consent', 'Grievance', 'SiteReport'];

function stubModels(fakes) {
  for (const name of MODELS) {
    const file = require.resolve(path.join(__dirname, '..', '..', 'backend', 'models', name + '.js'));
    require.cache[file] = { id: file, filename: file, loaded: true, exports: fakes[name] || {} };
  }
}

// A tiny pretend "response" object that remembers what the controller sent.
function fakeRes() {
  const res = {
    statusCode: 200, body: undefined, headers: {},
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; },
    set(k, v) { this.headers[k] = v; return this; }
  };
  return res;
}

module.exports = { stubModels, fakeRes };
