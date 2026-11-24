const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../server/server.cjs'),{digest}=require('../server/security.cjs'),{createClient}=require('./api-test-client.cjs');
(async()=>{
 const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'swistak-security-')),'test.sqlite');let app=start({port:0,file});await new Promise(r=>app.server.once('listening',r));let base=`http://127.0.0.1:${app.server.address().port}`;
 const client=createClient(()=>base);await client.bootstrap();
 const raw=(body,headers={})=>fetch(base+'/api/rpc',{method:'POST',headers:{'Content-Type':'application/json',cookie:client.cookie,'X-CSRF-Token':client.csrf,...headers},body:typeof body==='string'?body:JSON.stringify(body)});
 try{
  assert.equal((await raw({method:'Auth.biezacy'},{'X-CSRF-Token':''})).status,403);
  assert.equal((await raw({method:'Auth.biezacy'},{Origin:'https://obca.example'})).status,403);
  assert.equal((await raw({method:'Auth.biezacy'},{'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await raw('{bad')).status,400);
  assert.equal((await raw({method:'Auth.biezacy',padding:'x'.repeat(40000)})).status,413);
  assert.equal((await client.rpc('Bank.data')).status,401);
  assert.equal((await client.rpc('Bank.data.extra')).status,404);
  assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','jan123',null])).code,'captcha');
  let task=await client.challenge('login'),proof=client.solve(task);
  assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','jan123',{...proof,answer:'NO'}])).code,'captcha');
  assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','jan123',proof])).code,'captcha');
  task=await client.challenge('register');assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','jan123',client.solve(task)])).code,'captcha');
  task=await client.challenge('login');app.db.sql.prepare('UPDATE Wyzwania_Captcha SET expires=0 WHERE id=?').run(task.id);assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','jan123',client.solve(task)])).code,'captcha');
  let login=await client.rpc('Auth.zaloguj',['jan.nowak','jan123']),cookie=login.cookie;assert.equal(login.result,true);
  const token=cookie.split('=')[1];assert(!app.db.sql.prepare('SELECT 1 FROM Sesje WHERE token=?').get(token));assert(app.db.sql.prepare('SELECT 1 FROM Sesje WHERE token=?').get(digest(token)));
  const second=createClient(()=>base);await second.bootstrap();assert.equal((await second.rpc('Bank.data',[],cookie)).status,401);
  assert.equal((await client.rpc('Bank.employee',['x','password123','admin'],cookie)).status,403);
  assert.equal((await client.rpc('Bank.transfer',[{kwota:1,rachunek:'PL61109010140000071219812874',odbiorca:'Jan',tytul:'Test',rola:'admin'}],cookie)).status,400);
  app.db.sql.exec("CREATE TEMP TRIGGER fail_recipient BEFORE INSERT ON Odbiorcy BEGIN SELECT RAISE(ABORT,'PRIVATE_DATABASE_DETAIL'); END;");
  const failure=await client.rpc('Bank.recipient',['Test','PL61109010140000071219812874'],cookie);assert.equal(failure.status,500);assert(!JSON.stringify(failure).includes('PRIVATE_DATABASE_DETAIL'));app.db.sql.exec('DROP TRIGGER fail_recipient');
  app.db.sql.prepare('UPDATE Sesje SET idle_expires=0 WHERE token=?').run(digest(token));assert.equal((await client.rpc('Bank.data',[],cookie)).status,401);
  login=await client.rpc('Auth.zaloguj',['jan.nowak','jan123']);cookie=login.cookie;
  const rotated=await client.rpc('Auth.zaloguj',['jan.nowak','jan123'],cookie);assert.equal(rotated.result,true);assert.notEqual(rotated.cookie,cookie);assert.equal((await client.rpc('Bank.data',[],cookie)).status,401);cookie=rotated.cookie;
  app.db.sql.prepare("UPDATE Uzytkownicy SET czy_aktywny=0 WHERE login_uzytkownika='jan.nowak'").run();assert.equal((await client.rpc('Bank.data',[],cookie)).status,401);assert.equal(app.db.sql.prepare("SELECT count(*) n FROM Sesje WHERE login='jan.nowak'").get().n,0);
  app.db.sql.prepare("UPDATE Uzytkownicy SET czy_aktywny=1 WHERE login_uzytkownika='jan.nowak'").run();
  let limited;for(let i=0;i<15;i++){limited=await client.rpc('Auth.zaloguj',['jan.nowak','wrong',null]);if(limited.status===429)break;}assert.equal(limited.status,429);
  await new Promise(r=>app.server.close(r));app=start({port:0,file});await new Promise(r=>app.server.once('listening',r));base=`http://127.0.0.1:${app.server.address().port}`;
  assert.equal((await client.rpc('Auth.zaloguj',['jan.nowak','wrong',null])).status,429);
  assert.equal(app.db.sql.prepare('PRAGMA foreign_key_check').all().length,0);
  console.log('PASS: CSRF, obce źródło, rozmiar JSON, role, CAPTCHA jednorazowa/wygasła/przypisana do formularza, sesje haszowane i związane z przeglądarką, wygaśnięcie, rotacja, blokada konta, bezpieczne błędy i trwały limit prób.');
 }finally{await new Promise(r=>app.server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1});
