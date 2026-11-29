const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

const contents = new Map();
let role = 'jan.nowak';
const context = { localStorage: { getItem: (key) => contents.get(key) || null, setItem: (key, value) => contents.set(key, value) }, sessionStorage: { getItem: () => role }, crypto, document: { getElementById: () => null }, window: {}, Error, Date };
context.window = context;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../server/bank-core.js'), 'utf8'), context);
context.Bank.order('jan.nowak', 'ALP', 2, { side: 'buy', price: '' });
role = 'makler';
context.Bank.order('jan.nowak', 'NOR', 1, { side: 'sell', price: '   ' });
assert.deepEqual(JSON.parse(contents.get('swistak_bank_v1')).orders.map((order) => order.price), [null, null]);
assert.throws(() => context.Bank.order('jan.nowak', 'ALP', 1, { price: '0' }), /limit ceny/);

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    for (const identity of ['broker']) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('https://bank.example.test/makler.html', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<header></header><nav></nav><main></main>' }));
      await page.goto('https://bank.example.test/makler.html');
      await page.evaluate((who) => {
        const client = { login: 'jan.nowak', rola: 'klient', imie: 'Jan', nazwisko: 'Nowak', saldo: 100, rachunek: 'PL61109010140000071219812874' };
        const broker = { login: 'makler', rola: 'makler', imie: 'Broker', nazwisko: '' };
        const user = who === 'client' ? client : broker;
        window.recorded = [];
        window.Auth = { ready: Promise.resolve(), biezacy: () => user, wymagajLogowania: () => true };
        window.Bank = { refresh: async () => {}, data: () => ({ current: user, users: [client, broker], operations: [], recipients: [], loans: [], orders: [] }), roles: { klient: 'Klient', makler: 'Makler' }, order: async (...args) => window.recorded.push(args) };
      }, identity);
      await page.addScriptTag({ path: path.join(__dirname, '../app.js') });
      const form = identity === 'client' ? '#client-order' : '#order';
      await page.waitForSelector(form);
      assert.equal(await page.locator(form + ' [name="price"]').evaluate((input) => input.required), false);
      await page.locator(form + ' [name="symbol"]').fill('ALP');
      await page.locator(form + ' [name="quantity"]').fill('2');
      assert.equal(await page.locator(form).evaluate((node) => node.reportValidity()), true);
      await page.locator(form + ' button').first().click();
      await page.waitForFunction(() => window.recorded.length === 1);
      assert.equal((await page.evaluate(() => window.recorded[0])).at(-1).price, '');
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log('PASS: broker form allows blank price; backend persists market orders without a fake zero limit.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
