const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
}
const notices = [];
const context = { localStorage: storage(), sessionStorage: storage(), crypto, document: {
  getElementById: () => null,
  createElement: () => ({ setAttribute() {} }),
  querySelector: () => ({ prepend: notice => notices.push(notice) })
}};
context.window = context;
vm.runInNewContext(fs.readFileSync(path.join(root, 'server', 'bank-core.js'), 'utf8'), context);
assert.equal(context.Auth.zaloguj('jan.nowak', 'jan123'), true);
assert.equal(Object.hasOwn(context.Auth.biezacy(), 'haslo'), false);
assert.equal(Object.hasOwn(context.Bank.data().current, 'haslo'), false);
assert(context.Bank.data().users.every(user => !Object.hasOwn(user, 'haslo')));
assert(context.Bank.data().users.every(user => user.login === 'jan.nowak'));
assert.throws(() => context.Auth.zarejestruj('Test', 'Test', 'x'.repeat(129)));
context.localStorage.setItem('swistak_bank_v1', '{broken');
assert.throws(() => context.Bank.data(), /Nie można odczytać/);
assert.equal(context.localStorage.getItem('swistak_bank_v1'), '{broken');
assert.equal(notices.length, 1);
for (const name of fs.readdirSync(root).filter(name => name.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, name), 'utf8');
  assert(html.includes('Content-Security-Policy'), name);
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc\s*=/.test(match[1]) && match[2].trim()) {
      const hash = crypto.createHash('sha256').update(match[2]).digest('base64');
      assert(html.includes('sha256-' + hash), name + ': hash skryptu');
    }
  }
}
console.log('PASS: brak haseł w profilach, limit hasła, uszkodzony zapis bez utraty danych, CSP i hashe skryptów.');
