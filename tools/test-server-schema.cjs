const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { start } = require('../server/server.cjs');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'swistak-server-schema-'));
const app = start({ port: 0, file: path.join(folder, 'fresh.sqlite') });
app.server.once('listening', () => {
  try {
    assert(app.db.sql.prepare('SELECT login_uzytkownika FROM Uzytkownicy WHERE login_uzytkownika=?').get('jan.nowak'));
    assert(app.db.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='Zlecenia_Maklerskie'").get());
    console.log('PASS: bank server starts and seeds a database with the current schema.');
  } finally { app.server.close(); }
});
app.server.once('error', (error) => { console.error(error); process.exitCode = 1; });
