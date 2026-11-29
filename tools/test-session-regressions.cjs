const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    let mode = 'normal', balance = 100;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://bank.example.test/panel.html', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<main id="main-content">Old account view</main>' }));
    await page.route('**/api/security', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ csrfToken: 'test-token' }) }));
    await page.route('**/api/rpc', (route) => {
      const { method } = JSON.parse(route.request().postData());
      if (method === 'Auth.biezacy' && mode !== 'normal') return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Connection error', code: 'request' }) });
      const result = method === 'Auth.zaloguj' ? true : method === 'Auth.biezacy' ? { login: 'jan.nowak', rola: 'klient' } : { current: { login: 'jan.nowak', rola: 'klient', saldo: balance }, users: [], operations: [], recipients: [], loans: [], orders: [] };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result }) });
    });
    await page.goto('https://bank.example.test/panel.html');
    await page.addScriptTag({ path: path.join(__dirname, '../auth.js') });
    await page.evaluate(() => Auth.ready.then(() => Bank.refresh()));
    balance = 200;
    await page.evaluate(() => {
      window.restored = false;
      addEventListener('bank:page-refreshed', () => window.restored = true);
      dispatchEvent(new PageTransitionEvent('pagehide'));
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await page.waitForFunction(() => window.restored);
    assert.equal(await page.evaluate(() => Bank.data().current.saldo), 200);
    assert.equal(await page.locator('main').evaluate((node) => node.hidden), false);
    mode = 'fail';
    await page.evaluate(() => {
      dispatchEvent(new PageTransitionEvent('pagehide'));
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await page.waitForSelector('#session-check-error');
    assert.equal(await page.locator('main').evaluate((node) => node.hidden), true);
    assert.match(await page.locator('#session-check-error').innerText(), /zweryfikować sesji/);
    assert.equal(await page.evaluate(() => Auth.submitLogin('jan.nowak', 'pass', { id: 'proof' })), true, 'successful login should not be reported as failed when revalidation times out');
    assert.deepEqual(errors, []);
    console.log('PASS: restored session refresh, private view on failed revalidation, and successful login response.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
