const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite'),{start}=require('../server/server.cjs'),{open}=require('../server/database.cjs'),{createClient}=require('./api-test-client.cjs');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'schema-migration-')),file=path.join(dir,'bank.sqlite');
 const app=start({port:0,file});await new Promise(r=>app.server.once('listening',r));
 try {const c=createClient('http://127.0.0.1:'+app.server.address().port);const auth=await c.rpc('Auth.zaloguj',['makler','makler123']);assert.equal((await c.rpc('Bank.order',['jan.nowak','TEST',3,{side:'buy',price:12.34}],auth.cookie)).status,200);const order=app.db.read().orders[0];assert.equal((await c.rpc('Bank.handleOrder',[order.id],auth.cookie)).status,200);assert.equal((await c.rpc('Bank.finishOrder',[order.id],auth.cookie)).status,200);}finally{await new Promise(r=>app.server.close(r));}
 let db=open(file);const before=db.read();db.sql.close();
 const old=new DatabaseSync(file);old.exec(`PRAGMA foreign_keys=OFF;PRAGMA user_version=0;
 DROP TRIGGER revoke_blocked_sessions;
 CREATE TABLE old_sessions AS SELECT * FROM Sesje; DROP TABLE Sesje;
 CREATE TABLE Sesje(token TEXT PRIMARY KEY,login TEXT REFERENCES Uzytkownicy(login_uzytkownika),expires INTEGER NOT NULL,idle_expires INTEGER NOT NULL DEFAULT 0,client_id TEXT);
 INSERT INTO Sesje SELECT * FROM old_sessions;DROP TABLE old_sessions;
 CREATE TABLE old_orders AS SELECT id,id_klienta,payload FROM Zlecenia_Maklerskie;DROP TABLE Zlecenia_Maklerskie;
 CREATE TABLE Zlecenia_Maklerskie(id TEXT PRIMARY KEY,id_klienta TEXT REFERENCES Klienci,payload TEXT NOT NULL);
 INSERT INTO Zlecenia_Maklerskie SELECT * FROM old_orders;DROP TABLE old_orders;
 CREATE TABLE Rachunki_Maklerskie(id_rachunku_maklerskiego TEXT PRIMARY KEY,id_klienta TEXT UNIQUE REFERENCES Klienci,wartosc_portfela INTEGER);
 INSERT INTO Rachunki_Maklerskie VALUES('jan.nowak','jan.nowak',0);
 CREATE TABLE Aktywa_Maklerskie(id_aktywa TEXT PRIMARY KEY,id_rachunku_maklerskiego TEXT REFERENCES Rachunki_Maklerskie);
 `);old.close();
 db=open(file);assert.deepEqual(db.read(),before);assert.equal(db.sql.prepare("SELECT count(*) n FROM sqlite_schema WHERE type='table'").get().n,17);assert.deepEqual(db.sql.prepare('PRAGMA foreign_key_check').all(),[]);
 const orderRow=db.sql.prepare('SELECT * FROM Zlecenia_Maklerskie').get();assert.equal(orderRow.limit_ceny,1234);assert.equal(orderRow.id_pracownika_prowadzacego,'makler');assert.equal(orderRow.id_pracownika_zamykajacego,'makler');
 assert.throws(()=>db.sql.prepare('UPDATE Zlecenia_Maklerskie SET id_pracownika_prowadzacego=?').run('nie-ma-takiego'),/FOREIGN KEY/);
 const sessions=db.sql.prepare('SELECT count(*) n FROM Sesje').get().n;assert(sessions>0);db.sql.exec('DELETE FROM Klienci_Bezpieczenstwa');assert.equal(db.sql.prepare('SELECT count(*) n FROM Sesje').get().n,0);db.sql.close();
 assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith('.bak')).length,1);db=open(file);db.sql.close();assert.equal(fs.readdirSync(dir).filter(n=>n.endsWith('.bak')).length,1);
 const guardFile=path.join(dir,'guard.sqlite');const guard=new DatabaseSync(guardFile);guard.exec("CREATE TABLE Aktywa_Maklerskie(id_aktywa TEXT PRIMARY KEY); INSERT INTO Aktywa_Maklerskie VALUES('istniejace-aktywo');");guard.close();assert.throws(()=>open(guardFile),/zawiera dane/);const check=new DatabaseSync(guardFile);assert.equal(check.prepare('SELECT count(*) n FROM Aktywa_Maklerskie').get().n,1);assert.equal(check.prepare('PRAGMA user_version').get().user_version,0);check.close();
 console.log('PASS: 19→17 tables, backup with WAL, unchanged bank data, broker relations, session cascade, idempotent restart, rollback protects nonempty legacy assets');
})().catch(error=>{console.error(error);process.exitCode=1;});
