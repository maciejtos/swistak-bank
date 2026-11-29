const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const contents = new Map();
let session = 'jan.nowak';
let randomCalls = 0;
const secureRandom = {
  randomUUID: crypto.randomUUID,
  getRandomValues(values) { randomCalls++; values.fill(0); return values; },
};
const context = {
  crypto: secureRandom,
  Math: Object.assign(Object.create(Math), { random() { throw Error('Account numbers may not use Math.random'); } }),
  localStorage: { getItem: key => contents.get(key) || null, setItem: (key, value) => contents.set(key, value) },
  sessionStorage: { getItem: () => session, setItem() {}, removeItem() {} },
  document: { getElementById: () => null },
  window: {},
  Error, Date,
};
context.window = context;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../server/bank-core.js'), 'utf8'), context);
assert.throws(() => context.Auth.zarejestruj('Anna', 'Kowalska', '          '), /Hasło/);
assert.throws(() => context.Auth.zarejestruj('Anna', 'Kowalska', 'abc12345'), /Hasło/);
assert.throws(() => context.Auth.zarejestruj('@', '!', 'longpassword123'), /loginu/);
assert.equal(context.Auth.zarejestruj('Anna', 'Kowalska', 'longpassword123'), 'anna.kowalska');
assert.ok(randomCalls > 0, 'Account number must come from cryptographic randomness');
assert.throws(() => context.Auth.zarejestruj('Piotr', 'Kowalski', 'longpassword123'), /unikalnego numeru/);
assert.equal(JSON.parse(contents.get('swistak_bank_v1')).users.filter(u => u.rola === 'klient').length, 2);

assert.throws(() => context.Bank.removeRecipient('nonexistent'), /Nie znaleziono odbiorcy/);
session = 'admin';
assert.throws(() => context.Bank.employee('bad@name', 'longpassword123', 'makler'), /login/);
assert.throws(() => context.Bank.employee('newbroker', '         ', 'makler'), /hasło/);
assert.throws(() => context.Bank.employee('newbroker', '123456789', 'makler'), /hasło/);
assert.throws(() => context.Bank.employee('newbroker', 'x'.repeat(129), 'makler'), /hasło/);
context.Bank.employee('newbroker', 'longpassword123', 'makler');
assert.equal(JSON.parse(contents.get('swistak_bank_v1')).users.find(u => u.login === 'newbroker').rola, 'makler');
console.log('PASS: secure, unique accounts; valid identities; consistent passwords; missing recipient is reported.');
