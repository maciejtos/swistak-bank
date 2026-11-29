const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const html = fs.readFileSync(path.join(__dirname, '..', 'gielda.html'), 'utf8').replace(/<script\b[^>]*><\/script>/g, '').replace(/<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*>/i, '');
    await page.route('http://market.example.test/gielda.html', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: html }));
    await page.goto('http://market.example.test/gielda.html');
    await page.evaluate(() => { window.Auth = { ready: Promise.resolve(), biezacy: () => ({ login: 'ui-test', rola: 'klient' }) }; });
    await page.addScriptTag({ path: path.join(__dirname, '..', 'market-engine.js') });
    await page.addScriptTag({ path: path.join(__dirname, '..', 'gielda.js') });
    await page.waitForFunction(() => document.getElementById('market-price').textContent.length > 0);
    await page.locator('[name="kind"]').selectOption('limit');
    const first = await page.locator('[name="limit"]').inputValue();
    assert.equal(first, '124.50');
    await page.locator('[data-symbol="NOR"]').click();
    assert.equal(await page.locator('[name="limit"]').inputValue(), '86.20', 'prefilled limit must match the selected company');
    await page.locator('[name="limit"]').fill('77.00');
    await page.locator('[data-symbol="ALP"]').click();
    assert.equal(await page.locator('[name="limit"]').inputValue(), '77.00', 'manual limit must remain unchanged');
    await page.evaluate(() => { const form = document.getElementById('market-order'); form.elements.quantity.value = '10001'; form.elements.quantity.dispatchEvent(new Event('input', { bubbles: true })); });
    assert.equal(await page.locator('#ticket-total').innerText(), '-', 'an invalid order should have no valid estimate');
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('swistak_market_v1:ui-test'));
      state.event = { symbol: 'ALP', title: 'News', text: 'Headline', impact: 0.018, until: state.tick + 1 };
      localStorage.setItem('swistak_market_v1:ui-test', JSON.stringify(state));
      window.dispatchEvent(new StorageEvent('storage', { key: 'swistak_market_v1:ui-test' }));
    });
    assert.match(await page.locator('#market-event').innerText(), /Headline/);
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('swistak_market_v1:ui-test'));
      state.event = null;
      localStorage.setItem('swistak_market_v1:ui-test', JSON.stringify(state));
      window.dispatchEvent(new StorageEvent('storage', { key: 'swistak_market_v1:ui-test' }));
    });
    assert.equal(await page.locator('#market-event').innerText(), '');
    assert.deepEqual(errors, []);
    console.log('PASS: market default price, manual price, estimate bounds, and expired event UI.');
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
