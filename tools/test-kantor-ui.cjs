const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<table><tbody id="currency-rows"></tbody></table><form id="exchange-form"><select name="from"><option>EUR</option><option>PLN</option></select><select name="to"><option>PLN</option><option>EUR</option></select><input name="amount" type="number" step="0.01"><button type="submit">Przelicz</button></form><button id="swap-currencies"></button><p id="wynik"></p><p id="rates-updated"></p>');
    await page.evaluate(() => {
      window.Auth = { ready: Promise.resolve(), biezacy: () => ({ login: 'test' }) };
      Math.random = () => 1;
      window.setInterval = (fn) => { window.refreshRates = fn; return 1; };
    });
    await page.addScriptTag({ path: path.join(__dirname, '..', 'kantor.js') });
    await page.waitForFunction(() => document.querySelectorAll('[data-rate]').length === 8);
    await page.evaluate(() => {
      const form = document.getElementById('exchange-form'), amount = form.elements.amount;
      amount.value = '0';
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    assert.equal(await page.locator('[name="amount"]').getAttribute('aria-invalid'), 'true');
    await page.evaluate(() => { const amount = document.querySelector('[name="amount"]'); amount.value = '100'; amount.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.match(await page.locator('#wynik').innerText(), /Otrzymasz w symulacji/);
    assert.equal(await page.locator('[name="amount"]').getAttribute('aria-invalid'), null);
    const before = await page.locator('#wynik strong').innerText();
    await page.locator('[name="amount"]').focus();
    await page.evaluate(() => window.refreshRates());
    const after = await page.locator('#wynik strong').innerText();
    assert.notEqual(after, before, 'quote must follow new rate even while an input has focus');
    await page.evaluate(() => { const amount = document.querySelector('[name="amount"]'); amount.value = ''; amount.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.match(await page.locator('#wynik').innerText(), /Wpisz kwotę/);
    assert.equal(await page.locator('[name="amount"]').getAttribute('aria-invalid'), null);
    await page.evaluate(() => { const form = document.getElementById('exchange-form'); form.elements.amount.value = '100'; form.elements.to.value = 'EUR'; form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    assert.equal(await page.locator('[name="to"]').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('[name="amount"]').getAttribute('aria-invalid'), null);
    assert.deepEqual(errors, []);
    console.log('PASS: exchange recovery, live quote with focus, and error state on currency fields.');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
