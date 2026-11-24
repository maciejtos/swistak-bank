const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {start}=require('../server/server.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'swistak-db-test-')),file=path.join(dir,'test.sqlite');
 let app=start({port:0,file});await new Promise(r=>app.server.once('listening',r));let base=`http://127.0.0.1:${app.server.address().port}`;
 const client=require('./api-test-client.cjs').createClient(()=>base),rpc=client.rpc;
 const login=async(name,pwd)=>{const r=await rpc('Auth.zaloguj',[name,pwd]);assert.equal(r.result,true);assert.match(r.cookie,/swistak_session=/);return r.cookie;};
 try{
  assert.equal((await rpc('Bank.data')).status,401);
  const jan=await login('jan.nowak','jan123');let before=(await rpc('Bank.data',[],jan)).result;
  assert.equal(before.current.saldo,5000);assert(!JSON.stringify(before).includes('scrypt:'));
  assert.equal((await rpc('Auth.zarejestruj',['Ala','Testowa','Testowa-2026!'])).result,'ala.testowa');
  const ala=await login('ala.testowa','Testowa-2026!'),target=(await rpc('Auth.biezacy',[],ala)).result.rachunek;
  assert.equal((await rpc('Bank.transfer',[{kwota:125.35,rachunek:target,odbiorca:'Ala',tytul:'Test bazy'}],jan)).status,200);
  assert.equal((await rpc('Auth.biezacy',[],jan)).result.saldo,4874.65);assert.equal((await rpc('Auth.biezacy',[],ala)).result.saldo,125.35);
  const count=app.db.sql.prepare('SELECT count(*) n FROM Operacje').get().n;
  assert.equal((await rpc('Bank.transfer',[{kwota:999999,rachunek:target,odbiorca:'Ala',tytul:'Brak środków'}],jan)).status,400);assert.equal(app.db.sql.prepare('SELECT count(*) n FROM Operacje').get().n,count);
  assert.equal((await rpc('Bank.toggle',['admin'],jan)).status,403);
  await rpc('Bank.loan',[1000,12,'Test pożyczki'],jan);const loan=(await rpc('Bank.data',[],jan)).result.loans[0];
  const obsluga=await login('obsluga','obsluga123');assert.equal((await rpc('Bank.handle',[loan.id],obsluga)).status,200);
  const doradca=await login('doradca','doradca123');assert.equal((await rpc('Bank.decide',[loan.id,'Zaakceptowany'],doradca)).status,200);
  assert.equal(app.db.sql.prepare('SELECT count(*) n FROM Harmonogram_Splat').get().n,12);
  assert.equal((await rpc('Bank.repayLoan',[loan.id],jan)).status,200);
  assert.equal(app.db.sql.prepare("SELECT count(*) n FROM Harmonogram_Splat WHERE status_oplacenia='Opłacona'").get().n,1);
  assert.equal(app.db.sql.prepare('SELECT count(*) n FROM Historia_Statusow_Wnioskow').get().n,3);
  assert.equal(app.db.sql.prepare('SELECT id_pracownika FROM Wnioski_Pozyczkowe').get().id_pracownika,'doradca');
  assert.equal(app.db.sql.prepare('PRAGMA foreign_key_check').all().length,0);
  assert(app.db.sql.prepare('SELECT haslo_uzytkownika FROM Uzytkownicy').all().every(u=>u.haslo_uzytkownika.startsWith('scrypt:')));
  assert.equal((await fetch(base+'/server/bank-core.js')).status,404);assert.equal((await fetch(base+'/data/swistak.sqlite')).status,404);
  const cross=await fetch(base+'/api/rpc',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.com'},body:'{}'});assert.equal(cross.status,403);
  await rpc('Auth.wyloguj',[],ala);assert.equal((await rpc('Auth.biezacy',[],ala)).result,null);
  const balance=(await rpc('Auth.biezacy',[],jan)).result.saldo;
  await new Promise(r=>app.server.close(r));app=start({port:0,file});await new Promise(r=>app.server.once('listening',r));base=`http://127.0.0.1:${app.server.address().port}`;
  assert.equal((await rpc('Auth.biezacy',[],jan)).result.saldo,balance);
  assert.equal((await rpc('Auth.biezacy',[],await login('ala.testowa','Testowa-2026!'))).result.saldo,125.35);
  console.log('PASS: logowanie, rejestracja, przelew, wycofanie błędnej operacji, role, pożyczka, raty, historia, klucze obce, hasła, ochrona plików, wylogowanie i trwałość po restarcie.');
 }finally{await new Promise(r=>app.server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
