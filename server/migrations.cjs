const path = require('node:path');
const ORDER_COLUMNS = {
  id_pracownika_tworzacego: 'TEXT REFERENCES Pracownicy(id_pracownika)',
  id_pracownika_prowadzacego: 'TEXT REFERENCES Pracownicy(id_pracownika)',
  id_pracownika_zamykajacego: 'TEXT REFERENCES Pracownicy(id_pracownika)',
  symbol: 'TEXT', ilosc: 'INTEGER CHECK(ilosc>0)', strona: "TEXT CHECK(strona IN ('buy','sell'))",
  limit_ceny: 'INTEGER CHECK(limit_ceny>0)', status: 'TEXT', data_zlozenia: 'TEXT'
};
function migrate(sql, file) {
  if (sql.prepare('PRAGMA user_version').get().user_version >= 1) return;
  const has = name => !!sql.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name=?").get(name);
  const oldTables = has('Aktywa_Maklerskie') || has('Rachunki_Maklerskie');
  const sessionNeedsLink = !sql.prepare('PRAGMA foreign_key_list(Sesje)').all().some(f => f.from === 'client_id');
  const columns = new Set(sql.prepare('PRAGMA table_info(Zlecenia_Maklerskie)').all().map(c => c.name));
  const legacy = oldTables || sessionNeedsLink || !columns.has('symbol');
  if (legacy) {
    // A SQLite snapshot includes committed WAL data, unlike copying the .sqlite file.
    const destination = path.resolve(file) + '.before-schema-v1-' + Date.now() + '.bak';
    sql.prepare('VACUUM INTO ?').run(destination);
    console.log('Kopia bazy przed zmianą struktury: ' + destination);
  }
  sql.exec('BEGIN IMMEDIATE');
  try {
    if (has('Aktywa_Maklerskie') && sql.prepare('SELECT 1 FROM Aktywa_Maklerskie LIMIT 1').get()) throw Error('Stara tabela aktywów zawiera dane. Migracja przerwana, dane zachowane.');
    if (has('Rachunki_Maklerskie') && sql.prepare('SELECT 1 FROM Rachunki_Maklerskie WHERE COALESCE(wartosc_portfela,0)<>0 LIMIT 1').get()) throw Error('Stare rachunki maklerskie zawierają środki. Migracja przerwana, dane zachowane.');
    sql.exec('DROP TABLE IF EXISTS Aktywa_Maklerskie; DROP TABLE IF EXISTS Rachunki_Maklerskie;');
    for (const [name, type] of Object.entries(ORDER_COLUMNS)) if (!columns.has(name)) sql.exec(`ALTER TABLE Zlecenia_Maklerskie ADD COLUMN ${name} ${type}`);
    const employee = login => login && sql.prepare('SELECT 1 FROM Pracownicy WHERE id_pracownika=?').get(login) ? login : null;
    const update = sql.prepare('UPDATE Zlecenia_Maklerskie SET id_pracownika_tworzacego=?,id_pracownika_prowadzacego=?,id_pracownika_zamykajacego=?,symbol=?,ilosc=?,strona=?,limit_ceny=?,status=?,data_zlozenia=? WHERE id=?');
    for (const row of sql.prepare('SELECT id,payload FROM Zlecenia_Maklerskie').all()) {
      const order = JSON.parse(row.payload);
      update.run(employee(order.createdBy), employee(order.assignedTo), employee(order.closedBy), order.symbol ?? null, order.quantity ?? null, order.side || 'buy', order.price == null ? null : Math.round(order.price * 100), order.status ?? null, order.date ?? null, row.id);
    }
    if (sessionNeedsLink) {
      sql.exec(`DROP TRIGGER IF EXISTS revoke_blocked_sessions;
        CREATE TABLE Sesje_v1(token TEXT PRIMARY KEY,login TEXT NOT NULL REFERENCES Uzytkownicy(login_uzytkownika),expires INTEGER NOT NULL,idle_expires INTEGER NOT NULL DEFAULT 0,client_id TEXT NOT NULL REFERENCES Klienci_Bezpieczenstwa(id) ON DELETE CASCADE);
        INSERT INTO Sesje_v1 SELECT s.token,s.login,s.expires,s.idle_expires,s.client_id FROM Sesje s JOIN Klienci_Bezpieczenstwa k ON k.id=s.client_id JOIN Uzytkownicy u ON u.login_uzytkownika=s.login;
        DROP TABLE Sesje; ALTER TABLE Sesje_v1 RENAME TO Sesje;
        CREATE INDEX sesje_expiry ON Sesje(expires);
        CREATE TRIGGER revoke_blocked_sessions AFTER UPDATE OF czy_aktywny ON Uzytkownicy WHEN NEW.czy_aktywny=0 BEGIN DELETE FROM Sesje WHERE login=NEW.login_uzytkownika; END;`);
    }
    sql.exec(`CREATE INDEX IF NOT EXISTS sesje_client ON Sesje(client_id);
      CREATE INDEX IF NOT EXISTS zlecenia_klient ON Zlecenia_Maklerskie(id_klienta);
      CREATE INDEX IF NOT EXISTS zlecenia_prowadzacy ON Zlecenia_Maklerskie(id_pracownika_prowadzacego);
      CREATE INDEX IF NOT EXISTS odbiorcy_klient ON Odbiorcy(id_klienta);
      CREATE INDEX IF NOT EXISTS wnioski_klient ON Wnioski_Pozyczkowe(id_klienta);
      CREATE INDEX IF NOT EXISTS raty_pozyczka ON Harmonogram_Splat(id_pozyczki,numer_raty);`);
    if (sql.prepare('PRAGMA foreign_key_check').all().length) throw Error('Błędne relacje w bazie. Migracja wycofana.');
    sql.exec('PRAGMA user_version=1; COMMIT');
  } catch (error) { sql.exec('ROLLBACK'); throw error; }
}
module.exports = { migrate };
