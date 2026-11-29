const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const cents = (n) => Math.round((n || 0) * 100);
function hash(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `scrypt:${salt}:${crypto.scryptSync(password, salt, 64).toString("hex")}`;
}
function verify(password, encoded) {
  if (typeof encoded !== "string" || !/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded)) return false;
  const [, salt, digest] = encoded.split(":");
  const actual = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(digest, "hex"));
}
function verifyAsync(password, encoded) {
  if (typeof encoded !== "string" || !/^scrypt:[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded)) return Promise.resolve(false);
  const [, salt, digest] = encoded.split(":");
  return new Promise((resolve, reject) => crypto.scrypt(password, salt, 64, (error, actual) => error ? reject(error) : resolve(crypto.timingSafeEqual(actual, Buffer.from(digest, "hex")))));
}
function open(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 448 });
  const sql = new DatabaseSync(file);
  sql.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
  sql.exec(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  sql.exec("PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF;");
  const sessionColumns = new Set(sql.prepare("PRAGMA table_info(Sesje)").all().map((c) => c.name));
  for (const [name, type] of [["idle_expires", "INTEGER NOT NULL DEFAULT 0"], ["client_id", "TEXT"]]) if (!sessionColumns.has(name)) sql.exec(`ALTER TABLE Sesje ADD COLUMN ${name} ${type}`);
  try { require("./migrations.cjs").migrate(sql, file); }
  catch (error) { sql.close(); throw error; }
  try {
    fs.chmodSync(file, 384);
  } catch {
  }
  const all = (t) => sql.prepare(`SELECT * FROM ${t}`).all();
  function put(t, values, key) {
    const names = Object.keys(values);
    sql.prepare(`INSERT INTO ${t} (${names.join(",")}) VALUES (${names.map(() => "?").join(",")}) ON CONFLICT(${key || names[0]}) DO UPDATE SET ${names.slice(1).map((n) => `${n}=excluded.${n}`).join(",")}`).run(...Object.values(values).map((v) => v ?? null));
  }
  function read() {
    if (!sql.prepare("SELECT 1 FROM Uzytkownicy LIMIT 1").get()) return null;
    const accounts = new Map(all("Rachunki").map((a) => [a.id_klienta, a]));
    const clients=new Map(all('Klienci').map(p=>[p.id_uzytkownika,p]));
    const employees=new Map(all('Pracownicy').map(p=>[p.id_uzytkownika,p]));
    return { demoRecipientVersion: 1, users: all("Uzytkownicy").map((u) => {
      const person=clients.get(u.id_uzytkownika)||employees.get(u.id_uzytkownika);
      const a = accounts.get(clients.get(u.id_uzytkownika)?.id_klienta);
      return { ...JSON.parse(u.payload), ...(person?{imie:person.imie,nazwisko:person.nazwisko}:{}), login: u.login_uzytkownika, haslo: u.haslo_uzytkownika, rola: u.id_roli, blocked: !u.czy_aktywny, ...a ? { rachunek: a.numer_konta, saldo: a.saldo_biezace / 100 } : {} };
    }), operations: all("Operacje").map((r) => ({ ...JSON.parse(r.payload), value: r.kwota / 100, title: r.tytul_przelewu })), recipients: all("Odbiorcy").map((r) => ({ ...JSON.parse(r.payload), name: r.nazwa_odbiorcy, account: r.numer_konta_odbiorcy })), loans: all("Wnioski_Pozyczkowe").map((r) => ({ ...JSON.parse(r.payload), status: r.status_wniosku, employee: r.id_pracownika })), orders: all("Zlecenia_Maklerskie").map((r) => ({ ...JSON.parse(r.payload), client:r.id_klienta, createdBy:r.id_pracownika_tworzacego || undefined, assignedTo:r.id_pracownika_prowadzacego || undefined, closedBy:r.id_pracownika_zamykajacego || undefined, symbol:r.symbol, quantity:r.ilosc, side:r.strona, price:r.limit_ceny==null?null:r.limit_ceny/100, status:r.status, date:r.data_zlozenia })) };
  }
  function save(db) {
    for (const [id, name] of Object.entries({ klient: "Klient", admin: "Administrator", obsluga: "Obsługa klienta", doradca: "Doradca kredytowy", makler: "Makler" })) put("RoleKont", { id_roli: id, nazwa_roli: name });
    for (const u of db.users) {
      const stored = sql.prepare("SELECT haslo_uzytkownika hash FROM Uzytkownicy WHERE login_uzytkownika=?").get(u.login);
      if (!stored || stored.hash !== u.haslo) u.haslo = hash(u.haslo);
      const { haslo, ...profile } = u;
      put("Uzytkownicy", { id_uzytkownika: u.login, id_roli: u.rola, login_uzytkownika: u.login, haslo_uzytkownika: haslo, czy_aktywny: u.blocked ? 0 : 1, payload: JSON.stringify(profile) });
      if (u.rola === "klient") {
        put("Klienci", { id_klienta: u.login, id_uzytkownika: u.login, imie: u.imie, nazwisko: u.nazwisko, czy_aktywny: u.blocked ? 0 : 1 });
        put("Rachunki", { id_rachunku: u.login, id_klienta: u.login, numer_konta: u.rachunek, saldo_biezace: cents(u.saldo), dostepne_srodki: cents(u.saldo), waluta: "PLN", czy_aktywny: u.blocked ? 0 : 1 });
      } else put("Pracownicy", { id_pracownika: u.login, id_uzytkownika: u.login, imie: u.imie, nazwisko: u.nazwisko, stanowisko: u.rola, czy_aktywny: u.blocked ? 0 : 1 });
    }
    const client = (login) => db.users.some((u) => u.login === login && u.rola === "klient") ? login : null;
    for (const o of db.operations) put("Operacje", { id_operacji: o.id, id_rachunku_zrodlowego: client(o.from), id_rachunku_docelowego: client(o.to), typ_operacji: o.from === "bank" ? "Wypłata pożyczki" : o.to === "bank" ? "Spłata raty" : "Przelew", kwota: cents(o.value), data_operacji: o.date, tytul_przelewu: o.title, payload: JSON.stringify(o) });
    const ids = new Set(db.recipients.map((r) => r.id));
    for (const r of all("Odbiorcy")) if (!ids.has(r.id_odbiorcy)) sql.prepare("DELETE FROM Odbiorcy WHERE id_odbiorcy=?").run(r.id_odbiorcy);
    for (const r of db.recipients) put("Odbiorcy", { id_odbiorcy: r.id, id_klienta: r.owner, nazwa_odbiorcy: r.name, numer_konta_odbiorcy: r.account, payload: JSON.stringify(r) });
    for (const l of db.loans) {
      const old = sql.prepare("SELECT status_wniosku FROM Wnioski_Pozyczkowe WHERE id_wniosku=?").get(l.id);
      put("Wnioski_Pozyczkowe", { id_wniosku: l.id, id_klienta: l.owner, id_pracownika: l.employee || null, wnioskowana_kwota: cents(l.value), status_wniosku: l.status, data_zlozenia: l.date, payload: JSON.stringify(l) });
      if (old?.status_wniosku !== l.status) sql.prepare("INSERT INTO Historia_Statusow_Wnioskow(id_wniosku,stary_status,nowy_status,data_zmiany) VALUES(?,?,?,?)").run(l.id, old?.status_wniosku || null, l.status, (/* @__PURE__ */ new Date()).toISOString());
      if (["Zaakceptowany", "Spłacony"].includes(l.status)) {
        put("Pozyczki", { id_pozyczki: l.id, id_wniosku: l.id, id_rachunku: l.owner, kwota_calkowita: cents(l.total), kapital_do_splaty: Math.max(0, cents(l.total) - cents(l.paid)), wysokosc_raty: cents(l.payment) });
        const totalCents = cents(l.total), base = Math.floor(totalCents / l.months), extra = totalCents % l.months;
        for (let i = 1; i <= l.months; i++) {
          const date = new Date(l.approvedAt || l.date);
          const monthEnd = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + i + 1, 0));
          date.setUTCFullYear(monthEnd.getUTCFullYear(), monthEnd.getUTCMonth(), Math.min(date.getUTCDate(), monthEnd.getUTCDate()));
          put("Harmonogram_Splat", { id_raty: l.id + ":" + i, id_pozyczki: l.id, numer_raty: i, data_wymagalnosci: date.toISOString(), kwota_raty: base + (i <= extra ? 1 : 0), status_oplacenia: i <= (l.installmentsPaid || 0) ? "Opłacona" : "Oczekująca" });
        }
      }
    }
    for (const o of db.orders) put("Zlecenia_Maklerskie", { id: o.id, id_klienta: o.client, id_pracownika_tworzacego: o.createdBy || null, id_pracownika_prowadzacego: o.assignedTo || null, id_pracownika_zamykajacego: o.closedBy || null, symbol: o.symbol, ilosc: o.quantity, strona: o.side, limit_ceny: o.price == null ? null : cents(o.price), status: o.status, data_zlozenia: o.date, payload: JSON.stringify(o) });
  }
  return { sql, read, save, hash, verify, transaction(fn) {
    sql.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      sql.exec("COMMIT");
      return result;
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  } };
}
module.exports = { open, hash, verify, verifyAsync };
