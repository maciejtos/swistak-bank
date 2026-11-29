const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://bank.example.test/przelew.html', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<header></header><nav></nav><main></main>' }));
    await page.goto('https://bank.example.test/przelew.html');
    await page.evaluate(() => {
      const user = { login: 'jan.nowak', rola: 'klient', imie: 'Jan', nazwisko: 'Nowak', rachunek: 'PL61109010140000071219812874', saldo: 100 };
      window.fixture = { current: user, users: [user], operations: [], loans: [], orders: [], recipients: [{ owner: user.login, id: 'saved', name: 'Anna', account: 'PL99999999999999999999999999', icon: '*' }] };
      window.Auth = { ready: Promise.resolve(), wymagajLogowania: () => true, biezacy: () => user };
      window.Bank = { refresh: async () => {}, data: () => structuredClone(window.fixture), roles: { klient: 'Klient' }, account: (value) => { if (value === 'bad') throw Error('Wrong account'); return value; } };
    });
    await page.addScriptTag({ path: path.join(__dirname, '../app.js') });
    await page.waitForSelector('#saved');
    await page.locator('[name="rachunek"]').fill('bad');
    await page.locator('[name="kwota"]').focus();
    assert.equal(await page.locator('[name="rachunek"]').getAttribute('aria-invalid'), 'true');
    await page.locator('#saved').selectOption('saved');
    assert.equal(await page.locator('[name="rachunek"]').inputValue(), 'PL99999999999999999999999999');
    assert.equal(await page.locator('[name="rachunek"]').getAttribute('aria-invalid'), null);
    assert.equal(await page.locator('[name="rachunek"]').evaluate((input) => input.validationMessage), '');
    await page.locator('[name="tytul"]').fill('Mój roboczy tytuł');
    await page.evaluate(() => { fixture.current.saldo = 200; dispatchEvent(new Event('bank:page-refreshed')); });
    assert.match(await page.locator('.transfer-account').innerText(), /200,00/);
    assert.equal(await page.locator('[name="tytul"]').inputValue(), 'Mój roboczy tytuł');
    assert.match(await page.locator('#transfer-title-count').innerText(), /17 \/ 160/);
    assert.deepEqual(errors, []);
    console.log('PASS: saved recipient clears old validation, restored page displays fresh balance.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
