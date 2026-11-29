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
    document.querySelector("main").innerHTML = "<h2>Giełda dla klientów</h2><p>Giełda jest dostępna po zalogowaniu na konto klienta.</p>";
    return;
  }
  const $ = (id) => document.getElementById(id), esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const cash = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }), pct = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), date = new Intl.DateTimeFormat("pl-PL", { dateStyle: "short", timeStyle: "short" });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const money = (cents) => cash.format(cents / 100), key = "swistak_market_v1:" + user.login, form = $("market-order"), message = $("market-message");
  let selected = E.assets[0].symbol, range = 90, tab = "positions", state, timer = 0, chain = Promise.resolve(), busy = false, autoLimit = null;
  let initialized=false, storageBlocked=false, brokerLoadError=null;
  let brokerOrders = [];
  try { if(window.Bank) { await Bank.refresh(); brokerOrders=Bank.data().orders || []; } } catch (error) { brokerLoadError=error; }
  function read() {
    try {
      const raw=localStorage.getItem(key);
      if(!raw && initialized) throw Error('Zapis portfela został usunięty. Wstrzymano operacje, aby nie utworzyć nowego portfela.');
      return raw?E.check(JSON.parse(raw)):E.create();
    }catch(error){error.code='market-storage';throw error;}
  }
  function blockMarket(error) {
    storageBlocked=true;clearInterval(timer);timer=0;
    if($("market-live"))text("market-live","Operacje wstrzymane");
    for(const control of form.elements)control.disabled=true;
    for(const button of document.querySelectorAll('[data-market-side]'))button.disabled=true;
    notify(error.message+' Dane nie zostały nadpisane. Pobierz kopię i odśwież stronę po przywróceniu zapisu.',true);
    const download=document.createElement('button');download.type='button';download.className='secondary';download.textContent='Pobierz zapis portfela';
    download.onclick=()=>{
      let raw;try{raw=localStorage.getItem(key);}catch{return;}
      if(!raw){download.textContent='Brak zapisu do pobrania';return;}
      const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');
      link.href=url;link.download='swistak-portfel.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    message.append(document.createElement('br'),download);
  }
  try {
    state=read();
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state));
    initialized=true;
  }catch(error){blockMarket(error);return;}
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
      if(storageBlocked)throw Error('Operacje na portfelu są wstrzymane.');
      if (result?.changed !== false) try{localStorage.setItem(key, JSON.stringify(next));}catch(error){error.code='market-storage';throw error;}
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
    const valid = !form.elements.quantity.validity.stepMismatch && (form.elements.kind.value!=="limit" || !form.elements.limit.validity.stepMismatch) && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 1e4 && Number.isSafeInteger(price) && price > 0 && price <= 1e8, value = valid ? quantity * price : 0, fee = valid ? E.fee(value) : 0, sell = form.elements.side.value === "sell";
    text("ticket-value", valid ? money(value) : "-");
    text("ticket-fee", valid ? money(fee) : "-");
    text("ticket-total-label", sell ? "Otrzymasz po prowizji" : "Razem z prowizją");
    text("ticket-total", valid ? money(sell ? value - fee : value + fee) : "-");
    const broker = form.elements.venue?.value === 'broker';
    if(broker){text('ticket-fee','Ustala makler');text('ticket-total',valid?money(value):'-');}
    const feeCaption=$('ticket-fee').previousElementSibling;if(feeCaption)feeCaption.textContent=broker?'Prowizja maklerska':'Prowizja 0,1% (min. 0,01 zł)';
    text("market-submit", broker ? "Przekaż maklerowi" : sell ? "Sprzedaj " + selected : "Kup " + selected);
    if($('market-route-hint')) text('market-route-hint',broker ? 'Dyspozycja trafi do obsługi przez maklera. Nie rezerwuje środków ani akcji w portfelu poniżej.' : 'Zlecenie aktualizuje portfel w tym panelu. Limit ceny rezerwuje środki lub akcje do realizacji albo anulowania.');
    text('ticket-total-label',broker ? 'Wartość dyspozycji' : sell ? 'Otrzymasz po prowizji' : 'Razem z prowizją');
    for (const button of document.querySelectorAll('[data-market-side]')) button.setAttribute('aria-pressed',String(button.dataset.marketSide===form.elements.side.value));
  }
  const table = (heads, rows) => rows.length ? `<div class="table-wrap"><table><thead><tr>${heads.map((h) => "<th>" + h + "</th>").join("")}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table></div>` : `<div class="empty-state"><h3>${tab==='positions'?'Nie masz jeszcze akcji':tab==='orders'?'Brak zleceń':'Brak wykonanych transakcji'}</h3><p>${tab==='positions'?'Wybierz spółkę z listy i sprawdź koszt pierwszego zakupu.':tab==='orders'?'Zlecenia z panelu i dyspozycje do maklera pojawią się w tym miejscu.':'Po wykonaniu zlecenia zobaczysz tutaj cenę, liczbę akcji i prowizję.'}</p></div>`;
  function ledger() {
    let html;
    if (tab === "positions") html = table(["Spółka", "Akcje", "Koszt zakupu", "Wartość teraz", "Wynik", "Działanie"], Object.entries(state.positions).map(([symbol, p]) => {
      const value = state.prices[symbol].price * p.quantity, profit = value - p.basis;
      return [esc(symbol), p.quantity, money(p.basis), money(value), `<strong class="${profit >= 0 ? "market-up" : "market-down"}">${profit > 0 ? "+" : ""}${money(profit)}</strong>`, `<button type="button" class="secondary" data-position="${esc(symbol)}">Sprzedaj</button>`];
    }));
    if (tab === "orders") {
      const combined = [
        ...state.orders.map(o=>({time:o.createdAt,symbol:o.symbol,side:o.side,quantity:o.quantity,limit:o.limit,status:o.status,venue:'Panel',action:o.status==='Oczekujące'?`<button type="button" class="secondary" data-cancel="${esc(o.id)}">Anuluj</button>`:'—'})),
        ...brokerOrders.map(o=>({time:Date.parse(o.date),symbol:o.symbol,side:o.side,quantity:o.quantity,limit:o.price==null?null:Math.round(o.price*100),status:o.status,venue:'Makler',action:o.status==='Przyjęte'?`<button type="button" class="secondary" data-broker-cancel="${esc(o.id)}">Wycofaj</button>`:'—'}))
      ].sort((a,b)=>b.time-a.time).slice(0,40);
      html=table(['Data','Spółka / kierunek','Akcje / limit','Obsługa','Status','Działanie'],combined.map(o=>[date.format(o.time),esc(o.symbol)+'<small>'+(o.side==='buy'?'Kupno':'Sprzedaż')+'</small>',o.quantity+' / '+(o.limit?money(o.limit):'Rynkowe'),o.venue,'<span class="market-order-status">'+esc(o.status)+'</span>',o.action]));
    }
    if (tab === "trades") html = table(["Czas", "Transakcja", "Akcje", "Cena", "Prowizja"], state.trades.slice(0, 40).map((t) => [date.format(t.date), esc(t.symbol) + "<small>" + (t.side === "buy" ? "Kupno" : "Sprzedaż") + "</small>", t.quantity, money(t.price), money(t.fee)]));
    $("panel-" + tab).innerHTML = (tab === "positions" ? "" : '<p class="ticket-note">Ostatnie 40 zleceń lub transakcji.</p>') + html;
  }
  function paint() {
    const portfolio = E.portfolio(state);
    text("market-equity", money(portfolio.equity));
    text("market-free", money(portfolio.free));
    if($("market-reserved"))text("market-reserved",portfolio.cash>portfolio.free?"Zarezerwowane: "+money(portfolio.cash-portfolio.free):"Brak rezerwacji");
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
      v.move.textContent = (move2 > 0 ? "▲ +" : move2 < 0 ? "▼ " : "") + pct.format(move2) + "%";
      v.move.className = move2 > 0 ? "market-up" : move2 < 0 ? "market-down" : "market-flat";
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
    text("market-live", document.hidden ? "Notowania wstrzymane" : "Notowania na żywo · " + date.format(state.lastTick));
    const el = $("market-event");
    if (state.event) {
      const content = `<span>${esc(state.event.symbol)} / ${esc(state.event.title)}</span><p>${esc(state.event.text)}</p>`;
      if (el.innerHTML !== content) el.innerHTML = content;
    } else el.replaceChildren();
    estimate();
    if (!document.querySelector(".market-ledger").contains(document.activeElement)) ledger();
  }
  $("market-quotes").addEventListener("click", (e) => {
    const button = e.target.closest("[data-symbol]");
    if (button) {
      if (selected !== button.dataset.symbol && autoLimit !== null && form.elements.limit.value === autoLimit) {
        autoLimit = (state.prices[button.dataset.symbol].price / 100).toFixed(2);
        form.elements.limit.value = autoLimit;
      }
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
  document.querySelector('.market-side-buttons').addEventListener('click', event => {
    const button=event.target.closest('[data-market-side]'); if(!button)return;
    form.elements.side.value=button.dataset.marketSide; estimate();
    document.dispatchEvent(new CustomEvent('swistak:interaction',{detail:{kind:button.dataset.marketSide==='buy'?'pinch':'measure'}}));
  });
  form.addEventListener("input", (e) => {
    if (e.target === form.elements.limit) autoLimit = null;
    estimate();
  });
  $('market-search')?.addEventListener('input', event => {
    const fold=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/Ł/g,'L').toLocaleLowerCase('pl');
    const query=fold(event.target.value.trim());let count=0;
    for(const asset of E.assets){const row=views.get(asset.symbol).button.closest('tr');row.hidden=!fold(asset.symbol+' '+asset.name).includes(query);if(!row.hidden)count++;}
    text('market-search-count',count+' z '+E.assets.length+' spółek');
  });
  async function refreshBroker() {
    if(!window.Bank) return;
    await Bank.refresh(); brokerOrders=Bank.data().orders || [];ledger();
  }
  $('refresh-broker-orders')?.addEventListener('click',async event=>{
    const button=event.currentTarget;button.disabled=true;
    try{await refreshBroker();notify('Zlecenia zostały odświeżone.');}catch(error){notify(error.message,true);}finally{button.disabled=false;}
  });
  form.addEventListener("change", () => {
    const limit = form.elements.kind.value === "limit";
    $("limit-label").hidden = !limit;
    form.elements.limit.disabled = !limit;
    form.elements.limit.required = limit;
    if (limit && !form.elements.limit.value) {
      autoLimit = (state.prices[selected].price / 100).toFixed(2);
      form.elements.limit.value = autoLimit;
    }
    estimate();
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true;
    $("market-submit").disabled = true;
    const input = { symbol: selected, side: form.elements.side.value, kind: form.elements.kind.value, quantity: Number(form.elements.quantity.value), limit: Math.round(Number(form.elements.limit.value) * 100) };
    try {
      const broker=form.elements.venue?.value==='broker';
      const price=input.kind==='limit'?input.limit:state.prices[selected].price;
      if(window.BankUI && !await BankUI.confirm({title:broker?'Przekazać dyspozycję maklerowi?':'Potwierdź zlecenie',fields:[['Spółka',selected],['Kierunek',input.side==='buy'?'Kupno':'Sprzedaż'],['Liczba akcji',String(input.quantity)],['Rodzaj',input.kind==='limit'?'Limit '+money(price):'Po bieżącym kursie'],['Wartość orientacyjna',money(price*input.quantity)],['Szacowana prowizja',broker?'Ustala makler':money(E.fee(price*input.quantity))],['Obsługa',broker?'Makler':'Panel inwestycyjny']],accept:broker?'Przekaż maklerowi':'Złóż zlecenie'}))return;
      if(broker){
        await Bank.order(user.login,selected,input.quantity,{side:input.side,price:input.kind==='limit'?input.limit/100:null});
        brokerOrders=Bank.data().orders || [];selectTab(document.querySelector('[data-tab="orders"]'));
        notify('Dyspozycja została przekazana maklerowi. Status znajdziesz w zleceniach.');return;
      }
      const o = await transact(s=>{
        if(input.kind==='market' && s.prices[input.symbol].price!==price)throw Error('Kurs zmienił się od podsumowania. Sprawdź nową cenę i potwierdź ponownie.');
        return E.place(s,input);
      });
      notify(o.status === "Wykonane" ? "Zlecenie wykonane. Portfel został zaktualizowany." : "Zlecenie oczekuje na wybrany kurs. Środki lub akcje są zarezerwowane.");
    } catch (error) {
      if(error.code==='market-storage')blockMarket(error);else notify(error.message, true);
    } finally {
      busy = false;
      $("market-submit").disabled = storageBlocked;
    }
  });
  document.querySelector(".market-ledger").addEventListener("click", async (e) => {
    const position=e.target.closest('[data-position]');
    if(position){if(storageBlocked)return;selected=position.dataset.position;if(autoLimit!==null && form.elements.limit.value===autoLimit){autoLimit=(state.prices[selected].price/100).toFixed(2);form.elements.limit.value=autoLimit;}if(form.elements.venue)form.elements.venue.value='direct';form.elements.side.value='sell';form.elements.quantity.value=1;paint();document.querySelector('.market-ticket').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'start'});form.elements.quantity.focus({preventScroll:true});return;}
    const brokerCancel=e.target.closest('[data-broker-cancel]');
    if(brokerCancel){brokerCancel.disabled=true;try{await Bank.cancelOrder(brokerCancel.dataset.brokerCancel);brokerOrders=Bank.data().orders || [];ledger();notify('Dyspozycja została wycofana.');}catch(error){notify(error.message,true);brokerCancel.disabled=false;}return;}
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
    if (document.hidden || busy || storageBlocked) return;
    try {
      const outcome = await transact((s) => E.tick(s));
      if (outcome.filled?.length) {
        ledger();
        notify("Wykonano zlecenia z limitem: " + outcome.filled.length + ".");
      }
    } catch (error) {
      blockMarket(error);
    }
  }
  function schedule() {
    clearInterval(timer);
    timer = 0;
    if (!document.hidden && !storageBlocked) { refresh();timer = setInterval(refresh, 5e3); }
    text("market-live", document.hidden ? "Notowania wstrzymane" : "Notowania na żywo");
  }
  document.addEventListener("visibilitychange", schedule);
  window.addEventListener("pagehide", () => clearInterval(timer));
  window.addEventListener("pageshow", schedule);
  window.addEventListener("storage", (e) => {
    if (e.key === key || e.key===null) try {
      const focusedOrder = document.activeElement?.dataset.cancel;
      state = read();
      if(storageBlocked){storageBlocked=false;for(const control of form.elements)control.disabled=false;form.elements.limit.disabled=form.elements.kind.value!=='limit';for(const button of document.querySelectorAll('[data-market-side]'))button.disabled=false;schedule();}
      paint();
      ledger();
      if (focusedOrder) [...document.querySelectorAll("[data-cancel]")].find((button) => button.dataset.cancel === focusedOrder)?.focus();
    } catch {
      blockMarket(Error("Nie można odczytać danych portfela z drugiej karty."));
    }
  });
  document.querySelector('.market-ledger').addEventListener('focusout',()=>setTimeout(()=>{
    if(!document.querySelector('.market-ledger').contains(document.activeElement))ledger();
  },0));
  text('market-search-count',E.assets.length+' z '+E.assets.length+' spółek');
  if(brokerLoadError)notify('Nie udało się pobrać zleceń maklera. Użyj przycisku „Odśwież zlecenia”.',true);
  paint();
  if(location.hash==='#tab-orders')selectTab(document.querySelector('[data-tab="orders"]'));
  schedule();
})();
