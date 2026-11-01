(() => {
  Auth.wymagajLogowania();
  const user = Auth.biezacy();
  if (!user) return;
  const main = document.querySelector("main"), rawPage = location.pathname.split("/").pop() || "panel.html", page = rawPage === "odbiorcy.html" ? "przelew.html" : rawPage, recipientsView = page === "przelew.html" && (rawPage === "odbiorcy.html" || new URLSearchParams(location.search).get("widok") === "odbiorcy"), esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]), currencyFormat = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }), dateFormat = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" }), cash = (n) => currencyFormat.format(Number(n)), date = (s) => dateFormat.format(new Date(s)), field = (name, label, type = "text", extra = "", hint = "") => `<label>${label}<input id="field-${name}" name="${name}" type="${type}" required ${hint ? `aria-describedby="hint-${name}"` : ""} ${extra}></label>${hint ? `<small class="field-hint" id="hint-${name}">${hint}</small>` : ""}`, form = (id, fields, label) => `<form id="${id}">${fields}<button>${label}</button></form>`, table = (heads, rows) => rows.length ? `<div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : '<p class="empty">Brak danych do wyświetlenia.</p>', button = (action, id, label) => `<button type="button" class="${["remove", "reject"].includes(action) ? "secondary action-danger" : ["accept", "repayLoan"].includes(action) ? "" : "secondary"}" data-action="${action}" data-id="${esc(id)}">${label}</button>`, loanStatus = (status) => {
    const states = { Nowy: ["pending", "Czeka na sprawdzenie"], "W trakcie obsługi": ["pending", "W trakcie oceny"], Zaakceptowany: ["active", "Aktywna"], Spłacony: ["closed", "Spłacona"], Wycofany: ["closed", "Wycofany"], Odrzucony: ["rejected", "Odrzucony"] }, [kind, text] = states[status] || ["closed", status];
    return `<span class="status-badge status-${kind}">${esc(text)}</span>`;
  }, nav = [["panel.html", "Moje konto"], ...user.rola === "klient" ? [["przelew.html", "Zrób przelew"], ["historia.html", "Historia konta"], ["oferty.html", "Oferty"], ["kantor.html", "Kantor"]] : [["pracownicy.html", "Panel pracownika"]]];
  document.title = (recipientsView ? "Moi odbiorcy" : (page === "pozyczki.html" ? "Pożyczki" : page === "lokaty.html" ? "Lokaty" : page === "kalkulator-lokaty.html" ? "Kalkulator lokat" : nav.find(([href]) => href === page)?.[1]) || "Bank") + " — Świstak Bank", main.id = "main-content", main.tabIndex = -1;
  const skip = document.createElement("a");
  skip.className = "skip-link", skip.href = "#main-content", skip.textContent = "Przejdź do treści", document.body.prepend(skip);
  const navigation = document.querySelector("nav");
  navigation.innerHTML = '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="nav-links">☰ <span>Menu</span></button><span class="mobile-location">' + esc((page === "pozyczki.html" ? "Pożyczki" : page === "lokaty.html" ? "Lokaty" : page === "kalkulator-lokaty.html" ? "Kalkulator lokat" : nav.find(([href]) => href === page)?.[1]) || "Bank") + '</span><div class="nav-links" id="nav-links">' + nav.map(([href, label]) => `<a href="${href}" ${(["pozyczki.html", "lokaty.html", "kalkulator-lokaty.html"].includes(page) ? "oferty.html" : page) === href ? 'aria-current="page"' : ""}>${label}</a>`).join("") + '</div><a href="logowanie.html" id="logout">Wyloguj</a>';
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
  }), compactMenu.addEventListener("change", syncMenu), syncMenu(), document.getElementById("logout").onclick = () => Auth.wyloguj();
  function bind(id, callback, success = "Zmiany zostały zapisane.") {
    document.getElementById(id)?.addEventListener("submit", (e) => {
      e.preventDefault();
      try {
        const values = Object.fromEntries(new FormData(e.target));
        callback(values), render(), message(success);
      } catch (error) {
        message(error.message, true);
      }
    });
  }
  function message(text, error = false, transfer = false) {
    document.dispatchEvent(new CustomEvent("swistak:result", { detail: { text, error, transfer: !error && transfer } }));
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
  }, operationTable = (ops, u) => table(["Data", "Operacja", "Kwota", "Szczegóły"], ops.map((o) => [esc(date(o.date)), `<strong>${esc(o.title)}</strong><span class="cell-secondary">${esc(o.name)}</span>`, `<span class="amount ${o.from === u.login ? "amount-out" : "amount-in"}">${o.from === u.login ? "−" : "+"}${cash(o.value)}</span>`, `<details><summary>Pokaż</summary><p>Rachunek: ${esc(o.account)}</p><p>Identyfikator: ${esc(o.id)}</p></details>`]));
  function renderDashboard(db, u) {
    const ops = ownOperations(db, u), now =  new Date(), monthly = ops.filter((o) => {
      const d = new Date(o.date);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }), sum = (list) => list.reduce((total, o) => total + Math.round(o.value * 100), 0) / 100, income = sum(monthly.filter((o) => o.to === u.login)), outgoing = sum(monthly.filter((o) => o.from === u.login)), active = db.loans.filter((l) => l.owner === u.login && l.status === "Zaakceptowany"), debt = active.reduce((total, l) => total + Math.max(0, Math.round((l.total || Bank.quote(l.value, l.months).total) * 100) - Math.round((l.paid || 0) * 100)), 0) / 100;
    main.innerHTML = `<div class="page-heading"><div><p class="eyebrow">Twoje konto</p><h2>Witaj, ${esc(u.imie)}</h2></div><span class="muted">${new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric" }).format(now)}</span></div>
      <div class="dashboard-layout"><section class="account-summary" aria-label="Rachunek osobisty"><p>Dostępne środki</p><p class="saldo">${cash(u.saldo)}</p><p>Numer rachunku</p><div class="account-line"><code id="account-number">${esc(u.rachunek)}</code><button id="copy-account" type="button" class="button-subtle">Kopiuj</button></div><a class="primary" href="przelew.html">Zrób przelew</a></section>
      <aside class="cards-panel" aria-labelledby="cards-title"><h3 id="cards-title">Twoja karta</h3><div class="bank-card ${u.card.frozen ? "bank-card-frozen" : ""}"><div class="bank-card-heading"><strong>Świstak Bank</strong><span>Debetowa · DEMO</span></div><svg class="card-chip" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true"><rect x="1" y="1" width="32" height="26" rx="5" fill="#d5bf89" stroke="#a78d53"/><path d="M12 1v26M22 1v26M1 10h11m10 0h11M1 18h11m10 0h11M12 7h10v14H12z" fill="none" stroke="#9c824e"/></svg><p class="card-number"><span aria-hidden="true">•••• •••• •••• ${esc(u.rachunek.slice(-4))}</span><span class="sr-only">Numer karty ukryty, końcówka ${esc(u.rachunek.slice(-4))}</span></p><div class="bank-card-footer"><span>${esc([u.imie, u.nazwisko].filter(Boolean).join(" "))}</span><span>${u.card.frozen ? "Zablokowana czasowo" : "Aktywna"}</span></div></div><button type="button" class="secondary card-toggle" data-action="toggleCard">${u.card.frozen ? "Odblokuj kartę" : "Zablokuj czasowo"}</button><details class="card-settings"><summary>Limit dzienny: ${cash(u.card.dailyLimit)}</summary>${form("card-limit", field("dailyLimit", "Nowy limit dzienny (zł)", "number", `min="0" max="10000" step="0.01" value="${u.card.dailyLimit}" inputmode="decimal"`, "Od 0 do 10 000 zł. Limit karty nie ogranicza przelewów."), "Zapisz limit")}</details><p class="card-disclaimer">Karta demonstracyjna — nie służy do rzeczywistych płatności.</p></aside></div>
      <dl class="account-stats"><div><dt>Wpływy w tym miesiącu</dt><dd>${cash(income)}</dd></div><div><dt>Wydatki w tym miesiącu</dt><dd>${cash(outgoing)}</dd></div><div><dt>Pożyczki do spłaty (${active.length})</dt><dd>${cash(debt)}</dd></div></dl>
      <div class="section-heading"><h3>Ostatnie operacje</h3><a href="historia.html">Pełna historia →</a></div>${ops.length ? operationTable(ops.slice(0, 5), u) : '<p class="empty">Nie masz jeszcze operacji. Po wykonaniu przelewu zobaczysz go tutaj.</p>'}`, document.getElementById("copy-account").addEventListener("click", async (event) => {
      const button2 = event.currentTarget;
      try {
        if (!navigator.clipboard?.writeText) throw Error();
        await navigator.clipboard.writeText(u.rachunek), button2.textContent = "Skopiowano", setTimeout(() => {
          button2.isConnected && (button2.textContent = "Kopiuj");
        }, 2e3);
      } catch {
        const range = document.createRange();
        range.selectNodeContents(document.getElementById("account-number"));
        const selection = window.getSelection();
        selection.removeAllRanges(), selection.addRange(range), message("Numer rachunku jest zaznaczony. Naciśnij Ctrl+C lub wybierz Kopiuj na telefonie.");
      }
    }), bind("card-limit", (values) => Bank.setCard({ dailyLimit: values.dailyLimit }), "Limit karty został zapisany.");
  }
  function renderHistory(db, u) {
    const ops = ownOperations(db, u), pageSize = 20;
    let selected = ops, index = 0;
    main.innerHTML = '<h2>Historia konta</h2><p class="page-lead">Sprawdź wpływy i wydatki. Wyszukaj operację lub wybierz zakres dat.</p><form id="history-filters" class="filter-bar" role="search"><label>Szukaj operacji<input name="query" type="search" placeholder="Odbiorca, tytuł lub rachunek" maxlength="120"></label><label>Rodzaj operacji<select name="direction"><option value="all">Wszystkie</option><option value="in">Wpływy</option><option value="out">Wydatki</option></select></label><label>Od dnia<input name="from" type="date"></label><label>Do dnia<input name="to" type="date"></label><button type="reset" class="secondary">Wyczyść filtry</button></form><div class="history-toolbar"><p id="history-count" role="status"></p><button type="button" class="secondary" id="export-history">Pobierz historię (CSV)</button></div><div id="history-results"></div><div class="pagination"><button type="button" class="secondary" id="history-prev">← Poprzednie</button><span id="history-page"></span><button type="button" class="secondary" id="history-next">Następne →</button></div>';
    const filters = document.getElementById("history-filters"), count = document.getElementById("history-count"), results = document.getElementById("history-results"), previous = document.getElementById("history-prev"), next = document.getElementById("history-next"), download = document.getElementById("export-history"), fold = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l").replace(/Ł/g, "L").toLowerCase(), searchIndex = ops.map((operation) => {
      const d = new Date(operation.date);
      return { operation, day: [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"), text: fold([operation.name, operation.title, operation.account].join(" ")), account: fold(operation.account).replace(/\s/g, "") };
    });
    function paint() {
      const pages = Math.max(1, Math.ceil(selected.length / pageSize));
      index = Math.max(0, Math.min(index, pages - 1)), results.innerHTML = selected.length ? operationTable(selected.slice(index * pageSize, (index + 1) * pageSize), u) : ops.length ? '<div class="empty-state"><h3>Nie znaleziono operacji</h3><p>Zmień szukaną frazę lub wyczyść filtry.</p></div>' : '<div class="empty-state"><h3>Nie masz jeszcze operacji</h3><p>Tutaj znajdziesz wykonane przelewy i inne operacje na koncie.</p><a href="przelew.html">Przejdź do przelewu →</a></div>', previous.disabled = index === 0, next.disabled = index >= pages - 1, download.disabled = selected.length === 0, document.getElementById("history-page").textContent = `Strona ${index + 1} z ${pages}`;
    }
    function filter() {
      const values = Object.fromEntries(new FormData(filters)), query = fold(values.query.trim());
      if (index = 0, values.from && values.to && values.from > values.to) {
        selected = [], paint(), count.textContent = "Data początkowa nie może być późniejsza niż końcowa.";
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
      link.href = url, link.download = "historia-swistak-" + ( new Date()).toISOString().slice(0, 10) + ".csv", document.body.append(link), link.click(), link.remove(), setTimeout(() => URL.revokeObjectURL(url), 1e3);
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
    if (document.body.classList.add("offers-view"), main.classList.add("offers-page"), main.innerHTML = `<header class="offers-intro"><div><p class="offers-kicker">Świstak Bank / Oferty</p><h2 class="offers-display">Pieniądze<br>na później.</h2></div><div class="offers-intro-note"><span class="catalog-stamp">Symulacja edukacyjna</span><p>Lokata na trzy miesiące, na pół roku albo konto z dostępem do oszczędności. Porównaj terminy i policz przykładowy zysk.</p><a href="#offers-catalog">Zobacz propozycje <span aria-hidden="true">↓</span></a></div></header>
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
  function renderOffers(u) {
    main.classList.add("offers-showcase"), main.innerHTML = `<div class="offer-introduction"><p class="eyebrow">Oferta</p><h2>Oferta Świstak Banku</h2><p>Poznaj warunki produktów i wybierz rozwiązanie odpowiadające Twoim planom.</p></div>
    <div class="offer-showcase-grid">
      <article class="product-feature product-feature--deposits"><div class="product-feature-copy"><span class="product-label">Oszczędzanie</span><h3>Lokaty terminowe</h3><p>Wybierz trzy lub sześć miesięcy oszczędzania ze stałym oprocentowaniem.</p><p class="product-figure">4,5<span>%</span><small>w skali roku · lokata na 6 miesięcy</small></p><a class="product-cta" href="lokaty.html">Poznaj lokaty <span aria-hidden="true">↗</span></a></div><div class="mountain-window"><img class="product-illustration product-illustration--large" src="assets/products/savings.svg?v=art-polish-20261101" alt="" width="480" height="320" loading="lazy"></div></article>
      <article class="product-feature product-feature--savings"><img class="product-illustration" src="assets/products/savings.svg?v=art-polish-20261101" alt="" width="480" height="320" loading="lazy"><span class="product-label">Konto oszczędnościowe</span><h3>Konto oszczędnościowe</h3><p>Oszczędzaj bez ustalonego terminu i zachowaj dostęp do środków.</p><p class="product-figure">2,5<span>%</span><small>przykładowo w skali roku</small></p><a class="product-cta" href="lokaty.html?produkt=savings#product-savings">Zobacz warunki <span aria-hidden="true">↗</span></a></article>
      <article class="product-feature product-feature--loan"><img class="product-illustration" src="assets/products/plans.svg?v=art-polish-20261101" alt="" width="480" height="320" loading="lazy"><span class="product-label">Pożyczka</span><h3>Pożyczka gotówkowa</h3><p>Do 100 000 zł, od 1 do 120 miesięcy. Przykładowe 8% rocznie, bez prowizji.</p><a class="product-cta" href="pozyczki.html">Poznaj pożyczkę <span aria-hidden="true">↗</span></a></article>
      <article class="product-feature product-feature--card"><div><span class="product-label">Codzienne płatności</span><h3>Karta debetowa</h3><p>Ustaw limit dzienny lub czasowo zablokuj kartę w swoim koncie.</p><a class="product-cta" href="panel.html#cards-title">Zarządzaj kartą <span aria-hidden="true">↗</span></a></div><img class="product-card-art" src="assets/products/card.svg?v=art-polish-20261101" alt="" width="480" height="320" loading="lazy"></article>
      <article class="product-feature product-feature--currency"><img class="currency-art" src="assets/products/exchange.svg?v=art-polish-20261101" alt="" width="480" height="320" loading="lazy"><div><span class="product-label">Waluty</span><h3>Kantor walut</h3><p>Porównaj kursy euro, dolara amerykańskiego i korony czeskiej.</p></div><a class="product-cta" href="kantor.html">Przejdź do kantoru <span aria-hidden="true">↗</span></a></article>
    </div><p class="offer-disclaimer">Produkty, warunki i oprocentowanie są przykładowe. Lokaty i konto oszczędnościowe nie otwierają rzeczywistych produktów.</p>`;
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
      const grid = create("div", "task-layout"), primary = create("div", "task-primary"), rail = create("aside", "task-context");
      rail.setAttribute("aria-label", "Informacje o przelewie"), rail.innerHTML = '<div class="transfer-source"><span class="source-caption">Dostępne na rachunku</span><strong>' + cash(u.saldo) + '</strong><span class="context-account">' + esc(u.rachunek) + '</span></div><a href="przelew.html?widok=odbiorcy">Moi odbiorcy →</a>';
      const form2 = main.querySelector("#transfer"), review = main.querySelector("#transfer-review");
      form2.before(grid), grid.append(rail, primary), primary.append(form2, review);
      const group = (label, names) => {
        const box = create("fieldset", "field-group"), legend = document.createElement("legend");
        legend.textContent = label, box.append(legend);
        const nodes = names.map((name) => form2.querySelector(name)?.closest("label")).filter(Boolean);
        if (nodes.length) {
          nodes[0].before(box);
          for (const node of nodes) {
            const hint = node.nextElementSibling;
            box.append(node), hint?.classList.contains("field-hint") && box.append(hint);
          }
        }
      };
      group("Odbiorca", ["#saved", "[name=odbiorca]", "[name=rachunek]"].map((sel) => sel)), group("Szczegóły przelewu", ["[name=kwota]", "[name=tytul]"]);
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
    } else if (page === "pracownicy.html") {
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
      if (page === "panel.html") u.rola === "klient" ? renderDashboard(db, u) : main.innerHTML = `<p class="eyebrow">${esc(Bank.roles[u.rola])}</p><h2>Witaj, ${esc(u.imie)}</h2><p>Otwórz panel, aby przejść do spraw klientów i narzędzi Twojego zespołu.</p><a class="primary" href="pracownicy.html">Otwórz panel pracownika</a>`;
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
        main.innerHTML = transferNavigation("transfer") + '<h2>Zrób przelew</h2><p class="page-lead">Wybierz odbiorcę, podaj kwotę i tytuł. Przed wysłaniem sprawdzisz podsumowanie.</p><ol class="transfer-steps" id="transfer-steps" aria-label="Etapy przelewu"><li aria-current="step"><span>1</span>Dane przelewu</li><li><span>2</span>Sprawdzenie i wysłanie</li></ol>' + form("transfer", `<label>Wybierz zapisanego odbiorcę <span class="optional">(opcjonalnie)</span><select id="saved"><option value="">Wpisz dane nowego odbiorcy</option>${recipients.map((r) => `<option value="${esc(r.id)}">${esc(r.icon || "👤")} ${esc(r.name)}</option>`).join("")}</select></label>` + field("odbiorca", "Nazwa odbiorcy", "text", 'maxlength="100" autocomplete="off"') + field("rachunek", "Numer rachunku odbiorcy", "text", 'maxlength="64" spellcheck="false" autocapitalize="characters"', "Numer powinien zawierać PL i 26 cyfr. Możesz wkleić go ze spacjami.") + field("kwota", "Kwota przelewu (zł)", "number", 'min="0.01" step="0.01" inputmode="decimal"', "Dostępne środki: " + cash(u.saldo)) + field("tytul", "Tytuł przelewu", "text", 'maxlength="160"', "Na przykład: zwrot za zakupy. Limit: 160 znaków."), "Sprawdź przelew") + '<div id="transfer-review" class="transfer-review" hidden></div>', document.getElementById("saved").onchange = (e) => {
          const r = recipients.find((r2) => r2.id === e.target.value);
          r && (document.querySelector("[name=odbiorca]").value = r.name, document.querySelector("[name=rachunek]").value = r.account);
        };
        const chosen = recipients.find((r) => r.id === new URLSearchParams(location.search).get("odbiorca"));
        chosen && (document.getElementById("saved").value = chosen.id, document.querySelector("[name=odbiorca]").value = chosen.name, document.querySelector("[name=rachunek]").value = chosen.account);
        const transferForm = document.getElementById("transfer"), review = document.getElementById("transfer-review");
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
            pending = values, document.getElementById("message")?.remove(), review.innerHTML = `<h3 tabindex="-1">Sprawdź podsumowanie przelewu</h3><dl class="review-details"><div><dt>Odbiorca</dt><dd>${esc(values.odbiorca)}</dd></div><div><dt>Rachunek</dt><dd>${esc(values.rachunek)}</dd></div><div><dt>Kwota</dt><dd>${cash(value)}</dd></div><div><dt>Tytuł</dt><dd>${esc(values.tytul)}</dd></div></dl><button type="button" id="confirm-transfer">Wyślij ${cash(value)}</button><button type="button" class="secondary" id="edit-transfer">Popraw dane</button>`, setTransferStage2(true), review.querySelector("h3").focus(), document.getElementById("edit-transfer").onclick = () => {
              pending = null, setTransferStage2(false), transferForm.elements.namedItem("odbiorca").focus();
            }, document.getElementById("confirm-transfer").onclick = (event2) => {
              if (!pending) return;
              const submitted = pending;
              pending = null, event2.currentTarget.disabled = true;
              try {
                Bank.transfer(submitted), render(), message("Przelew zapisany: " + cash(value) + " do " + submitted.odbiorca + ".", false, true);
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
          return [cash(l.value), l.months + " mies.", esc(l.purpose), loanStatus(l.status), (["Odrzucony", "Wycofany"].includes(l.status) ? "—" : "<p>Rata: " + cash(l.payment || q.payment) + "<br>" + (["Zaakceptowany", "Spłacony"].includes(l.status) ? "Pozostało: " : "Łączna spłata po akceptacji: ") + cash(Math.max(0, (l.total || q.total) - (l.paid || 0))) + "</p>") + (["Nowy", "W trakcie obsługi"].includes(l.status) ? button("cancelLoan", l.id, "Wycofaj wniosek") : l.status === "Zaakceptowany" ? button("repayLoan", l.id, "Spłać ratę") : "")];
        })) + '<div class="form-section" id="loan-application"><h3>Sprawdź koszt pożyczki</h3><p class="required-note">Symulacja edukacyjna: stałe oprocentowanie 8% rocznie, bez prowizji. Złożenie wniosku nie oznacza przyznania pożyczki.</p>' + form("loan", field("value", "Kwota pożyczki (zł)", "number", 'min="0.01" max="100000" step="0.01" inputmode="decimal"', "Maksymalnie 100 000 zł.") + field("months", "Okres spłaty (miesiące)", "number", 'min="1" max="120" inputmode="numeric"', "Wybierz okres od 1 do 120 miesięcy.") + field("purpose", "Cel pożyczki", "text", 'maxlength="160"') + '<output id="loan-quote" aria-live="polite">Podaj kwotę i okres spłaty. Tutaj zobaczysz ratę oraz łączną kwotę do spłaty.</output>', "Złóż wniosek o pożyczkę") + "</div>";
        const loanForm = document.getElementById("loan");
        loanForm.addEventListener("input", () => {
          try {
            const q = Bank.quote(loanForm.elements.namedItem("value").value, loanForm.elements.namedItem("months").value);
            document.getElementById("loan-quote").textContent = "Rata: " + cash(q.payment) + " · Łączna spłata: " + cash(q.total) + " · Koszt: " + cash(q.total - Number(loanForm.elements.namedItem("value").value));
          } catch {
            document.getElementById("loan-quote").textContent = "Podaj kwotę większą od zera i okres od 1 do 120 miesięcy.";
          }
        }), bind("loan", (v) => Bank.loan(v.value, v.months, v.purpose));
      } else if (page === "oferty.html") renderOffers(u);
      else if (page === "lokaty.html" || page === "kalkulator-lokaty.html") {
        if (renderDeposits(u), page === "lokaty.html") {
          const back = document.createElement("a");
          back.className = "back-to-offers", back.href = "oferty.html", back.textContent = "← Oferty", main.prepend(back);
        }
      } else if (page === "pracownicy.html") {
        main.innerHTML = "<h2>" + esc(Bank.roles[u.rola]) + "</h2>";
        const clients = db.users.filter((x) => x.rola === "klient");
        u.rola === "admin" ? (main.innerHTML += "<h3>Rachunki klientów</h3>" + table(["Login", "Rachunek", "Saldo", "Dostęp"], clients.map((x) => [esc(x.login), esc(x.rachunek), cash(x.saldo), button("toggle", x.login, x.blocked ? "Odblokuj" : "Zablokuj")])) + "<h3>Pracownicy</h3>" + table(["Login", "Rola", "Dostęp"], db.users.filter((x) => x.rola !== "klient").map((x) => [esc(x.login), esc(Bank.roles[x.rola]), x.login === u.login ? "Twoje konto" : button("toggle", x.login, x.blocked ? "Odblokuj" : "Zablokuj")])) + form("employee", field("login", "Login") + field("password", "Hasło", "password", 'minlength="6"') + '<label>Rola<select name="role">' + ["obsluga", "doradca", "makler", "admin"].map((r) => `<option value="${r}">${Bank.roles[r]}</option>`).join("") + "</select></label>", "Dodaj pracownika"), bind("employee", (v) => Bank.employee(v.login, v.password, v.role))) : ["obsluga", "doradca"].includes(u.rola) ? (u.rola === "obsluga" && (main.innerHTML += "<h3>Klienci</h3>" + table(["Login", "Imię i nazwisko", "Rachunek"], clients.map((x) => [esc(x.login), esc(x.imie + " " + x.nazwisko), esc(x.rachunek)]))), main.innerHTML += "<h3>Wnioski o pożyczkę</h3>" + table(["Klient", "Kwota", "Okres", "Cel", "Status", "Obsługa"], db.loans.map((l) => [esc(l.owner), cash(l.value), l.months, esc(l.purpose), loanStatus(l.status), ["Nowy", "W trakcie obsługi"].includes(l.status) ? u.rola === "doradca" ? button("accept", l.id, "Zaakceptuj") + button("reject", l.id, "Odrzuć") : l.status === "Nowy" ? button("handle", l.id, "Przekaż do doradcy") : "" : "Zakończony"]))) : u.rola === "makler" ? (main.innerHTML += "<p>Rejestr zleceń klientów biura maklerskiego. Zlecenia są obsługiwane w trybie demonstracyjnym.</p>" + table(["Klient", "Instrument", "Jednostki", "Status", ""], db.orders.map((o) => [esc(o.client), esc(o.symbol), o.quantity, esc(o.status), o.status === "Przyjęte" ? button("finish", o.id, "Zamknij") : ""])) + form("order", '<label>Klient<select name="client">' + clients.filter((x) => !x.blocked).map((x) => `<option>${esc(x.login)}</option>`).join("") + "</select></label>" + field("symbol", "Symbol instrumentu") + field("quantity", "Liczba jednostek", "number", 'min="1" step="1"'), "Zapisz zlecenie"), bind("order", (v) => Bank.order(v.client, v.symbol, v.quantity))) : main.innerHTML = "<h2>Brak dostępu</h2>";
      }
      arrangeWorkspace(u), enhanceAccountFields();
    }
  }
  main.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action]");
    if (b) try {
      const action = { toggleCard: () => Bank.setCard({ frozen: !Bank.data().current.card.frozen }), cancelLoan: (id) => Bank.cancelLoan(id), repayLoan: (id) => Bank.repayLoan(id), remove: Bank.removeRecipient, toggle: Bank.toggle, handle: Bank.handle, accept: (id) => Bank.decide(id, "Zaakceptowany"), reject: (id) => Bank.decide(id, "Odrzucony"), finish: Bank.finishOrder }[b.dataset.action];
      if (!action) return;
      b.disabled = true, action(b.dataset.id), render();
      const notices = { toggleCard: Bank.data().current.card.frozen ? "Karta została czasowo zablokowana. Rachunek i przelewy pozostają dostępne." : "Karta została odblokowana.", cancelLoan: "Wniosek został wycofany.", repayLoan: "Rata została spłacona. Operację znajdziesz w historii konta.", remove: "Odbiorca został usunięty.", handle: "Wniosek został przekazany doradcy do oceny.", accept: "Pożyczka została zaakceptowana.", reject: "Wniosek został odrzucony.", finish: "Zlecenie zostało zamknięte." };
      message(notices[b.dataset.action] || "Zmiany zostały zapisane."), b.dataset.action === "toggleCard" && main.querySelector("[data-action=toggleCard]")?.focus();
    } catch (error) {
      b.disabled = false, message(error.message, true);
    }
  }), render();
})();
