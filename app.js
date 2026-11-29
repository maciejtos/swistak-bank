(async () => {
  const loadingPanel = document.querySelector("main");
  loadingPanel.setAttribute("aria-busy", "true");
  if (!loadingPanel.children.length) loadingPanel.innerHTML = '<div class="page-loading" role="status"><span class="loading-mark" aria-hidden="true"></span><h2>Wczytywanie konta</h2><p>Za chwilę pokażemy aktualne dane.</p></div>';
  let user;
  try {
    await Auth.ready;
    if (!Auth.wymagajLogowania()) return;
    await Bank.refresh();
    user = Auth.biezacy();
    loadingPanel.removeAttribute("aria-busy");
  } catch (error) {
    const panel = document.querySelector("main");
    panel.removeAttribute("aria-busy");
    panel.replaceChildren();
    panel.classList.add("connection-error");
    const title = document.createElement("h2"), text = document.createElement("p"), retry = document.createElement("button");
    title.textContent = "Nie można wczytać konta";
    text.textContent = error.message;
    text.setAttribute("role", "alert");
    retry.type = "button";
    retry.textContent = "Spróbuj ponownie";
    retry.addEventListener("click", () => location.reload());
    panel.append(title, text, retry);
    document.dispatchEvent(new Event("bank:page-ready"));
    return;
  }
  if (!user) return;
  const main = document.querySelector("main"), rawPage = location.pathname.split("/").pop() || "panel.html", page = rawPage === "odbiorcy.html" ? "przelew.html" : rawPage, recipientsView = page === "przelew.html" && (rawPage === "odbiorcy.html" || new URLSearchParams(location.search).get("widok") === "odbiorcy"), esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), currencyFormat = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }), dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" }), cash = (n) => currencyFormat.format(Number(n)), date = (s) => dateFormat.format(new Date(s)), field = (name, label, type = "text", extra = "", hint = "") => `<label>${label}<input id="field-${name}" name="${name}" type="${type}" required ${hint ? `aria-describedby="hint-${name}"` : ""} ${extra}></label>${hint ? `<small class="field-hint" id="hint-${name}">${hint}</small>` : ""}`, form = (id, fields, label) => `<form id="${id}">${fields}<button>${label}</button></form>`, table = (heads, rows) => rows.length ? `<div class="table-wrap"><table class="${heads.includes("Operacja") ? "transaction-table" : ""}"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td data-label="${esc(heads[i])}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : '<p class="empty">Brak danych do wyświetlenia.</p>', button = (action, id, label) => `<button type="button" class="${["remove", "reject"].includes(action) ? "secondary action-danger" : ["accept", "repayLoan"].includes(action) ? "" : "secondary"}" data-action="${action}" data-id="${esc(id)}">${label}</button>`, loanStatus = (status) => {
    const states = { Nowy: ["pending", "Czeka na sprawdzenie"], "W trakcie obsługi": ["pending", "W trakcie oceny"], Zaakceptowany: ["active", "Aktywna"], Spłacony: ["closed", "Spłacona"], Wycofany: ["closed", "Wycofany"], Odrzucony: ["rejected", "Odrzucony"] }, [kind, text] = states[status] || ["closed", status];
    return `<span class="status-badge status-${kind}">${esc(text)}</span>`;
  }, nav = [["panel.html", "Moje konto"], ...user.rola === "klient" ? [["przelew.html", "Zrób przelew"], ["historia.html", "Historia konta"], ["oferty.html", "Oferty"]] : [[user.rola === "makler" ? "makler.html" : "pracownicy.html", user.rola === "makler" ? "Panel maklera" : "Panel pracownika"]]];
  document.title = (recipientsView ? "Moi odbiorcy" : (page === "kantor.html" ? "Kantor" : page === "gielda.html" ? "Inwestowanie" : page === "makler.html" && user.rola === "klient" ? "Biuro maklerskie" : page === "pozyczki.html" ? "Pożyczki" : page === "lokaty.html" ? "Lokaty" : page === "kalkulator-lokaty.html" ? "Kalkulator lokat" : nav.find(([href]) => href === page)?.[1]) || "Bank") + " - Świstak Bank", main.id = "main-content", main.tabIndex = -1;
  window.addEventListener("bank:session-expired", () => {
    if (document.getElementById("session-notice")) return;
    const notice = document.createElement("p"), link = document.createElement("a");
    notice.id = "session-notice";
    notice.className = "error";
    notice.setAttribute("role", "alert");
    notice.textContent = "Sesja wygasła. Wpisane dane pozostają w formularzu. ";
    link.href = "logowanie.html";
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Zaloguj się ponownie w nowej karcie";
    notice.append(link);
    main.prepend(notice);
  });
  const skip = document.createElement("a");
  skip.className = "skip-link", skip.href = "#main-content", skip.textContent = "Przejdź do treści", document.body.prepend(skip);
  const navigation = document.querySelector("nav");
  navigation.innerHTML = '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="nav-links">☰ <span>Menu</span></button><span class="mobile-location">' + esc((page === "kantor.html" ? "Kantor" : page === "gielda.html" ? "Inwestowanie" : page === "makler.html" && user.rola === "klient" ? "Biuro maklerskie" : page === "pozyczki.html" ? "Pożyczki" : page === "lokaty.html" ? "Lokaty" : page === "kalkulator-lokaty.html" ? "Kalkulator lokat" : nav.find(([href]) => href === page)?.[1]) || "Bank") + '</span><div class="nav-links" id="nav-links">' + nav.map(([href, label]) => `<a href="${href}" ${((["pozyczki.html", "lokaty.html", "kalkulator-lokaty.html", "gielda.html", "kantor.html"].includes(page) || page === "makler.html" && user.rola === "klient") ? "oferty.html" : page) === href ? 'aria-current="page"' : ""}>${label}</a>`).join("") + '</div><a href="logowanie.html" id="logout">Wyloguj</a>';
  const menuButton = navigation.querySelector(".menu-toggle"), menuLinks = navigation.querySelector(".nav-links"), compactMenu = matchMedia("(max-width:1000px)");
  function setMenu(open) {
    menuButton.setAttribute("aria-expanded", String(open)), menuButton.setAttribute("aria-label", open ? "Zamknij menu" : "Otwórz menu"), menuLinks.hidden = compactMenu.matches && !open;
  }
  function syncMenu() {
    const focusInLinks = menuLinks.contains(document.activeElement), focusOnButton = document.activeElement === menuButton;
    menuButton.hidden = !compactMenu.matches, setMenu(!compactMenu.matches), compactMenu.matches && focusInLinks ? menuButton.focus() : !compactMenu.matches && focusOnButton && menuLinks.querySelector("[aria-current]")?.focus();
  }
  menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true")), document.addEventListener("keydown", (event) => {
    event.key === "Escape" && compactMenu.matches && menuButton.getAttribute("aria-expanded") === "true" && (setMenu(false), menuButton.focus());
  }), document.addEventListener("click", (event) => {
    compactMenu.matches && !navigation.contains(event.target) && setMenu(false);
  }), compactMenu.addEventListener("change", syncMenu), syncMenu(), document.getElementById("logout").onclick = async (event) => {
    event.preventDefault();
    try {
      await Auth.wyloguj();
    } catch (error) {
      message(error.message, true);
    }
  };
  function bind(id, callback, success = "Zmiany zostały zapisane.") {
    document.getElementById(id)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (e.target.dataset.saving) return;
      e.target.dataset.saving = "1";
      const submit = e.target.querySelector("button[type=submit],button:not([type])");
      if (submit) submit.disabled = true;
      try {
        const values = Object.fromEntries(new FormData(e.target));
        await callback(values);
        render();
        message(success, false, false, id);
      } catch (error) {
        message(error.message, true);
      } finally {
        delete e.target.dataset.saving;
        if (submit?.isConnected) submit.disabled = false;
      }
    });
  }
  function message(text, error = false, transfer = false, action = "") {
    document.dispatchEvent(new CustomEvent("swistak:result", { detail: { text, error, transfer: !error && transfer, action } }));
    let el = document.getElementById("message");
    if (el || (el = document.createElement("p"), el.id = "message", main.prepend(el)), el.setAttribute("role", error ? "alert" : "status"), el.className = error ? "error" : "success", el.textContent = text, !error && transfer) {
      const link = document.createElement("a");
      link.href = "historia.html", link.className = "message-link", link.textContent = "Przejdź do historii przelewów →", el.append(document.createTextNode(" "), link);
    }
  }
  const transferNavigation = (active) => `<div class="section-tabs" role="navigation" aria-label="Przelewy i odbiorcy"><a href="przelew.html" ${active === "transfer" ? 'aria-current="page"' : ""}>Nowy przelew</a><a href="przelew.html?widok=odbiorcy" ${active === "recipients" ? 'aria-current="page"' : ""}>Moi odbiorcy</a></div>`, ownOperations = (db, u) => {
    const users = new Map(db.users.map((person) => [person.login, person]));
    return db.operations.filter((o) => o.from === u.login || o.to === u.login).map((o) => {
      if (o.to !== u.login || o.from === "bank") return o;
      const sender = users.get(o.from);
      return { ...o, name: o.senderName || (sender ? [sender.imie, sender.nazwisko].filter(Boolean).join(" ") : o.name), account: o.senderAccount || sender?.rachunek || o.account };
    }).reverse();
  }, operationTable = (ops, u) => table(["Data", "Operacja", "Kwota", "Szczegóły"], ops.map((o) => [esc(date(o.date)), `<strong>${esc(o.title)}</strong><span class="cell-secondary">${esc(o.name)}</span>`, `<span class="amount ${o.from === u.login ? "amount-out" : "amount-in"}">${o.from === u.login ? "−" : "+"}${cash(o.value)}</span>`, `<details data-operation-id="${esc(o.id)}"><summary>Pokaż</summary><p>Rachunek: ${esc(o.account)}</p><p>Identyfikator: ${esc(o.id)}</p></details>`]));
  function renderCreditApplication(u) {
    const preview = '<figure class="credit-card-preview"><img src="assets/products/credit-card.svg?v=credit-design-20261103" alt="Grafitowa karta kredytowa Świstak Banku z miedzianymi detalami" width="480" height="320" loading="lazy"><figcaption>Wzór karty kredytowej</figcaption></figure>';
    const application = u.creditCardApplication;
    if (application) {
      return `<article class="credit-card-application" id="credit-card-application"><p class="eyebrow">Karta kredytowa</p><h4>Twój wniosek</h4>${preview}<span class="status-badge status-pending">Czeka na rozpatrzenie</span><p>Wnioskowany limit: <strong>${cash(application.limit)}</strong></p><small>Złożono ${esc(date(application.date))}</small><p class="field-hint">Wniosek nie uruchamia karty ani nie zmienia salda konta.</p></article>`;
    }
    const fields = field("creditLimit", "Wnioskowany limit (zł)", "number", 'min="1000" max="20000" step="100" value="3000" inputmode="numeric"', "Od 1000 do 20 000 zł, co 100 zł.");
    return `<article class="credit-card-application" id="credit-card-application"><p class="eyebrow">Karta kredytowa</p><h4>Karta z osobnym limitem</h4>${preview}<p>Wybierz limit i złóż wniosek. Karta nie zostanie uruchomiona automatycznie.</p><details><summary>Wypełnij wniosek</summary>${form("credit-card", fields, "Złóż wniosek o kartę kredytową")}</details></article>`;
  }
  function setCardSide(button, back) {
    button.classList.toggle("is-flipped", back);
    button.setAttribute("aria-pressed", String(back));
    button.setAttribute("aria-label", back ? "Obróć kartę na przód i ukryj kod CVV" : "Obróć kartę i pokaż kod CVV");
    button.querySelector(".bank-card-front").setAttribute("aria-hidden", String(back));
    button.querySelector(".bank-card-back").setAttribute("aria-hidden", String(!back));
    button.querySelector("[data-card-cvv]").textContent = back ? "000" : "";
  }
  main.addEventListener("click", event => {
    const button = event.target.closest("[data-card-flip]");
    if(button) setCardSide(button, !button.classList.contains("is-flipped"));
  });
  document.addEventListener("visibilitychange", () => {
    if(document.hidden) for(const button of main.querySelectorAll("[data-card-flip].is-flipped")) setCardSide(button, false);
  });
  function renderCards(u) {
    if (u.rola !== "klient") return "";
    const debit = u.card.issued ? `<button type="button" class="bank-card-flip ${u.card.frozen ? "bank-card-frozen" : ""}" data-card-flip aria-label="Obróć kartę i pokaż kod CVV" aria-pressed="false"><span class="bank-card-rotor"><span class="bank-card bank-card-front" aria-hidden="false"><span class="bank-card-heading"><strong>Świstak Bank</strong><span>Karta debetowa</span></span><svg class="card-chip" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true"><rect x="1" y="1" width="32" height="26" rx="5" fill="#d5bf89" stroke="#a78d53"/><path d="M12 1v26M22 1v26M1 10h11m10 0h11M1 18h11m10 0h11M12 7h10v14H12z" fill="none" stroke="#9c824e"/></svg><span class="card-number">•••• •••• •••• ${esc(u.rachunek.slice(-4))}</span><span class="bank-card-footer"><span>${esc([u.imie, u.nazwisko].filter(Boolean).join(" "))}</span><span>${u.card.frozen ? "Zablokowana" : "Aktywna"}</span></span></span><span class="bank-card bank-card-back" aria-hidden="true"><span class="card-magnetic-strip"></span><span class="card-signature"><span>CVV</span><strong data-card-cvv></strong></span><span class="card-back-note">Karta debetowa<br>Świstak Bank</span></span></span></button><p class="card-flip-hint">Kliknij kartę, aby zobaczyć kod CVV.</p><button type="button" class="secondary card-toggle" data-action="toggleCard">${u.card.frozen ? "Odblokuj kartę" : "Zablokuj czasowo"}</button><details class="card-settings"><summary>Limit dzienny: ${cash(u.card.dailyLimit)}</summary>${form("card-limit", field("dailyLimit", "Nowy limit dzienny (zł)", "number", `min="0" max="10000" step="0.01" value="${u.card.dailyLimit}" inputmode="decimal"`, "Od 0 do 10 000 zł. Limit karty nie ogranicza przelewów."), "Zapisz limit")}</details><p class="card-disclaimer">Limitem karty i jej blokadą zarządzasz powyżej.</p>` : `<article class="card-application"><p class="eyebrow">Karta debetowa</p><h4>Karta do Twojego konta</h4><p>Najpierw złóż wniosek. Karta pojawi się w tym miejscu po jego zapisaniu.</p><details><summary>Zamów kartę debetową</summary>${form("debit-card", `<p>Właściciel: <strong>${esc([u.imie, u.nazwisko].join(" "))}</strong></p><p>Rachunek: <code>${esc(u.rachunek)}</code></p>`, "Złóż wniosek o kartę debetową")}</details></article>`;
    const credit = renderCreditApplication(u);
    return `<aside class="cards-panel" aria-labelledby="cards-title"><h3 id="cards-title">Twoje karty</h3>${debit}${credit}</aside>`;
  }
  function renderBroker(db, u) {
    const clients = db.users.filter((c) => c.rola === "klient" && !c.blocked);
    const open = db.orders.filter((o) => ["Przyjęte", "W realizacji"].includes(o.status)).length;
    main.innerHTML = `<div class="page-heading"><div><p class="eyebrow">Biuro maklerskie</p><h2>Zlecenia klientów</h2><p class="page-lead">Rejestruj i obsługuj zlecenia. Ten rejestr nie wysyła dyspozycji na giełdę i nie zmienia salda klientów.</p></div></div><dl class="account-stats"><div><dt>Otwarte zlecenia</dt><dd>${open}</dd></div><div><dt>Zamknięte</dt><dd>${db.orders.filter((o) => o.status === "Zamknięte").length}</dd></div><div><dt>Aktywni klienci</dt><dd>${clients.length}</dd></div></dl><div class="broker-layout"><section class="broker-form"><h3>Nowe zlecenie</h3>${clients.length ? form("order", `<label>Klient<select name="client">${clients.map((c) => `<option value="${esc(c.login)}">${esc(c.imie + " " + c.nazwisko)} (${esc(c.login)})</option>`).join("")}</select></label><label>Rodzaj zlecenia<select name="side"><option value="buy">Kupno</option><option value="sell">Sprzedaż</option></select></label>` + field("symbol", "Symbol instrumentu", "text", 'maxlength="12" pattern="[A-Za-z0-9][A-Za-z0-9.\\-]{0,11}" autocomplete="off"', "Wpisz symbol instrumentu, maksymalnie 12 znaków.") + field("quantity", "Liczba jednostek", "number", 'min="1" max="1000000" step="1" inputmode="numeric"') + field("price", "Limit ceny za jednostkę (zł)", "number", 'min="0.01" max="1000000" step="0.01" inputmode="decimal"'), "Zapisz zlecenie") : "<p>Brak aktywnych klientów.</p>"}</section><section class="broker-list" aria-labelledby="broker-list-title"><h3 id="broker-list-title">Rejestr zleceń</h3><div class="broker-filters"><label>Szukaj<input type="search" id="broker-search" maxlength="100" placeholder="Klient lub symbol"></label><label>Status<select id="broker-status"><option value="all">Wszystkie</option><option>Przyjęte</option><option>W realizacji</option><option>Zamknięte</option><option>Anulowane</option></select></label></div><p id="broker-count" role="status"></p><div id="broker-results"></div></section></div>`;
    main.querySelector('#order [name="price"]')?.removeAttribute("required");
    bind("order", (v) => Bank.order(v.client, v.symbol, v.quantity, { side: v.side, price: v.price }), "Zlecenie zostało zapisane.");
    const search = document.getElementById("broker-search"), status = document.getElementById("broker-status");
    function paintOrders() {
      const query = search.value.trim().toLocaleLowerCase("pl-PL");
      const orders = [...db.orders].reverse().filter((o) => (status.value === "all" || o.status === status.value) && (!query || (o.client + " " + o.symbol).toLocaleLowerCase("pl-PL").includes(query)));
      document.getElementById("broker-count").textContent = "Liczba zleceń: " + orders.length;
      document.getElementById("broker-results").innerHTML = table(["Złożono", "Klient", "Zlecenie", "Jednostki / cena", "Status", "Obsługa"], orders.map((o) => [esc(date(o.date)), esc(o.client), `<strong>${esc(o.symbol)}</strong><span class="cell-secondary">${o.side === "sell" ? "Sprzedaż" : "Kupno"}</span>`, `${o.quantity}<span class="cell-secondary">${o.price == null ? "Bez podanej ceny" : cash(o.price)}</span>`, esc(o.status), (o.status === "Przyjęte" ? button("handleOrder", o.id, "Przyjmij") : o.status === "W realizacji" ? button("finish", o.id, "Zamknij") : "") + (["Przyjęte", "W realizacji"].includes(o.status) ? button("cancelOrder", o.id, "Anuluj") : "")]));
    }
    search.addEventListener("input", paintOrders);
    status.addEventListener("change", paintOrders);
    paintOrders();
  }
  function renderDashboard(db, u) {
    const refreshing = main.classList.contains("dashboard-page");
    main.classList.add("dashboard-page");
    main.classList.toggle("dashboard-refresh", refreshing);
    const ops = ownOperations(db, u), now = /* @__PURE__ */ new Date(), monthly = ops.filter((o) => {
      const d = new Date(o.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }), sum = (list) => list.reduce((total, o) => total + Math.round(o.value * 100), 0) / 100, income = sum(monthly.filter((o) => o.to === u.login)), outgoing = sum(monthly.filter((o) => o.from === u.login)), active = db.loans.filter((l) => l.owner === u.login && l.status === "Zaakceptowany"), debt = active.reduce((total, l) => total + Math.max(0, Math.round((l.total || Bank.quote(l.value, l.months).total) * 100) - Math.round((l.paid || 0) * 100)), 0) / 100;
    main.innerHTML = `<div class="page-heading"><div><p class="eyebrow">Twoje konto</p><h2>Witaj, ${esc(u.imie)}</h2></div></div>
      <div class="dashboard-layout"><div class="dashboard-primary"><section class="account-summary" aria-label="Rachunek osobisty"><p>Dostępne środki</p><p class="saldo">${cash(u.saldo)}</p><p>Numer rachunku</p><div class="account-line"><code id="account-number">${esc(u.rachunek)}</code><button id="copy-account" type="button" class="button-subtle">Kopiuj</button></div><a class="primary" href="przelew.html">Zrób przelew</a></section>
      <dl class="account-stats"><div><dt>Wpływy w tym miesiącu</dt><dd>${cash(income)}</dd></div><div><dt>Wydatki w tym miesiącu</dt><dd>${cash(outgoing)}</dd></div><div><dt>Pożyczki do spłaty (${active.length})</dt><dd>${cash(debt)}</dd></div></dl>
      <div class="section-heading"><h3>Ostatnie operacje</h3><a href="historia.html">Pełna historia →</a></div>${ops.length ? operationTable(ops.slice(0, 5), u) : '<p class="empty">Nie masz jeszcze operacji. Po wykonaniu przelewu zobaczysz go tutaj.</p>'}</div>${renderCards(u)}</div>`, document.getElementById("copy-account").addEventListener("click", async (event) => {
      const button2 = event.currentTarget;
      try {
        if (!navigator.clipboard?.writeText) throw Error();
        await navigator.clipboard.writeText(u.rachunek), window.BankUI?.toast("Numer rachunku skopiowany."), button2.textContent = "Skopiowano", setTimeout(() => {
          button2.isConnected && (button2.textContent = "Kopiuj");
        }, 2e3);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(document.getElementById("account-number"));
        const selection = window.getSelection();
        selection.removeAllRanges(), selection.addRange(range), message("Numer rachunku jest zaznaczony. Naciśnij Ctrl+C lub wybierz Kopiuj na telefonie.");
      }
    }), bind("card-limit", (values) => Bank.setCard({ dailyLimit: values.dailyLimit }), "Limit karty został zapisany.");
    bind("debit-card", () => Bank.applyCard("debit"), "Wniosek zapisany. Karta debetowa jest już widoczna w Twoim koncie.");
    bind("credit-card", (v) => Bank.applyCard("credit", { limit: v.creditLimit }), "Wniosek o kartę kredytową został przyjęty.");
  }
  function renderHistory(db, u) {
    const ops = ownOperations(db, u), pageSize = 20;
    let selected = ops, index = 0;
    main.innerHTML = '<div class="page-heading"><div><p class="eyebrow">Operacje na rachunku</p><h2>Historia konta</h2><p class="page-lead">Znajdź przelew po nazwie, tytule lub numerze rachunku.</p></div></div><dl class="history-summary"><div><dt>Wpływy w wybranym okresie</dt><dd id="history-income">0,00 zł</dd></div><div><dt>Wydatki w wybranym okresie</dt><dd id="history-outgoing">0,00 zł</dd></div></dl><div class="history-periods" role="group" aria-label="Szybki wybór okresu"><button type="button" class="secondary" data-period="7" aria-pressed="false">Ostatnie 7 dni</button><button type="button" class="secondary" data-period="30" aria-pressed="false">Ostatnie 30 dni</button><button type="button" class="secondary" data-period="all" aria-pressed="true">Cała historia</button></div><form id="history-filters" class="filter-bar" role="search"><label>Szukaj operacji<input name="query" type="search" placeholder="Odbiorca, tytuł lub rachunek" maxlength="120"></label><label>Rodzaj operacji<select name="direction"><option value="all">Wszystkie</option><option value="in">Wpływy</option><option value="out">Wydatki</option></select></label><label>Od dnia<input name="from" type="date"></label><label>Do dnia<input name="to" type="date"></label><button type="reset" class="secondary">Wyczyść filtry</button></form><div class="history-toolbar"><p id="history-count" role="status"></p><button type="button" class="secondary" id="export-history">Eksportuj wyniki (CSV)</button></div><div id="history-results"></div><div class="pagination"><button type="button" class="secondary" id="history-prev">← Poprzednie</button><span id="history-page"></span><button type="button" class="secondary" id="history-next">Następne →</button></div>';
    const filters = document.getElementById("history-filters"), count = document.getElementById("history-count"), results = document.getElementById("history-results"), previous = document.getElementById("history-prev"), next = document.getElementById("history-next"), download = document.getElementById("export-history"), fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L").toLowerCase(), searchIndex = ops.map((operation) => {
      const d = new Date(operation.date);
      return { operation, day: [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"), text: fold([operation.name, operation.title, operation.account].join(" ")), account: fold(operation.account).replace(/\s/g, "") };
    });
    function paint() {
      const total = (incoming) => selected.filter((o) => incoming ? o.to === u.login : o.from === u.login).reduce((sum, o) => sum + Math.round(o.value * 100), 0) / 100;
      document.getElementById("history-income").textContent = cash(total(true));
      document.getElementById("history-outgoing").textContent = cash(total(false));
      const pages = Math.max(1, Math.ceil(selected.length / pageSize));
      index = Math.max(0, Math.min(index, pages - 1)), results.innerHTML = selected.length ? operationTable(selected.slice(index * pageSize, (index + 1) * pageSize), u) : ops.length ? '<div class="empty-state"><h3>Nie znaleziono operacji</h3><p>Zmień szukaną frazę lub wyczyść filtry.</p></div>' : '<div class="empty-state"><h3>Nie masz jeszcze operacji</h3><p>Tutaj znajdziesz wykonane przelewy i inne operacje na koncie.</p><a href="przelew.html">Przejdź do przelewu →</a></div>', previous.disabled = index === 0, next.disabled = index >= pages - 1, download.disabled = selected.length === 0, document.getElementById("history-page").textContent = `Strona ${index + 1} z ${pages}`;
    }
    for (const button2 of main.querySelectorAll("[data-period]")) button2.addEventListener("click", () => {
      const end = /* @__PURE__ */ new Date(), start = new Date(end);
      const day = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
      if (button2.dataset.period !== "all") start.setDate(start.getDate() - Number(button2.dataset.period) + 1);
      filters.elements.namedItem("from").value = button2.dataset.period === "all" ? "" : day(start);
      filters.elements.namedItem("to").value = button2.dataset.period === "all" ? "" : day(end);
      for (const item of main.querySelectorAll("[data-period]")) item.setAttribute("aria-pressed", String(item === button2));
      filter();
    });
    filters.addEventListener("input", (e) => {
      if (["from", "to"].includes(e.target.name)) for (const button2 of main.querySelectorAll("[data-period]")) button2.setAttribute("aria-pressed", "false");
    });
    filters.addEventListener("reset", () => {
      for (const button2 of main.querySelectorAll("[data-period]")) button2.setAttribute("aria-pressed", String(button2.dataset.period === "all"));
    });
    const dateError=document.createElement('p'); dateError.id='history-date-error';dateError.className='bank-field-error';dateError.hidden=true;dateError.setAttribute('role','status');filters.after(dateError);
    for(const name of ['from','to'])filters.elements.namedItem(name).setAttribute('aria-describedby',dateError.id);
    function filter() {
      dateError.hidden=true;
      for(const name of ['from','to'])filters.elements.namedItem(name).removeAttribute('aria-invalid');
      const values = Object.fromEntries(new FormData(filters)), query = fold(values.query.trim());
      if (index = 0, values.from && values.to && values.from > values.to) {
        selected = [], paint(), count.textContent = "Popraw zakres dat, aby zobaczyć wyniki.";
        dateError.textContent='Data początkowa nie może być późniejsza niż końcowa.';dateError.hidden=false;
        for(const name of ['from','to'])filters.elements.namedItem(name).setAttribute('aria-invalid','true');
        return;
      }
      const accountQuery = query.replace(/\s/g, "");
      selected = searchIndex.filter(({ operation: o, day, text, account }) => (!query || text.includes(query) || account.includes(accountQuery)) && (values.direction === "all" || (values.direction === "in" ? o.to === u.login : o.from === u.login)) && (!values.from || day >= values.from) && (!values.to || day <= values.to)).map((item) => item.operation), count.textContent = `Znaleziono operacji: ${selected.length}`, paint();
    }
    filters.addEventListener("submit", (event) => event.preventDefault()), filters.addEventListener("input", filter), filters.addEventListener("change", filter), filters.addEventListener("reset", () => setTimeout(filter, 0)), previous.addEventListener("click", () => {
      index--, paint();
    }), next.addEventListener("click", () => {
      index++, paint();
    }), download.addEventListener("click", () => {
      const cell = (value, numeric = false) => '"' + (numeric ? String(value) : String(value ?? "").replace(/^[\s]*[=+@-]/, (match) => "'" + match)).replace(/"/g, '""') + '"', data = [["Data", "Tytuł", "Odbiorca", "Rachunek", "Kwota PLN"], ...selected.map((o) => [date(o.date), o.title, o.name, o.account, ((o.from === u.login ? -1 : 1) * Number(o.value)).toFixed(2).replace(".", ",")])], blob = new Blob(["\uFEFF" + data.map((row) => row.map((value, i) => cell(value, i === 4)).join(";")).join(`\r
`)], { type: "text/csv;charset=utf-8;" }), url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url, link.download = "historia-swistak-" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + ".csv", document.body.append(link), link.click(), link.remove(), setTimeout(() => URL.revokeObjectURL(url), 1e3);
    }), filter();
  }
  function renderRecipients(db, u) {
    const recipients = db.recipients.filter((r) => r.owner === u.login);
    main.innerHTML = transferNavigation("recipients") + '<div class="page-heading"><div><h2>Moi odbiorcy</h2><p class="page-lead">Zapisz dane odbiorców, aby przy kolejnym przelewie wybrać ich z listy.</p></div><a class="secondary button-link" href="#recipient-form">Dodaj odbiorcę</a></div>' + (recipients.length ? table(["Odbiorca", "Numer rachunku", "Działania"], recipients.map((r) => [esc(r.icon || "👤") + " " + esc(r.name), esc(r.account), `<a class="recipient-transfer" href="przelew.html?odbiorca=${encodeURIComponent(r.id)}">Zrób przelew</a> ` + button("remove", r.id, "Usuń")])) : '<div class="empty-state"><h3>Dodaj pierwszego odbiorcę</h3><p>Podaj nazwę i rachunek. Zapisany odbiorca będzie dostępny w formularzu przelewu.</p></div>') + '<div class="form-section" id="recipient-form"><h3>Dodaj odbiorcę</h3><p class="required-note">Podaj dane odbiorcy i wybierz ikonę, po której łatwo go rozpoznasz.</p>' + form("recipient", field("name", "Nazwa odbiorcy", "text", 'maxlength="100"', "Na przykład: rodzic, szkoła lub właściciel mieszkania.") + field("account", "Numer rachunku", "text", 'maxlength="64" spellcheck="false"', "Numer powinien zawierać PL i 26 cyfr. Możesz wkleić go ze spacjami.") + '<fieldset class="icon-picker"><legend>Wybierz ikonę</legend>' + [["👤", "Osoba"], ["🏠", "Dom"], ["❤️", "Bliska osoba"], ["🎓", "Nauka"], ["💼", "Praca"]].map(([icon, label], i) => '<label title="' + label + '"><input type="radio" name="icon" aria-label="' + label + '" value="' + icon + '" ' + (i === 0 ? "checked" : "") + '><span aria-hidden="true">' + icon + "</span></label>").join("") + "</fieldset>", "Zapisz odbiorcę") + "</div>", bind("recipient", (v) => Bank.recipient(v.name, v.account, v.icon), "Odbiorca zapisany. Możesz wybrać go przy przelewie.");
  }
  function renderDeposits(u) {
    const products = [{ id: "deposit3", name: "Lokata na 3 miesiące", category: "Lokata terminowa", rate: 4, months: 3, minimum: 100, period: "3 miesiące", description: "Odłóż środki na trzy miesiące ze stałym oprocentowaniem.", condition: "Przykładowe warunki: stałe oprocentowanie. Wcześniejsze zerwanie oznacza utratę odsetek." }, { id: "deposit6", name: "Lokata na 6 miesięcy", category: "Lokata terminowa", rate: 4.5, months: 6, minimum: 100, period: "6 miesięcy", description: "Wybierz półroczny okres i stałe oprocentowanie przez cały czas trwania lokaty.", condition: "Przykładowe warunki: stałe oprocentowanie. Wcześniejsze zerwanie oznacza utratę odsetek." }, { id: "savings", name: "Konto oszczędnościowe", category: "Elastyczne oszczędzanie", rate: 2.5, months: 12, minimum: 1, period: "Bez stałego terminu", description: "Odkładaj bez ustalonego terminu zakończenia oszczędzania.", condition: "Kalkulator pokazuje 12 miesięcy bez wpłat i wypłat, przy niezmiennej przykładowej stopie." }], key = "swistak_featured_product_" + u.login;
    let featured = sessionStorage.getItem(key);
    products.some((product) => product.id === featured) || (featured = products[Math.floor(Math.random() * products.length)].id, sessionStorage.setItem(key, featured));
    const percent = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
    if (document.body.classList.add("offers-view"), main.classList.add("offers-page"), main.innerHTML = `<header class="offers-intro"><div><p class="offers-kicker">Świstak Bank / Oferty</p><h2 class="offers-display">Pieniądze<br>na później.</h2></div><div class="offers-intro-note"><span class="catalog-stamp">Oszczędzanie</span><p>Lokata na trzy miesiące, na pół roku albo konto z dostępem do oszczędności. Porównaj terminy i policz przykładowy zysk.</p><a href="#offers-catalog">Zobacz propozycje <span aria-hidden="true">↓</span></a></div></header>
      <div class="offers-layout"><div class="offers-catalog" id="offers-catalog"><div class="catalog-section-heading"><h3>Oszczędzanie</h3><span>3 propozycje</span></div>
      ${products.map((product, i) => `<article class="catalog-entry ${product.id === featured ? "offer-featured" : ""}" aria-labelledby="product-${product.id}"><span class="catalog-order" aria-hidden="true">0${i + 1}</span><div class="catalog-copy"><div class="catalog-category">${product.category}${product.id === featured ? '<span class="catalog-mark">Dla Ciebie</span>' : ""}</div><h3 id="product-${product.id}">${product.name}</h3><p>${product.description}</p></div><p class="catalog-rate"><strong>${percent.format(product.rate)}<span>%</span></strong><small>w skali roku</small></p><dl class="catalog-facts"><div><dt>Czas</dt><dd>${product.period}</dd></div><div><dt>Minimalna kwota</dt><dd>${cash(product.minimum)}</dd></div></dl><div class="catalog-bottom"><details><summary>Warunki w skrócie</summary><p>${product.condition}</p></details><button type="button" class="catalog-action" data-savings-offer="${product.id}" aria-label="Oblicz odsetki: ${product.name}" aria-pressed="false">Policz zysk <span aria-hidden="true">↗</span></button></div></article>`).join("")}
      <details class="catalog-disclosure"><summary>O tych propozycjach</summary><p>Produkty i oprocentowanie są przykładowe. Wyróżnienie „Dla Ciebie” losujemy na czas sesji.</p></details></div>
      <aside class="quote-rail" id="savings-calculator-section" aria-labelledby="quote-heading"><p class="quote-eyebrow">Kalkulator odsetek</p><h3 id="quote-heading">Sprawdź odsetki</h3>${form("savings-calculator", `<label>Wybierz produkt<select name="savingsProduct" aria-describedby="savings-terms">${products.map((product) => `<option value="${product.id}">${product.name}</option>`).join("")}</select></label>` + field("savingsAmount", "Kwota oszczędności (zł)", "number", 'min="1" max="100000" step="0.01" value="1000" inputmode="decimal"', "Maksymalnie 100 000 zł.") + '<p class="field-hint" id="savings-terms"></p><output id="savings-result" class="savings-result" aria-live="polite"></output>', "Oblicz odsetki")}<p class="quote-fine-print">Szacunek brutto, bez podatków, opłat i kapitalizacji. Dla lokat przyjmujemy liczbę miesięcy / 12. Kalkulator nie otwiera produktu ani nie zmienia salda.</p></aside></div>`, page === "lokaty.html") {
      main.querySelector(".quote-rail").remove(), main.querySelector(".offers-display").textContent = "Lokaty i oszczędzanie", main.querySelector(".offers-intro-note").innerHTML = '<span class="catalog-stamp">Przykładowe produkty</span><p>Porównaj oprocentowanie, okres i dostęp do pieniędzy. Najważniejsze warunki znajdziesz przy każdym produkcie.</p>';
      for (const button2 of main.querySelectorAll("[data-savings-offer]")) button2.textContent = "Zobacz warunki", button2.removeAttribute("aria-pressed"), button2.setAttribute("aria-label", "Pokaż warunki produktu"), button2.addEventListener("click", () => {
        const details = button2.closest("article").querySelector("details");
        details.open = !details.open, button2.textContent = details.open ? "Ukryj warunki" : "Zobacz warunki";
      });
      const tools = document.createElement("p");
      tools.className = "deposit-tools", tools.innerHTML = '<a href="kalkulator-lokaty.html">Sprawdź odsetki w kalkulatorze →</a>', main.append(tools);
      return;
    }
    const calculator = document.getElementById("savings-calculator"), select = calculator.elements.namedItem("savingsProduct"), amount = calculator.elements.namedItem("savingsAmount"), result = document.getElementById("savings-result"), terms = document.getElementById("savings-terms");
    function calculate() {
      const product = products.find((item) => item.id === select.value) || products[0];
      amount.min = String(product.minimum);
      for (const button2 of main.querySelectorAll("[data-savings-offer]")) {
        const chosen = button2.dataset.savingsOffer === product.id;
        button2.setAttribute("aria-pressed", String(chosen)), button2.closest(".catalog-entry").classList.toggle("is-selected", chosen);
      }
      terms.textContent = `Minimum: ${cash(product.minimum)}. ${product.id === "savings" ? "Wynik za 12 miesięcy przy niezmiennej kwocie i oprocentowaniu." : "Obliczenie za " + product.period + "."}`;
      const value = amount.valueAsNumber;
      if (!Number.isFinite(value) || value < product.minimum || value > 1e5 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-4) {
        result.className = "savings-result quote-error", result.textContent = `Podaj kwotę od ${cash(product.minimum)} do ${cash(1e5)}, z maksymalnie dwoma miejscami po przecinku.`;
        return;
      }
      const interest = Math.round(value * (product.rate / 100) * (product.months / 12) * 100) / 100, total = (Math.round(value * 100) + Math.round(interest * 100)) / 100;
      result.className = "savings-result", result.innerHTML = `<span class="quote-result-label">Szacowane odsetki brutto</span><strong>${cash(interest)}</strong><span>Kapitał i odsetki po ${product.months} mies.: <b>${cash(total)}</b></span><span class="quote-result-product">${product.name} · ${percent.format(product.rate)}% rocznie</span>`;
    }
    const requestedProduct = new URLSearchParams(location.search).get("produkt");
    select.value = products.some((p) => p.id === requestedProduct) ? requestedProduct : featured, calculator.addEventListener("submit", (event) => {
      event.preventDefault(), calculate();
    }), calculator.addEventListener("input", calculate), calculator.addEventListener("change", calculate);
    for (const button2 of main.querySelectorAll("[data-savings-offer]")) button2.addEventListener("click", () => {
      select.value = button2.dataset.savingsOffer, calculate(), amount.focus({ preventScroll: true });
      const section = document.getElementById("savings-calculator-section"), box = section.getBoundingClientRect();
      (box.top < 0 || box.bottom > innerHeight) && section.scrollIntoView?.({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
    calculate();
  }
  let offersRequest = 0;
  async function renderOffers(u) {
    const request = ++offersRequest;
    main.classList.add("offers-showcase");
    main.setAttribute("aria-busy", "true");
    main.innerHTML = '<div class="offer-introduction"><p class="eyebrow">Oferta</p><h2>Oferta banku</h2></div><p class="catalog-loading" role="status">Wczytywanie ofert…</p>';
    try {
      const response = await fetch("assets/offers.json", { cache: "no-cache", signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(1e4) : void 0 });
      if (!response.ok) throw Error();
      const data = await response.json(), text = (v) => typeof v === "string" && v.length <= 1e3;
      const kinds = ["deposits", "savings", "loan", "card", "credit", "market", "currency"];
      if (!data || !["title", "intro", "disclaimer"].every((k) => text(data[k])) || !Array.isArray(data.products) || data.products.length > 24 || !Array.isArray(data.special) || data.special.length > 12) throw Error();
      for (const p of data.products) if (!kinds.includes(p.kind) || !["label", "title", "description", "cta", "href", "image"].every((k) => text(p[k])) || !/^[a-z0-9-]+\.html(?:[?#][^\s<>]*)?$/.test(p.href) || !/^assets\/products\/[a-z0-9-]+\.svg$/.test(p.image) || p.rate !== void 0 && (!text(p.rate) || !text(p.rateNote))) throw Error();
      for (const p of data.special) if (!["title", "description", "value", "note", "rejection"].every((k) => text(p[k]))) throw Error();
      if (request !== offersRequest) return;
      const product = (p, index) => {
        const rate = p.rate ? `<div class="offer-rate"><strong>${esc(p.rate)}<span>%</span></strong><small>${esc(p.rateNote)}</small></div>` : "";
        return `<article class="offer-item" data-offer-kind="${p.kind}"><div class="offer-art"><img src="${esc(p.image)}" alt="" width="480" height="320" loading="lazy" decoding="async"></div><div class="offer-copy"><span class="offer-category">${esc(p.label)}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p></div><div class="offer-action">${rate}<a class="offer-go" href="${esc(p.href)}">${esc(p.cta)} <span aria-hidden="true">↗</span></a></div></article>`;
      };
      main.innerHTML = `<div class="offer-introduction"><p class="eyebrow">Oferta</p><h2>${esc(data.title)}</h2><p>${esc(data.intro)}</p></div><div class="offer-catalog-tools"><div class="offer-filters" role="group" aria-label="Rodzaj produktu"><button type="button" data-offer-filter="all" aria-pressed="true">Wszystkie</button><button type="button" data-offer-filter="saving" aria-pressed="false">Oszczędzanie</button><button type="button" data-offer-filter="cards" aria-pressed="false">Karty</button><button type="button" data-offer-filter="other" aria-pressed="false">Pozostałe</button></div><p id="offer-count" role="status">Produktów: ${data.products.length}</p></div><div class="offer-catalog">${data.products.map(product).join("")}</div>${data.special.length ? `<section class="special-offers" aria-labelledby="special-offers-title"><div class="section-heading"><div><h3 id="special-offers-title">Specjalnie dla Ciebie</h3><p>Dostępność i warunki sprawdzisz przy wybranej ofercie.</p></div></div><div class="special-offer-grid">${data.special.map((p, i) => `<article class="special-offer"><img class="special-offer-art" src="${["assets/products/exchange.svg", "assets/products/credit-card.svg", "assets/products/savings.svg"][i % 3]}" alt="" width="480" height="320"><h4>${esc(p.title)}</h4><p>${esc(p.description)}</p><strong class="special-offer-value">${esc(p.value)}</strong><small>${esc(p.note)}</small><button type="button" class="secondary" data-offer-check="${i}" aria-controls="offer-eligibility" aria-expanded="false">Sprawdź dostępność <span aria-hidden="true">↗</span></button></article>`).join("")}</div><div class="offer-feedback-area"><p id="offer-eligibility" class="offer-response" role="alert" hidden></p></div></section>` : ""}<p class="offer-disclaimer">${esc(data.disclaimer)}</p>`;
      main.removeAttribute("aria-busy");
      document.dispatchEvent(new Event("bank:page-ready"));
      const groups = { saving: ["deposits", "savings"], cards: ["card", "credit"], other: ["loan", "market", "currency"] };
      for (const button2 of main.querySelectorAll("[data-offer-filter]")) button2.addEventListener("click", () => {
        const filter = button2.dataset.offerFilter;
        let count = 0;
        for (const item of main.querySelectorAll(".offer-item")) {
          item.hidden = filter !== "all" && !groups[filter].includes(item.dataset.offerKind);
          if (!item.hidden) count++;
        }
        for (const tab of main.querySelectorAll("[data-offer-filter]")) tab.setAttribute("aria-pressed", String(tab === button2));
        document.getElementById("offer-count").textContent = "Produktów: " + count;
      });
      for (const button2 of main.querySelectorAll("[data-offer-check]")) button2.addEventListener("click", () => {
        const offer = data.special[Number(button2.dataset.offerCheck)], response2 = document.getElementById("offer-eligibility");
        response2.textContent = offer.title + ": " + offer.rejection;
        response2.hidden = false;
        for (const item of main.querySelectorAll("[data-offer-check]")) {
          item.setAttribute("aria-expanded", String(item === button2));
          item.closest(".special-offer").classList.toggle("offer-checked", item === button2);
        }
      });
    } catch (error) {
      if (request !== offersRequest) return;
      main.removeAttribute("aria-busy");
      main.innerHTML = '<div class="offer-introduction"><h2>Oferta banku</h2></div><p class="error" role="alert">Nie udało się wczytać ofert. Spróbuj ponownie.</p><button type="button" id="retry-offers">Wczytaj ponownie</button>';
      document.dispatchEvent(new Event("bank:page-ready"));
      document.getElementById("retry-offers").addEventListener("click", () => renderOffers(u));
    }
  }
  function arrangeWorkspace(u) {
    if (page === "panel.html") return;
    main.classList.add("workspace"), main.dataset.view = recipientsView ? "recipients" : page.replace(".html", "");
    const create = (tag, cls) => {
      const el = document.createElement(tag);
      return el.className = cls, el;
    }, title = main.querySelector(":scope > h2");
    if (title) {
      const heading = create("div", "workspace-heading");
      title.before(heading), heading.append(title);
      const lead = main.querySelector(":scope > .page-lead");
      lead && heading.append(lead);
    }
    if (page === "przelew.html" && !recipientsView) {
      const transfer = main.querySelector("#transfer");
      transfer.classList.add("transfer-form");
      for (const label of transfer.querySelectorAll(".transfer-fields > label")) {
        const group = create("div", "transfer-field");
        label.before(group);
        let following = label.nextElementSibling;
        group.append(label);
        while (following?.matches(".field-hint,.transfer-title-count")) {
          const next = following.nextElementSibling;
          group.append(following);
          following = next;
        }
      }
    } else if (page === "przelew.html" && recipientsView) {
      const form2 = main.querySelector("#recipient-form"), list = create("section", "recipient-list"), grid = create("div", "recipient-layout");
      list.setAttribute("aria-label", "Zapisani odbiorcy");
      const content = main.querySelector(":scope > .table-wrap, :scope > .empty-state");
      form2.before(grid), grid.append(list, form2), content && list.append(content);
    } else if (page === "pozyczki.html") {
      const application = main.querySelector("#loan-application"), list = create("section", "loan-list"), grid = create("div", "loan-layout");
      list.setAttribute("aria-label", "Twoje wnioski i pożyczki");
      const heading = main.querySelector(":scope > h3");
      if (heading) {
        heading.before(grid);
        let node = heading;
        for (; node && node !== application; ) {
          const next = node.nextElementSibling;
          list.append(node), node = next;
        }
      } else application.before(grid);
      grid.append(list, application);
    } else if (page === "historia.html") {
      main.querySelector("#history-filters").classList.add("history-search");
      const heading = main.querySelector(".workspace-heading"), exportButton = main.querySelector("#export-history");
      heading && exportButton && heading.append(exportButton);
    } else if (page === "kalkulator-lokaty.html") {
      main.querySelector(".offers-display").textContent = "Kalkulator odsetek";
      const back = document.createElement("a");
      back.className = "back-to-offers", back.href = "oferty.html", back.textContent = "← Oferty", main.prepend(back), main.querySelector(".offers-kicker").textContent = "LOKATY / KALKULATOR";
      const layout = main.querySelector(".offers-layout"), calculator = main.querySelector(".quote-rail");
      calculator.classList.add("savings-workbench"), layout.before(calculator), calculator.querySelector("h3").textContent = "Wynik dla Twojej kwoty";
      const heading = document.createElement("div");
      heading.className = "savings-workbench-heading", calculator.prepend(heading), heading.append(calculator.querySelector(".quote-eyebrow"), calculator.querySelector("h3"));
      const preview = document.createElement("div");
      preview.className = "savings-preview", preview.setAttribute("aria-label", "Wynik kalkulacji"), preview.append(calculator.querySelector("#savings-result")), calculator.querySelector("form").after(preview), layout.remove();
    } else if (page === "pracownicy.html" && u.rola !== "makler") {
      const grid = create("div", "staff-workspace");
      main.append(grid);
      let section = null;
      for (const node of [...main.children]) if (!(node === grid || node.classList.contains("workspace-heading"))) if (node.tagName === "H3" && (section = create("section", "staff-section"), grid.append(section)), node.tagName === "FORM") {
        const box = create("section", "staff-section staff-form"), h = document.createElement("h3");
        h.textContent = node.id === "employee" ? "Dodaj pracownika" : "Nowe zlecenie", box.append(h, node), grid.append(box);
      } else section || (section = create("section", "staff-section"), grid.append(section)), section.append(node);
    }
  }
  function enhanceAccountFields() {
    for (const input of main.querySelectorAll('input[name="rachunek"],input[name="account"]')) {
      const error = document.createElement("small");
      error.id = input.id + "-error", error.className = "field-error", error.hidden = true, input.closest("label").after(error), input.setAttribute("aria-describedby", [input.getAttribute("aria-describedby"), error.id].filter(Boolean).join(" "));
      const clear = () => {
        input.setCustomValidity(""), input.removeAttribute("aria-invalid"), error.textContent = "", error.hidden = true;
      };
      input.addEventListener("input", clear), input.addEventListener("blur", () => {
        if (clear(), !!input.value.trim()) try {
          input.value = Bank.account(input.value);
        } catch (reason) {
          input.setCustomValidity(reason.message), input.setAttribute("aria-invalid", "true"), error.textContent = reason.message, error.hidden = false;
        }
      });
    }
  }
  function render() {
    const db = Bank.data(), u = db.current;
    if (page !== "kantor.html") {
      if (page === "panel.html") u.rola === "klient" ? renderDashboard(db, u) : main.innerHTML = `<p class="eyebrow">${esc(Bank.roles[u.rola])}</p><h2>Witaj, ${esc(u.imie)}</h2><p>Otwórz panel, aby przejść do spraw klientów i narzędzi Twojego zespołu.</p><a class="primary" href="${u.rola === "makler" ? "makler.html" : "pracownicy.html"}">Otwórz panel pracownika</a>`;
      else if (["przelew.html", "odbiorcy.html", "historia.html", "pozyczki.html", "oferty.html", "lokaty.html", "kalkulator-lokaty.html"].includes(page) && u.rola !== "klient") {
        main.innerHTML = "<h2>Brak dostępu</h2><p>Ten widok jest przeznaczony dla klientów. Narzędzia pracownicze znajdziesz w swoim panelu.</p>";
        return;
      } else if (page === "przelew.html" && recipientsView) renderRecipients(db, u);
      else if (page === "przelew.html") {
        let setTransferStage2 = function(checking) {
          transferForm.hidden = checking, review.hidden = !checking, [...steps.children].forEach((step, i) => {
            step.classList.toggle("is-complete", checking && i === 0), i === (checking ? 1 : 0) ? step.setAttribute("aria-current", "step") : step.removeAttribute("aria-current");
          });
        };
        var setTransferStage = setTransferStage2;
        const recipients = db.recipients.filter((r) => r.owner === u.login);
        main.innerHTML = transferNavigation("transfer") + '<div class="page-heading"><div><p class="eyebrow">Przelew krajowy w złotych</p><h2>Zrób przelew</h2><p class="page-lead">Wpisz dane lub wybierz zapisanego odbiorcę. Przed wysłaniem sprawdzisz podsumowanie.</p></div></div><div class="transfer-account"><span>Z Twojego konta</span><code>' + esc(u.rachunek) + "</code><span>Dostępne: <strong>" + cash(u.saldo) + '</strong></span></div><ol class="transfer-steps" id="transfer-steps" aria-label="Etapy przelewu"><li aria-current="step"><span>1</span>Dane przelewu</li><li><span>2</span>Sprawdzenie i wysłanie</li></ol>' + form("transfer", `<fieldset class="transfer-fields"><legend>Odbiorca</legend><label>Wybierz zapisanego odbiorcę <span class="optional">(opcjonalnie)</span><select id="saved"><option value="">Wpisz dane nowego odbiorcy</option>${recipients.map((r) => `<option value="${esc(r.id)}">${esc(r.icon || "👤")} ${esc(r.name)}</option>`).join("")}</select></label>` + field("odbiorca", "Nazwa odbiorcy", "text", 'maxlength="100" autocomplete="off"') + field("rachunek", "Numer rachunku odbiorcy", "text", 'maxlength="64" spellcheck="false" autocapitalize="characters"', "Numer powinien zawierać PL i 26 cyfr. Możesz wkleić go ze spacjami.") + '</fieldset><fieldset class="transfer-fields"><legend>Kwota i tytuł</legend>' + field("kwota", "Kwota przelewu (zł)", "number", 'min="0.01" step="0.01" inputmode="decimal"', "Dostępne środki: " + cash(u.saldo)) + field("tytul", "Tytuł przelewu", "text", 'maxlength="160"', "Na przykład: zwrot za zakupy. Limit: 160 znaków.") + "</fieldset>", "Przejdź do podsumowania") + '<div id="transfer-review" class="transfer-review" hidden></div>', document.getElementById("saved").onchange = (e) => {
          const r = recipients.find((r2) => r2.id === e.target.value);
          document.querySelector("[name=odbiorca]").value = r?.name || "", document.querySelector("[name=rachunek]").value = r?.account || "";
          document.querySelector("[name=rachunek]").dispatchEvent(new Event("input", { bubbles: true }));
        };
        const chosen = recipients.find((r) => r.id === new URLSearchParams(location.search).get("odbiorca"));
        chosen && (document.getElementById("saved").value = chosen.id, document.querySelector("[name=odbiorca]").value = chosen.name, document.querySelector("[name=rachunek]").value = chosen.account);
        const transferForm = document.getElementById("transfer"), review = document.getElementById("transfer-review");
        const titleField = transferForm.elements.namedItem("tytul");
        const titleCount = document.createElement("small");
        titleCount.className = "transfer-title-count";
        titleCount.id = "transfer-title-count";
        titleCount.textContent = titleField.value.length + " / 160 znaków";
        titleField.setAttribute("aria-describedby", (titleField.getAttribute("aria-describedby") || "") + " transfer-title-count");
        titleField.parentElement.after(titleCount);
        titleField.addEventListener("input", () => {
          titleCount.textContent = titleField.value.length + " / 160 znaków";
        });
        let pending = null;
        const steps = document.getElementById("transfer-steps");
        transferForm.addEventListener("input", () => {
          pending = null, setTransferStage2(false);
        }), transferForm.addEventListener("change", () => {
          pending = null, setTransferStage2(false);
        }), transferForm.addEventListener("submit", (event) => {
          event.preventDefault();
          try {
            const values = Object.fromEntries(new FormData(transferForm));
            values.rachunek = Bank.account(values.rachunek), values.odbiorca = values.odbiorca.trim(), values.tytul = values.tytul.trim();
            const value = Number(values.kwota), current = Bank.data().current;
            if (!values.odbiorca || !values.tytul) throw Error("Wypełnij odbiorcę i tytuł.");
            if (!Number.isFinite(value) || value <= 0 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-4) throw Error("Podaj poprawną kwotę z maksymalnie dwoma miejscami po przecinku.");
            if (value > current.saldo) throw Error("Brak wystarczających środków.");
            if (values.rachunek === current.rachunek) throw Error("Wybierz inny rachunek.");
            pending = values, document.getElementById("message")?.remove(), review.innerHTML = `<h3 tabindex="-1">Sprawdź podsumowanie przelewu</h3><dl class="review-details"><div><dt>Odbiorca</dt><dd>${esc(values.odbiorca)}</dd></div><div><dt>Rachunek</dt><dd>${esc(values.rachunek)}</dd></div><div><dt>Kwota</dt><dd>${cash(value)}</dd></div><div><dt>Tytuł</dt><dd>${esc(values.tytul)}</dd></div></dl><button type="button" id="confirm-transfer">Wyślij ${cash(value)}</button><button type="button" class="secondary" id="edit-transfer">Popraw dane</button>`, setTransferStage2(true), document.dispatchEvent(new CustomEvent("swistak:transfer", { detail: { action: "review" } })), review.querySelector("h3").focus(), document.getElementById("edit-transfer").onclick = () => {
              pending = null, setTransferStage2(false), document.dispatchEvent(new CustomEvent("swistak:transfer", { detail: { action: "editing" } })), transferForm.elements.namedItem("odbiorca").focus();
            }, document.getElementById("confirm-transfer").onclick = async (event2) => {
              if (!pending) return;
              const submitted = pending, confirmButton = event2.currentTarget;
              confirmButton.disabled = true;
              if (window.BankUI && !await BankUI.confirm({ title: "Wysłać przelew?", fields: [["Odbiorca", submitted.odbiorca], ["Rachunek", submitted.rachunek], ["Kwota", cash(value)], ["Tytuł", submitted.tytul]], accept: "Wyślij przelew" })) {
                if (confirmButton.isConnected) confirmButton.disabled = false;
                return;
              }
              if (pending !== submitted) return;
              pending = null, confirmButton.disabled = true;
              document.dispatchEvent(new CustomEvent("swistak:transfer", { detail: { action: "send" } }));
              try {
                await Bank.transfer(submitted);
                render();
                message("Przelew zapisany: " + cash(value) + " do " + submitted.odbiorca + ".", false, true);
              } catch (error) {
                setTransferStage2(false), message(error.message, true);
              }
            };
          } catch (error) {
            pending = null, setTransferStage2(false), message(error.message, true);
          }
        });
      } else if (page === "historia.html") renderHistory(db, u);
      else if (page === "pozyczki.html") {
        const loans = db.loans.filter((l) => l.owner === u.login);
        main.innerHTML = '<a class="back-to-offers" href="oferty.html">← Oferty</a><div class="page-heading"><div><h2>Pożyczki</h2><p class="page-lead">Sprawdź status wniosku i pozostałą kwotę spłaty. Przed nowym wnioskiem poznaj ratę i całkowity koszt.</p></div><a class="secondary button-link" href="#loan-application">Oblicz ratę</a></div><h3>Twoje wnioski i pożyczki</h3>' + table(["Kwota", "Okres", "Cel", "Status", "Spłata"], loans.map((l) => {
          const q = Bank.quote(l.value, l.months);
          return [cash(l.value), l.months + " mies.", esc(l.purpose), loanStatus(l.status), (["Odrzucony", "Wycofany"].includes(l.status) ? "-" : "<p>Rata: " + cash(l.payment || q.payment) + "<br>" + (["Zaakceptowany", "Spłacony"].includes(l.status) ? "Pozostało: " : "Łączna spłata po akceptacji: ") + cash(Math.max(0, (l.total || q.total) - (l.paid || 0))) + "</p>") + (["Nowy", "W trakcie obsługi"].includes(l.status) ? button("cancelLoan", l.id, "Wycofaj wniosek") : l.status === "Zaakceptowany" ? button("repayLoan", l.id, "Spłać ratę") : "")];
        })) + '<div class="form-section" id="loan-application"><h3>Sprawdź koszt pożyczki</h3><p class="required-note">Stałe oprocentowanie 8% rocznie, bez prowizji. Złożenie wniosku nie oznacza przyznania pożyczki.</p>' + form("loan", field("value", "Kwota pożyczki (zł)", "number", 'min="0.01" max="100000" step="0.01" inputmode="decimal"', "Maksymalnie 100 000 zł.") + field("months", "Okres spłaty (miesiące)", "number", 'min="1" max="120" inputmode="numeric"', "Wybierz okres od 1 do 120 miesięcy.") + field("purpose", "Cel pożyczki", "text", 'maxlength="160"') + '<output id="loan-quote" aria-live="polite">Podaj kwotę i okres spłaty. Tutaj zobaczysz ratę oraz łączną kwotę do spłaty.</output>', "Złóż wniosek o pożyczkę") + "</div>";
        const loanForm = document.getElementById("loan");
        loanForm.addEventListener("input", () => {
          try {
            const q = Bank.quote(loanForm.elements.namedItem("value").value, loanForm.elements.namedItem("months").value);
            if (Math.round(q.total * 100) < Number(loanForm.elements.namedItem("months").value)) throw Error("Kwota jest za mała dla wybranego okresu.");
            document.getElementById("loan-quote").textContent = "Rata: " + cash(q.payment) + " · Łączna spłata: " + cash(q.total) + " · Koszt: " + cash(q.total - Number(loanForm.elements.namedItem("value").value));
          } catch (error) {
            document.getElementById("loan-quote").textContent = error.message;
          }
        }), bind("loan", (v) => Bank.loan(v.value, v.months, v.purpose));
      } else if (page === "oferty.html") renderOffers(u);
      else if (page === "lokaty.html" || page === "kalkulator-lokaty.html") {
        if (renderDeposits(u), page === "lokaty.html") {
          const back = document.createElement("a");
          back.className = "back-to-offers", back.href = "oferty.html", back.textContent = "← Oferty", main.prepend(back);
        }
      } else if (page === "makler.html") {
        if (u.rola === "klient") { location.replace("gielda.html#tab-orders"); return; }
        else if (u.rola === "makler") renderBroker(db, u);
        else main.innerHTML = "<h2>Brak dostępu</h2><p>Ta strona jest dostępna dla maklera.</p>";
      } else if (page === "pracownicy.html") {
        main.innerHTML = "<h2>" + esc(Bank.roles[u.rola]) + "</h2>";
        const clients = db.users.filter((x) => x.rola === "klient");
        u.rola === "admin" ? (main.innerHTML += "<h3>Rachunki klientów</h3>" + table(["Login", "Rachunek", "Saldo", "Dostęp"], clients.map((x) => [esc(x.login), esc(x.rachunek), cash(x.saldo), button("toggle", x.login, x.blocked ? "Odblokuj" : "Zablokuj")])) + "<h3>Pracownicy</h3>" + table(["Login", "Rola", "Dostęp"], db.users.filter((x) => x.rola !== "klient").map((x) => [esc(x.login), esc(Bank.roles[x.rola]), x.login === u.login ? "Twoje konto" : button("toggle", x.login, x.blocked ? "Odblokuj" : "Zablokuj")])) + form("employee", field("login", "Login") + field("password", "Hasło", "password", 'minlength="6"') + '<label>Rola<select name="role">' + ["obsluga", "doradca", "makler", "admin"].map((r) => `<option value="${r}">${Bank.roles[r]}</option>`).join("") + "</select></label>", "Dodaj pracownika"), bind("employee", (v) => Bank.employee(v.login, v.password, v.role))) : ["obsluga", "doradca"].includes(u.rola) ? (u.rola === "obsluga" && (main.innerHTML += "<h3>Klienci</h3>" + table(["Login", "Imię i nazwisko", "Rachunek"], clients.map((x) => [esc(x.login), esc(x.imie + " " + x.nazwisko), esc(x.rachunek)]))), main.innerHTML += "<h3>Wnioski o pożyczkę</h3>" + table(["Klient", "Kwota", "Okres", "Cel", "Status", "Obsługa"], db.loans.map((l) => [esc(l.owner), cash(l.value), l.months, esc(l.purpose), loanStatus(l.status), ["Nowy", "W trakcie obsługi"].includes(l.status) ? u.rola === "doradca" ? button("accept", l.id, "Zaakceptuj") + button("reject", l.id, "Odrzuć") : l.status === "Nowy" ? button("handle", l.id, "Przekaż do doradcy") : "" : "Zakończony"]))) : u.rola === "makler" ? renderBroker(db, u) : main.innerHTML = "<h2>Brak dostępu</h2>";
      }
      arrangeWorkspace(u), enhanceAccountFields();
    }
  }
  main.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-action]");
    if (b) try {
      const action = { toggleCard: () => Bank.setCard({ frozen: !Bank.data().current.card.frozen }), cancelLoan: (id) => Bank.cancelLoan(id), repayLoan: (id) => Bank.repayLoan(id), remove: Bank.removeRecipient, toggle: Bank.toggle, handle: Bank.handle, accept: (id) => Bank.decide(id, "Zaakceptowany"), reject: (id) => Bank.decide(id, "Odrzucony"), finish: Bank.finishOrder, handleOrder: Bank.handleOrder, cancelOrder: Bank.cancelOrder }[b.dataset.action];
      if (!action) return;
      if (b.disabled) return;
      b.disabled = true;
      await action(b.dataset.id);
      render();
      const notices = { toggleCard: Bank.data().current.card.frozen ? "Karta została czasowo zablokowana. Rachunek i przelewy pozostają dostępne." : "Karta została odblokowana.", cancelLoan: "Wniosek został wycofany.", repayLoan: "Rata została spłacona. Operację znajdziesz w historii konta.", remove: "Odbiorca został usunięty.", handle: "Wniosek został przekazany doradcy do oceny.", accept: "Pożyczka została zaakceptowana.", reject: "Wniosek został odrzucony.", finish: "Zlecenie zostało zamknięte.", handleOrder: "Zlecenie przyjęte do realizacji.", cancelOrder: "Zlecenie zostało anulowane." };
      message(notices[b.dataset.action] || "Zmiany zostały zapisane.", false, false, b.dataset.action), b.dataset.action === "toggleCard" && main.querySelector("[data-action=toggleCard]")?.focus();
    } catch (error) {
      b.disabled = false, message(error.message, true);
    }
  }), render();
  window.addEventListener("bank:page-refreshed", () => {
    const drafts = [...main.querySelectorAll("form[id]")].map((form) => [form.id, [...new FormData(form)]]);
    render();
    for (const [id, draft] of drafts) {
      const restored = document.getElementById(id);
      if (restored) for (const [name, value] of draft) {
        const field = restored.elements.namedItem(name);
        if (field && "value" in field) {
          field.value = value;
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
    }
  });
  document.dispatchEvent(new Event("bank:page-ready"));
  window.addEventListener("bank:refresh-needed", (event) => {
    message(event.detail.message, false);
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "secondary";
    retry.textContent = "Odśwież dane";
    retry.onclick = async () => {
      retry.disabled = true;
      try {
        await Bank.refresh();
        render();
        message("Dane konta zostały odświeżone.");
      } catch (error) {
        retry.disabled = false;
        retry.textContent = "Spróbuj odświeżyć ponownie";
      }
    };
    document.getElementById("message").append(document.createElement("br"), retry);
  });
})();
