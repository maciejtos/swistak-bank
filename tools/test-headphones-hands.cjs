const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES || 'C:/Users/Giovanni/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules', 'playwright'));

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      let Actor;
      Object.defineProperty(window, 'PrzyjacielSwistak', {
        get: () => Actor,
        set: value => Actor = new Proxy(value, { construct(target, args) { return window.pet = Reflect.construct(target, args); } }),
      });
    });
    await page.goto(pathToFileURL(path.join(__dirname, '../public/index.html')).href);
    await page.waitForFunction(() => window.pet);
    for (const time of [5, 6, 16.5, 18]) {
      const hands = await page.evaluate(target => {
        pet.pause();
        pet.setFollowCursor(false);
        pet.player.finishNow();
        pet.reaction = null;
        pet.pendingReaction = null;
        pet.play('sluchawki');
        for (let frame = 0; frame < Math.round(target * 60); frame++) pet.advance(1 / 60);
        const vec = pet.camera.position.clone();
        return {
          left: pet.model.bones.handL.getWorldPosition(vec.clone()).x,
          right: pet.model.bones.handR.getWorldPosition(vec.clone()).x,
        };
      }, time);
      assert.ok(hands.left > 0.04, `At ${time}s, left hand crossed the body: ${JSON.stringify(hands)}`);
      assert.ok(hands.right < -0.08, `At ${time}s, right hand crossed the body: ${JSON.stringify(hands)}`);
    }
    console.log('PASS: both hands stay on their own side while headphones are put on and removed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
