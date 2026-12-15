const test = require('node:test');
const assert = require('node:assert/strict');

require('../core/language.js');
require('../core/settings.js');
const settings = globalThis.XShieldSettings;

test('first run favors conservative filtering and automatic language selection', () => {
  assert.deepEqual(settings.normalize(), settings.defaults);
  assert.equal(settings.defaults.mode, 'balanced');
  assert.equal(settings.defaults.lowQuality, false);
  assert.equal(settings.defaults.ads, true);
  assert.equal(settings.defaults.language, 'auto');
  assert.deepEqual(settings.validate(JSON.parse(JSON.stringify(settings.defaults))), settings.defaults);
});

test('obsolete lists are ignored on read and cannot be written', () => {
  for (const key of ['known', 'trusted', 'blocked', 'badDomains', 'trustedDomains', 'keywords']) {
    const values = { [key]: ['alice'], ads: false };
    assert.ok(!Object.hasOwn(settings.defaults, key));
    assert.deepEqual(settings.normalize(values), { ...settings.defaults, ads: false });
    assert.throws(() => settings.validate(values), TypeError);
  }
});

test('reject invalid writes and recover valid stored preferences', () => {
  for (const mode of ['relaxed', 'balanced', 'strict']) {
    assert.deepEqual(settings.validate({ mode }), { mode });
  }
  for (const raw of [
    null, {}, [], 4, { enabled: 1 }, { mode: 'unsafe' }, { ads: 'false' }, { badges: [] },
    JSON.parse('{"__proto__":{"enabled":false}}'), { mode: 'strict', extra: 'ignore' }
  ]) assert.throws(() => settings.validate(raw), TypeError);
  const recovered = settings.normalize({ enabled: 'false', ads: false, extra: 1 });
  assert.deepEqual(recovered, { ...settings.defaults, ads: false });
});

test('partial writes use only local storage and subscribers get normalized state', async t => {
  let data = { known: ['alice'] };
  const listeners = new Set();
  globalThis.chrome = { storage: {
    local: {
      get: async keys => {
        assert.deepEqual(keys, Object.keys(settings.defaults));
        return Object.fromEntries(keys.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]));
      },
      set: async values => { Object.assign(data, values); }
    },
    onChanged: {
      addListener: listener => listeners.add(listener),
      removeListener: listener => listeners.delete(listener)
    }
  } };
  t.after(() => { delete globalThis.chrome; });
  assert.deepEqual(await settings.load(), settings.defaults);
  await settings.save({ mode: 'strict' });
  await assert.rejects(settings.save({ enabled: false, blocked: ['bob'] }), TypeError);
  assert.deepEqual(data, { known: ['alice'], mode: 'strict' });
  const seen = [];
  const unsubscribe = settings.subscribe(next => seen.push(next));
  const [changed] = listeners;
  await changed({ enabled: {} }, 'sync');
  await changed({ unrelated: {} }, 'local');
  await changed({ known: {} }, 'local');
  assert.deepEqual(seen, []);
  await changed({ mode: {} }, 'local');
  assert.deepEqual(seen, [{ ...settings.defaults, mode: 'strict' }]);
  data = {};
  await changed({ mode: {} }, 'local');
  assert.deepEqual(seen.at(-1), settings.defaults);
  unsubscribe();
  assert.equal(listeners.size, 0);
});
