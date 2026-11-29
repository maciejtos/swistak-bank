const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../server/server.cjs'),{createClient}=require('./api-test-client.cjs');
const {chromium}=require(process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
(async()=>{
 const app=start({port:0,file:path.join(fs.mkdtempSync(path.join(os.tmpdir(),'bank-ux-')),'test.sqlite')});
 await new Promise(r=>app.server.once('listening',r));const base='http://127.0.0.1:'+app.server.address().port;let browser;
 try{
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const context=await browser.newContext({viewport:{width:360,height:800},reducedMotion:'reduce'});await context.addInitScript(()=>sessionStorage.setItem('swistak-hidden','1'));
  const page=await context.newPage();await page.goto(base+'/rejestracja.html');await page.waitForSelector('.ui-password-eye');
  await page.locator('#haslo').locator('..').locator('.ui-password-eye').click();assert.equal(await page.locator('#haslo').getAttribute('type'),'text');assert.equal(await page.locator('#haslo2').getAttribute('type'),'password');
  await page.locator('#haslo2').evaluate(n=>n.reportValidity());assert.equal(await page.locator('#haslo2').getAttribute('aria-invalid'),'true');assert((await page.locator('#haslo2').getAttribute('aria-describedby')).includes('haslo2-error'));await page.fill('#haslo','PoprawneHaslo123');await page.fill('#haslo2','PoprawneHaslo123');assert.equal(await page.locator('#haslo2').getAttribute('aria-invalid'),null);
  const client=createClient(base),login=await client.rpc('Auth.zaloguj',['jan.nowak','jan123']);for(const cookie of[client.cookie,login.cookie]){const[name,value]=cookie.split('=');await context.addCookies([{name,value,url:base,httpOnly:true,sameSite:'Strict'}]);}
  await page.goto(base+'/historia.html');await page.waitForSelector('#history-filters');await page.fill('[name=from]','2026-11-24');await page.fill('[name=to]','2026-11-01');await page.locator('[name=to]').dispatchEvent('change');assert(await page.locator('#history-date-error').isVisible());assert.equal(await page.locator('[name=from]').getAttribute('aria-invalid'),'true');await page.locator('#history-filters [type=reset]').click();await page.locator('#history-date-error').waitFor({state:'hidden'});
  await page.goto(base+'/oferty.html');await page.waitForSelector('.bank-offer-grid');assert(await page.evaluate(()=>document.querySelector('.offer-catalog').compareDocumentPosition(document.querySelector('.special-offers'))&Node.DOCUMENT_POSITION_FOLLOWING));assert.equal(await page.locator('.offer-art').first().evaluate(n=>Math.round(n.getBoundingClientRect().width)>200),true);await page.locator('[data-offer-filter=cards]').click();assert.equal(await page.locator('.offer-item:visible').count(),2);
  console.log('PASS: independent password visibility, linked inline errors, date validation/reset, catalog hierarchy and mobile illustrations, product filters');
 }finally{await browser?.close();await new Promise(r=>app.server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});

