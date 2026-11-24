(async () => {
  "use strict";
  try {
    await window.Auth?.ready;
  } catch {
    return;
  }
  const user = window.Auth?.biezacy(), E = window.SwistakMarket;
  if (!user || !E) return;
  if (user.rola !== "klient") {
    document.querySelector("main").innerHTML = "<h2>Giełda dla klientów</h2><p>Symulator jest dostępny po zalogowaniu na konto klienta.</p>";
    return;
  }
  const $ = (id) => document.getElementById(id), esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const cash = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }), pct = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), date = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const money = (cents) => cash.format(cents / 100), key = "swistak_market_v1:" + user.login, form = $("market-order"), message = $("market-message");
  let selected = E.assets[0].symbol, range = 90, tab = "positions", state, timer = 0, chain = Promise.resolve(), busy = false;
  function read() {
    const raw = localStorage.getItem(key);
    return raw ? E.check(JSON.parse(raw)) : E.create();
  }
  try {
    state = read();
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
  } catch {
    message.hidden = false;
    message.className = "error";
    message.textContent = "Nie można odczytać zapisanych danych symulatora.";
    form.querySelector("button").disabled = true;
    return;
  }
  function text(id, value) {
    const el = $(id);
    if (el.textContent !== value) el.textContent = value;
  }
  function signed(id, value) {
    const el = $(id);
    text(id, (value > 0 ? "+" : "") + money(value));
    el.className = value > 0 ? "market-up" : value < 0 ? "market-down" : "";
  }
  function notify(value, error = false) {
    message.hidden = false;
    message.className = error ? "error" : "success";
    message.textContent = value;
  }
  function transact(fn) {
    const run = () => {
      const next = read(), result = fn(next);
      if (result?.changed !== false) localStorage.setItem(key, JSON.stringify(next));
      state = next;
      paint();
      return result;
    };
    const task = () => navigator.locks?.request ? navigator.locks.request(key, run) : run();
    chain = chain.catch(() => {
    }).then(task);
    return chain;
  }
  const views = /* @__PURE__ */ new Map();
  $("market-quotes").innerHTML = E.assets.map((a) => `<tr><th scope="row"><button type="button" data-symbol="${a.symbol}" aria-pressed="false"><strong>${a.symbol}</strong><span>${a.name}</span></button></th><td><strong id="price-${a.symbol}"></strong><span id="move-${a.symbol}"></span></td></tr>`).join("");
  for (const a of E.assets) views.set(a.symbol, { price: $("price-" + a.symbol), move: $("move-" + a.symbol), button: document.querySelector('[data-symbol="' + a.symbol + '"]') });
  function graph(history) {
    const values = history.slice(-range), low = Math.min(...values), high = Math.max(...values), pad = Math.max(10, (high - low) * 0.15), bottom = low - pad, top = high + pad;
    const points = values.map((v, i) => [(i / Math.max(1, values.length - 1) * 600).toFixed(2), (210 - (v - bottom) / (top - bottom) * 190).toFixed(2)]);
    return { d: points.map(([x, y], i) => (i ? "L" : "M") + x + " " + y).join(" "), low, high, last: points.at(-1)?.[0] || "600" };
  }
  function estimate() {
    text("market-owned", "Posiadane akcje: " + (state.positions[selected]?.quantity || 0) + " · wolne: " + (E.available(state).shares[selected] || 0));
    const quantity = Number(form.elements.quantity.value), price = form.elements.kind.value === "limit" ? Math.round(Number(form.elements.limit.value) * 100) : state.prices[selected].price;
    const valid = Number.isSafeInteger(quantity) && quantity > 0 && Number.isSafeInteger(price) && price > 0, value = valid ? quantity * price : 0, fee = valid ? E.fee(value) : 0, sell = form.elements.side.value === "sell";
    text("ticket-value", valid ? money(value) : "-");
    text("ticket-fee", valid ? money(fee) : "-");
    text("ticket-total-label", sell ? "Otrzymasz po prowizji" : "Razem z prowizją");
    text("ticket-total", valid ? money(sell ? value - fee : value + fee) : "-");
    text("market-submit", sell ? "Sprzedaj " + selected : "Kup " + selected);
  }
  const table = (heads, rows) => rows.length ? `<div class="table-wrap"><table><thead><tr>${heads.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table></div>` : '<div class="empty-state"><h3>Jeszcze nic tu nie ma</h3><p>Wybierz spółkę i złóż pierwsze wirtualne zlecenie.</p></div>';
  function ledger() {
    let html;
    if (tab === "positions") html = table(["Spółka", "Akcje", "Koszt zakupu", "Wartość teraz", "Wynik"], Object.entries(state.positions).map(([symbol, p]) => {
      const value = state.prices[symbol].price * p.quantity, profit = value - p.basis;
      return [esc(symbol), p.quantity, money(p.basis), money(value), `<strong class="${profit >= 0 ? "market-up" : "market-down"}">${profit > 0 ? "+" : ""}${money(profit)}</strong>`];
    }));
    if (tab === "orders") html = table(["Zlecenie", "Akcje / limit", "Status", ""], state.orders.slice(0, 40).map((o) => [`${esc(o.symbol)}<small>${o.side === "buy" ? "Kupno" : "Sprzedaż"} · ${o.kind === "limit" ? "Limit" : "Rynkowe"}</small>`, `${o.quantity} / ${o.limit ? money(o.limit) : "-"}`, esc(o.status), o.status === "Oczekujące" ? `<button type="button" class="secondary" data-cancel="${esc(o.id)}">Anuluj</button>` : ""]));
    if (tab === "trades") html = table(["Czas", "Transakcja", "Akcje", "Cena", "Prowizja"], state.trades.slice(0, 40).map((t) => [date.format(t.date), esc(t.symbol) + "<small>" + (t.side === "buy" ? "Kupno" : "Sprzedaż") + "</small>", t.quantity, money(t.price), money(t.fee)]));
    $("panel-" + tab).innerHTML = (tab === "positions" ? "" : '<p class="ticket-note">Ostatnie 40 zleceń lub transakcji.</p>') + html;
  }
  function paint() {
    const portfolio = E.portfolio(state);
    text("market-equity", money(portfolio.equity));
    text("market-free", money(portfolio.free));
    text("market-holdings", money(portfolio.holdings));
    signed("market-profit", portfolio.profit);
    for (const a2 of E.assets) {
      const p2 = state.prices[a2.symbol], v = views.get(a2.symbol), move2 = (p2.price / p2.open - 1) * 100;
      const formatted = money(p2.price);
      if (v.price.textContent !== formatted) {
        const first = !v.price.textContent;
        v.price.textContent = formatted;
        if (!first && !reduced.matches && !document.hidden && v.price.animate) {
          v.animation?.cancel();
          v.animation = v.price.animate([{ opacity: 0.5 }, { opacity: 1 }], { duration: 180 });
        }
      }
      v.move.textContent = (move2 >= 0 ? "▲ +" : "▼ ") + pct.format(move2) + "%";
      v.move.className = move2 >= 0 ? "market-up" : "market-down";
      v.button.setAttribute("aria-pressed", String(a2.symbol === selected));
    }
    const a = E.assets.find((a2) => a2.symbol === selected), p = state.prices[selected], move = (p.price / p.open - 1) * 100;
    const g = graph(p.history);
    text("market-sector", a.sector);
    text("market-chart-title", a.name);
    text("ticket-title", a.symbol + " / " + a.name);
    text("market-price", money(p.price));
    text("market-change", (move >= 0 ? "+" : "") + pct.format(move) + "%");
    $("market-change").className = move >= 0 ? "market-up" : "market-down";
    $("chart-line").setAttribute("d", g.d);
    $("chart-area").setAttribute("d", g.d + ` L${g.last} 230 L0 230Z`);
    $("price-chart").classList.toggle("negative", move < 0);
    $("price-chart").setAttribute("aria-label", "Przebieg kursu " + a.name + ", obecnie " + money(p.price));
    text("chart-low", money(g.low));
    text("chart-high", money(g.high));
    text("market-live", document.hidden ? "Notowania wstrzymane" : "Symulacja na żywo · " + date.format(state.lastTick));
    if (state.event) {
      const el = $("market-event");
      const content = `<span>${esc(state.event.symbol)} / ${esc(state.event.title)}</span><p>${esc(state.event.text)}</p>`;
      if (el.innerHTML !== content) el.innerHTML = content;
    }
    estimate();
    if (!document.querySelector(".market-ledger").contains(document.activeElement)) ledger();
  }
  $("market-quotes").addEventListener("click", (e) => {
    const button = e.target.closest("[data-symbol]");
    if (button) {
      selected = button.dataset.symbol;
      paint();
    }
  });
  document.querySelector(".chart-range").addEventListener("click", (e) => {
    const button = e.target.closest("[data-range]");
    if (!button) return;
    range = Number(button.dataset.range);
    for (const b of document.querySelectorAll("[data-range]")) b.setAttribute("aria-pressed", String(b === button));
    paint();
  });
  function selectTab(button) {
    tab = button.dataset.tab;
    for (const b of document.querySelectorAll("[data-tab]")) {
      const current = b === button;
      b.setAttribute("aria-selected", String(current));
      b.tabIndex = current ? 0 : -1;
      $("panel-" + b.dataset.tab).hidden = !current;
    }
    ledger();
  }
  document.querySelector(".market-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) selectTab(b);
  });
  document.querySelector(".market-tabs").addEventListener("keydown", (e) => {
    const tabs = [...document.querySelectorAll("[data-tab]")], index = tabs.indexOf(document.activeElement);
    if (index < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    selectTab(tabs[next]);
    tabs[next].focus();
  });
  form.addEventListener("input", estimate);
  form.addEventListener("change", () => {
    const limit = form.elements.kind.value === "limit";
    $("limit-label").hidden = !limit;
    form.elements.limit.disabled = !limit;
    form.elements.limit.required = limit;
    if (limit && !form.elements.limit.value) form.elements.limit.value = (state.prices[selected].price / 100).toFixed(2);
    estimate();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true;
    $("market-submit").disabled = true;
    const input = { symbol: selected, side: form.elements.side.value, kind: form.elements.kind.value, quantity: Number(form.elements.quantity.value), limit: Math.round(Number(form.elements.limit.value) * 100) };
    try {
      const o = await transact((s) => E.place(s, input));
      notify(o.status === "Wykonane" ? "Zlecenie wykonane. Portfel został zaktualizowany." : "Zlecenie oczekuje na wybrany kurs. Środki lub akcje są zarezerwowane.");
    } catch (error) {
      notify(error.message, true);
    } finally {
      busy = false;
      $("market-submit").disabled = false;
    }
  });
  document.querySelector(".market-ledger").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cancel]");
    if (!b) return;
    b.disabled = true;
    try {
      await transact((s) => E.cancel(s, b.dataset.cancel));
      ledger();
      notify("Zlecenie anulowane. Rezerwacja została zwolniona.");
    } catch (error) {
      notify(error.message, true);
      b.disabled = false;
    }
  });
  async function refresh() {
    if (document.hidden) return;
    try {
      const outcome = await transact((s) => E.tick(s));
      if (outcome.filled?.length) {
        ledger();
        notify("Wykonano zlecenia z limitem: " + outcome.filled.length + ".");
      }
    } catch (error) {
      notify(error.message, true);
    }
  }
  function schedule() {
    clearInterval(timer);
    timer = 0;
    if (!document.hidden) timer = setInterval(refresh, 5e3);
    text("market-live", document.hidden ? "Notowania wstrzymane" : "Symulacja na żywo");
  }
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("pagehide", () => clearInterval(timer));
  window.addEventListener("pageshow", schedule);
  window.addEventListener("storage", (e) => {
    if (e.key === key) try {
      state = read();
      paint();
    } catch {
      notify("Nie można odczytać danych z drugiej karty.", true);
    }
  });
  paint();
  schedule();
})();
