const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setContent('<form id="form-logowanie"><input id="login"><input id="haslo"><div class="wafer-game"></div><p class="captcha-server-help" hidden></p><button type="submit">Login</button></form><p id="blad"></p><button id="captcha-refresh">Refresh</button><p id="captcha-status"></p>');
    await page.evaluate(() => {
      window.pendingCaptcha = [];
      window.Auth = { ready: Promise.resolve(), biezacy: () => null, captcha: () => new Promise((resolve) => window.pendingCaptcha.push(resolve)), resetConnection() {} };
      window.LightHuntCaptcha = class {
        constructor(root) { this.board = root; this.complete = false; }
        reset(value) { this.value = value; }
        stop() { this.stopped = true; }
      };
    });
    await page.addScriptTag({ path: path.join(__dirname, '../auth-forms.js') });
    await page.waitForFunction(() => pendingCaptcha.length === 1);
    await page.evaluate(() => { dispatchEvent(new Event('offline')); dispatchEvent(new Event('online')); });
    await page.waitForFunction(() => pendingCaptcha.length === 2);
    await page.evaluate(() => pendingCaptcha[0]({ expiresIn: 180, id: 'old' }));
    assert.match(await page.locator('#captcha-status').innerText(), /Przygotowanie/);
    await page.evaluate(() => pendingCaptcha[1]({ expiresIn: 180, id: 'fresh' }));
    await page.waitForFunction(() => document.getElementById('captcha-status').textContent.includes('Przesuń'));
    await page.locator('#captcha-refresh').click();
    await page.waitForFunction(() => pendingCaptcha.length === 3);
    await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide')); pendingCaptcha[2]({ expiresIn: 180, id: 'after-leave' }); });
    assert.match(await page.locator('#captcha-status').innerText(), /Przygotowanie/);
    assert.deepEqual(errors, []);
    console.log('PASS: obsolete CAPTCHA requests cannot reactivate an offline or unloaded page.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
