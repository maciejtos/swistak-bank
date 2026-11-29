(() => {
  const key = "swistak_bank_v1", roles = { klient: "Klient", admin: "Administrator", obsluga: "Obsługa klienta", doradca: "Doradca kredytowy", makler: "Makler" }, cardDefaults = Object.freeze({ issued: false, frozen: false, dailyLimit: 1e3 });
  function read() {
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const db = JSON.parse(saved);
        if (!db || !Array.isArray(db.users) || !["operations", "recipients", "loans", "orders"].every((k) => Array.isArray(db[k])) || !db.users.every((u) => u && typeof u.login === "string" && Object.hasOwn(roles, u.rola) && Number.isFinite(u.saldo))) throw Error("format");
        return seedDemoRecipient(db);
      } catch {
        const message = "Nie można odczytać zapisanych danych konta. Zachowano je bez zmian. Przywróć kopię danych przed dalszą pracą.";
        if (!document.getElementById("storage-error")) {
          const notice = document.createElement("p");
          notice.id = "storage-error";
          notice.className = "error";
          notice.setAttribute("role", "alert");
          notice.textContent = message;
          (document.querySelector("main") || document.body).prepend(notice);
        }
        throw Error(message);
      }
    }
    const users = JSON.parse(localStorage.getItem("swistak_konta") || "null") || [{ login: "admin", haslo: "admin123", imie: "Administrator", nazwisko: "", rola: "admin", rachunek: "PL00000000000000000000000001", saldo: 1e5 }, { login: "jan.nowak", haslo: "jan123", imie: "Jan", nazwisko: "Nowak", rola: "klient", rachunek: "PL61109010140000071219812874", saldo: 5e3 }];
    for (const [login, rola] of [["obsluga", "obsluga"], ["doradca", "doradca"], ["makler", "makler"]]) users.some((u) => u.login === login) || users.push({ login, haslo: login + "123", imie: roles[rola], nazwisko: "", rola, rachunek: "", saldo: 0 });
    return seedDemoRecipient({ users, operations: [], recipients: [], loans: [], orders: [] });
  }
  function seedDemoRecipient(db) {
    if (db.demoRecipientVersion === 1 || !db.users.some((u) => u.login === "jan.nowak" && u.rola === "klient")) return db;
    const body = "999900000000000000000001";
    let remainder = 0;
    for (const digit of body + "252100") remainder = (remainder * 10 + Number(digit)) % 97;
    const number = "PL" + String(98 - remainder).padStart(2, "0") + body;
    return db.recipients ||= [], db.recipients.some((r) => r.owner === "jan.nowak" && r.account === number) || db.recipients.push({ id: "demo-recipient-ola", owner: "jan.nowak", name: "Ola - odbiorca testowy", icon: "👤", account: number }), db.demoRecipientVersion = 1, localStorage.setItem(key, JSON.stringify(db)), db;
  }
  const save = (db) => localStorage.setItem(key, JSON.stringify(db)), me = (db) => db.users.find((u) => u.login === sessionStorage.getItem("swistak_sesja") && !u.blocked);
  function requireUser(db, allowed) {
    const u = me(db);
    if (!u || allowed && !allowed.includes(u.rola)) throw Error("Brak uprawnień.");
    return u;
  }
  function money(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0 || n > 1e10 || Math.abs(n * 100 - Math.round(n * 100)) > 1e-4) throw Error("Podaj dodatnią kwotę z maksymalnie dwoma miejscami po przecinku.");
    return Math.round(n * 100);
  }
  const amount = (n) => Math.round(n * 100);
  function account(value) {
    const s = value.replace(/\s/g, "").toUpperCase();
    if (!/^PL\d{26}$/.test(s)) throw Error("Podaj polski numer rachunku: PL i 26 cyfr.");
    let remainder = 0;
    for (const digit of s.slice(4) + "2521" + s.slice(2, 4)) remainder = (remainder * 10 + Number(digit)) % 97;
    if (remainder !== 1) throw Error("Nieprawidłowa suma kontrolna rachunku.");
    return s;
  }
  function newAccount() {
    let body = "";
    while (body.length < 24) {
      const random = new Uint32Array(24);
      crypto.getRandomValues(random);
      for (const value of random) if (value < 4294967290 && body.length < 24) body += value % 10;
    }
    let r = 0;
    for (const d of body + "252100") r = (r * 10 + Number(d)) % 97;
    return "PL" + String(98 - r).padStart(2, "0") + body;
  }
  function transact(fn) {
    const db = read(), result = fn(db);
    return save(db), result;
  }
  window.Auth = { zaloguj(login, haslo) {
    const db = read(), u = db.users.find((u2) => u2.login === login.trim().toLowerCase() && u2.haslo === haslo && !u2.blocked);
    return u ? (save(db), sessionStorage.setItem("swistak_sesja", u.login), true) : false;
  }, zarejestruj(imie, nazwisko, haslo) {
    return transact((db) => {
      if (!imie.trim() || !nazwisko.trim() || !haslo) throw Error("Wypełnij wszystkie pola.");
      if (typeof haslo !== "string" || haslo.length < 10 || haslo.trim().length < 10) throw Error("Hasło musi mieć co najmniej 10 znaków innych niż same spacje.");
      if (haslo.length > 128) throw Error("Hasło może mieć maksymalnie 128 znaków.");
      if (imie.trim().length > 60 || nazwisko.trim().length > 80) throw Error("Imię lub nazwisko jest za długie.");
      const login = (imie.trim() + "." + nazwisko.trim()).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/\s/g, "");
      if (!/^[a-z0-9][a-z0-9.-]*\.[a-z0-9][a-z0-9.-]*$/.test(login) || login.length > 80) throw Error("Podaj imię i nazwisko umożliwiające utworzenie loginu.");
      if (db.users.some((u) => u.login === login)) return null;
      let number;
      for (let attempt = 0; attempt < 20; attempt++) {
        number = newAccount();
        if (!db.users.some((u) => u.rachunek === number)) break;
      }
      if (db.users.some((u) => u.rachunek === number)) throw Error("Nie udało się nadać unikalnego numeru rachunku. Spróbuj ponownie.");
      db.users.push({ login, haslo, imie: imie.trim(), nazwisko: nazwisko.trim(), rola: "klient", rachunek: number, saldo: 0 });
      return login;
    });
  }, biezacy() {
    const user = me(read());
    if (!user) return null;
    const { haslo, ...profile } = user;
    return profile;
  }, wymagajLogowania() {
    this.biezacy() || (location.href = "logowanie.html");
  }, wyloguj() {
    sessionStorage.removeItem("swistak_sesja");
  } }, window.Bank = { roles, account, applyCard(type, settings = {}) {
    return transact((db) => {
      const u = requireUser(db, ["klient"]);
      if (!["debit", "credit"].includes(type)) throw Error("Wybierz rodzaj karty.");
      if (type === "debit") {
        if (u.card?.issued || u.debitCardApplication) throw Error("Masz już kartę debetową.");
        const application = { id: crypto.randomUUID(), type, date: (/* @__PURE__ */ new Date()).toISOString(), status: "Wydana" };
        u.debitCardApplication = application;
        u.card = { ...cardDefaults, ...u.card, issued: true };
        return { ...application };
      }
      if (u.creditCardApplication) throw Error("Wniosek o kartę kredytową został już złożony.");
      if (!settings || typeof settings !== "object") throw Error("Podaj wnioskowany limit karty.");
      const limit = Number(settings.limit);
      if (!Number.isInteger(limit) || limit < 1e3 || limit > 2e4 || limit % 100) throw Error("Podaj limit od 1000 do 20 000 zł, co 100 zł.");
      u.creditCardApplication = { id: crypto.randomUUID(), type, date: (/* @__PURE__ */ new Date()).toISOString(), status: "Przyjęty", limit };
      return { ...u.creditCardApplication };
    });
  }, setCard(settings) {
    return transact((db) => {
      const u = requireUser(db, ["klient"]);
      if (!u.card?.issued) throw Error("Najpierw złóż wniosek o kartę debetową.");
      if (!settings || typeof settings != "object") throw Error("Nieprawidłowe ustawienia karty.");
      const card = { ...cardDefaults, ...u.card };
      if (Object.hasOwn(settings, "frozen")) {
        if (typeof settings.frozen != "boolean") throw Error("Nieprawidłowy status karty.");
        card.frozen = settings.frozen;
      }
      if (Object.hasOwn(settings, "dailyLimit")) {
        const limit = Number(settings.dailyLimit);
        if (!Number.isFinite(limit) || limit < 0 || limit > 1e4 || Math.abs(limit * 100 - Math.round(limit * 100)) > 1e-4) throw Error("Limit karty musi wynosić od 0 do 10 000 zł, z maksymalnie dwoma miejscami po przecinku.");
        card.dailyLimit = Math.round(limit * 100) / 100;
      }
      return u.card = card, { ...card };
    });
  }, quote(value, months) {
    const principal = money(value) / 100, n = Number(months);
    if (!Number.isInteger(n) || n < 1 || n > 120) throw Error("Okres musi wynosić 1-120 miesięcy.");
    const rate = 0.08 / 12, exact = principal * rate / (1 - Math.pow(1 + rate, -n));
    const totalCents = Math.max(amount(principal), Math.round(exact * n * 100));
    return { payment: Math.ceil(totalCents / n) / 100, total: totalCents / 100, rate: 8 };
  }, cancelLoan(id) {
    transact((db) => {
      const u = requireUser(db, ["klient"]), l = db.loans.find((l2) => l2.id === id && l2.owner === u.login);
      if (!l || !["Nowy", "W trakcie obsługi"].includes(l.status)) throw Error("Nie można wycofać wniosku.");
      l.status = "Wycofany";
    });
  }, repayLoan(id) {
    transact((db) => {
      const u = requireUser(db, ["klient"]), l = db.loans.find((l2) => l2.id === id && l2.owner === u.login);
      if (!l || l.status !== "Zaakceptowany") throw Error("Pożyczka nie jest aktywna.");
      const q = l.total ? null : this.quote(l.value, l.months), total = amount(l.total || q.total), paid = amount(l.paid || 0), installment = amount(l.payment || q?.payment || 0.01), completed = l.installmentsPaid ?? Math.floor(paid / installment), remaining = Math.max(1, l.months - completed), due = total - paid, cents = Math.ceil(due / remaining);
      if (cents <= 0) throw Error("Pożyczka została spłacona.");
      if (amount(u.saldo) < cents) throw Error("Brak środków na ratę.");
      u.saldo = (amount(u.saldo) - cents) / 100, l.paid = (paid + cents) / 100, l.installmentsPaid = completed + 1, paid + cents >= total && (l.status = "Spłacony"), db.operations.push({ id: crypto.randomUUID(), date: (/* @__PURE__ */ new Date()).toISOString(), from: u.login, to: "bank", account: u.rachunek, name: "Świstak Bank", title: "Spłata raty pożyczki", value: cents / 100 });
    });
  }, data() {
    const db = read(), u = requireUser(db);
    const { haslo, ...profile } = u;
    const current = { ...profile, card: { ...cardDefaults, ...u.card } };
    if (u.rola === "klient") {
      const operations = db.operations.filter((o) => o.from === u.login || o.to === u.login);
      const participants = new Set(operations.flatMap((o) => [o.from, o.to]));
      return {
        users: db.users.filter((person) => person.login === u.login || participants.has(person.login)).map((person) => person.login === u.login ? profile : { login: person.login, imie: person.imie, nazwisko: person.nazwisko, rachunek: person.rachunek }),
        operations,
        recipients: db.recipients.filter((r) => r.owner === u.login),
        loans: db.loans.filter((l) => l.owner === u.login),
        orders: db.orders.filter((o) => o.client === u.login),
        current
      };
    }
    return { ...db, users: db.users.map(({ haslo: haslo2, ...u2 }) => u2), current };
  }, transfer(values) {
    return transact((db) => {
      const u = requireUser(db, ["klient"]), cents = money(values.kwota), target = account(values.rachunek);
      if (!values.odbiorca.trim() || !values.tytul.trim()) throw Error("Wypełnij odbiorcę i tytuł.");
      if (values.odbiorca.trim().length > 100 || values.tytul.trim().length > 160) throw Error("Nazwa odbiorcy może mieć do 100 znaków, a tytuł do 160 znaków.");
      if (target === u.rachunek) throw Error("Wybierz inny rachunek.");
      if (cents > amount(u.saldo)) throw Error("Brak wystarczających środków.");
      const recipient = db.users.find((x) => x.rachunek === target);
      if (recipient?.blocked) throw Error("Rachunek odbiorcy jest zablokowany.");
      u.saldo = (amount(u.saldo) - cents) / 100, recipient && (recipient.saldo = (amount(recipient.saldo) + cents) / 100), db.operations.push({ id: crypto.randomUUID(), date: (/* @__PURE__ */ new Date()).toISOString(), from: u.login, to: recipient?.login || null, account: target, name: values.odbiorca.trim(), senderName: [u.imie, u.nazwisko].filter(Boolean).join(" "), senderAccount: u.rachunek, title: values.tytul.trim(), value: cents / 100 });
    });
  }, recipient(name, number, icon = "👤") {
    transact((db) => {
      const u = requireUser(db, ["klient"]);
      if (!name.trim() || name.trim().length > 100) throw Error("Podaj nazwę odbiorcy o długości do 100 znaków.");
      const normalized = account(number);
      if (db.recipients.some((r) => r.owner === u.login && r.account === normalized)) throw Error("Ten rachunek jest już na liście odbiorców.");
      db.recipients.push({ id: crypto.randomUUID(), owner: u.login, name: name.trim(), icon: ["👤", "🏠", "❤️", "🎓", "💼"].includes(icon) ? icon : "👤", account: normalized });
    });
  }, removeRecipient(id) {
    transact((db) => {
      const u = requireUser(db, ["klient"]);
      if (!db.recipients.some((r) => r.id === id && r.owner === u.login)) throw Error("Nie znaleziono odbiorcy.");
      db.recipients = db.recipients.filter((r) => r.id !== id || r.owner !== u.login);
    });
  }, loan(value, months, purpose) {
    transact((db) => {
      const u = requireUser(db, ["klient"]), cents = money(value);
      if (cents > 1e7) throw Error("Maksymalna kwota pożyczki to 100 000 zł.");
      if (!Number.isInteger(Number(months)) || months < 1 || months > 120 || !purpose.trim()) throw Error("Podaj cel oraz okres od 1 do 120 miesięcy.");
      const q = this.quote(value, months);
      if (Math.round(q.total * 100) < Number(months)) throw Error("Kwota jest za mała dla wybranego okresu: każda rata musi wynosić co najmniej 0,01 zł.");
      db.loans.push({ payment: q.payment, total: q.total, rate: q.rate, paid: 0, id: crypto.randomUUID(), owner: u.login, value: cents / 100, months: Number(months), purpose: purpose.trim(), status: "Nowy", date: (/* @__PURE__ */ new Date()).toISOString() });
    });
  }, decide(id, decision) {
    transact((db) => {
      requireUser(db, ["doradca"]);
      const l = db.loans.find((l2) => l2.id === id);
      if (!l || !["Nowy", "W trakcie obsługi"].includes(l.status) || !["Zaakceptowany", "Odrzucony"].includes(decision)) throw Error("Nie można zmienić tego wniosku.");
      const u = db.users.find((u2) => u2.login === l.owner);
      if (!u || u.blocked) throw Error("Konto klienta jest niedostępne.");
      l.status = decision, decision === "Zaakceptowany" && (l.approvedAt = (/* @__PURE__ */ new Date()).toISOString(), u.saldo = (amount(u.saldo) + amount(l.value)) / 100, db.operations.push({ id: crypto.randomUUID(), date: l.approvedAt, from: "bank", to: u.login, account: u.rachunek, name: "Świstak Bank", title: "Wypłata pożyczki", value: l.value }));
    });
  }, handle(id) {
    transact((db) => {
      requireUser(db, ["obsluga"]);
      const l = db.loans.find((l2) => l2.id === id);
      if (!l || l.status !== "Nowy") throw Error("Wniosek został już obsłużony.");
      l.status = "W trakcie obsługi";
    });
  }, toggle(login) {
    transact((db) => {
      const actor = requireUser(db, ["admin"]), u = db.users.find((u2) => u2.login === login);
      if (!u || u.login === actor.login) throw Error("Nie możesz zablokować własnego konta.");
      u.blocked = !u.blocked;
    });
  }, employee(login, password, role) {
    transact((db) => {
      requireUser(db, ["admin"]);
      login = String(login).trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{0,79}$/.test(login) || typeof password !== "string" || password.length < 10 || password.length > 128 || password.trim().length < 10 || !["obsluga", "doradca", "makler", "admin"].includes(role)) throw Error("Podaj poprawny login, hasło od 10 do 128 znaków i rolę.");
      if (db.users.some((u) => u.login === login)) throw Error("Login jest zajęty.");
      db.users.push({ login, haslo: password, imie: roles[role], nazwisko: "", rola: role, rachunek: "", saldo: 0 });
    });
  }, order(client, symbol, quantity, settings = {}) {
    transact((db) => {
      const actor = requireUser(db, ["makler", "klient"]);
      if (actor.rola === "klient" && client !== actor.login) throw Error("Możesz składać zlecenia tylko na własnym koncie.");
      symbol = String(symbol || "").trim().toUpperCase();
      quantity = Number(quantity);
      const side = settings.side || "buy", price = settings.price == null || typeof settings.price === "string" && !settings.price.trim() ? null : Number(settings.price);
      if (!db.users.some((u) => u.login === client && u.rola === "klient" && !u.blocked) || !/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e6 || !["buy", "sell"].includes(side)) throw Error("Wybierz klienta, symbol instrumentu i liczbę jednostek od 1 do 1 000 000.");
      if (price !== null && (!Number.isFinite(price) || price <= 0 || price > 1e6 || Math.abs(price * 100 - Math.round(price * 100)) > 1e-4)) throw Error("Podaj poprawny limit ceny, maksymalnie 1 000 000 zł.");
      db.orders.push({ id: crypto.randomUUID(), client, symbol, quantity, side, price, status: "Przyjęte", date: (/* @__PURE__ */ new Date()).toISOString(), createdBy: actor.rola === "makler" ? actor.login : undefined, submittedBy: actor.login });
    });
  }, handleOrder(id) {
    return transact((db) => {
      const actor = requireUser(db, ["makler"]);
      const order = db.orders.find((o) => o.id === id);
      if (!order || order.status !== "Przyjęte") throw Error("Zlecenie zostało już obsłużone.");
      order.status = "W realizacji";
      order.assignedTo = actor.login;
    });
  }, cancelOrder(id) {
    return transact((db) => {
      const actor = requireUser(db, ["makler", "klient"]);
      const order = db.orders.find((o) => o.id === id);
      if (actor.rola === "klient" && (!order || order.client !== actor.login || order.status !== "Przyjęte")) throw Error("Możesz wycofać tylko własne zlecenie, zanim makler rozpocznie obsługę.");
      if (!order || !["Przyjęte", "W realizacji"].includes(order.status)) throw Error("Nie można anulować tego zlecenia.");
      order.status = "Anulowane";
      order.closedBy = actor.rola === "makler" ? actor.login : undefined;
      order.cancelledBy = actor.login;
      order.closedAt = (/* @__PURE__ */ new Date()).toISOString();
    });
  }, finishOrder(id) {
    transact((db) => {
      requireUser(db, ["makler"]);
      const o = db.orders.find((o2) => o2.id === id);
      if (!o || !["Przyjęte", "W realizacji"].includes(o.status)) throw Error("Zlecenie jest już zamknięte.");
      o.status = "Zamknięte";
      o.closedAt = (/* @__PURE__ */ new Date()).toISOString();
      o.closedBy = me(db).login;
    });
  } };
})();
