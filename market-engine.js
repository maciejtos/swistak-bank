((root, factory) => {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SwistakMarket = api;
})(globalThis, () => {
  "use strict";
  const assets = [
    { symbol: "ALP", name: "Alpejska Energia", sector: "Energia", base: 12450 },
    { symbol: "NOR", name: "Nora Technologie", sector: "Technologia", base: 8620 },
    { symbol: "LAS", name: "Sreberko Opakowania", sector: "Przemysł", base: 4380 },
    { symbol: "GRO", name: "Wafelek Smaki", sector: "Żywność", base: 6570 },
    { symbol: "TOR", name: "Tor Górski Logistyka", sector: "Transport", base: 11230 },
    { symbol: "MED", name: "Medycyna Alpejska", sector: "Zdrowie", base: 18480 },
    { symbol: "SKA", name: "Skała Surowce", sector: "Przemysł", base: 5720 },
    { symbol: "CHM", name: "Chmura Bankowa", sector: "Technologia", base: 21340 }
  ];
  const INITIAL = 1e6, FEE = 1e-3;
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const fee = (value) => Math.max(1, Math.ceil(value * FEE));
  const asset = (symbol) => assets.find((a) => a.symbol === symbol);
  function create(now = Date.now()) {
    return { version: 1, cash: INITIAL, positions: {}, orders: [], trades: [], realized: 0, tick: 0, lastTick: now, event: null, prices: Object.fromEntries(assets.map((a) => [a.symbol, { price: a.base, previous: a.base, open: a.base, history: Array.from({ length: 48 }, (_, i) => Math.round(a.base * (1 + Math.sin(i * 0.33) * 6e-3 * (1 - i / 47)))) }])) };
  }
  function check(s) {
    if (!s || s.version !== 1 || !Number.isSafeInteger(s.cash) || s.cash < 0 || !s.prices || Array.isArray(s.prices) || !s.positions || Array.isArray(s.positions) || !Array.isArray(s.orders) || !Array.isArray(s.trades)) throw Error("Dane giełdy są nieprawidłowe.");
    if (s.orders.length > 100 || s.trades.length > 100 || s.orders.filter((o) => o?.status === "Oczekujące").length > 20) throw Error("Zbyt wiele zapisanych zleceń lub transakcji.");
    for (const a of assets) {
      const p = s.prices[a.symbol];
      if (!p || ![p.price, p.previous, p.open].every((value) => Number.isSafeInteger(value) && value > 0) || !Array.isArray(p.history) || p.history.length < 2 || p.history.length > 90 || !p.history.every((value) => Number.isSafeInteger(value) && value > 0)) throw Error("Brak poprawnych notowań.");
    }
    if (!Number.isSafeInteger(s.realized) || !Number.isSafeInteger(s.lastTick) || s.lastTick < 0 || s.lastTick > 8640000000000000 || !Number.isSafeInteger(s.tick) || s.tick < 0) throw Error("Nieprawidłowy stan sesji.");
    for (const [symbol, p] of Object.entries(s.positions)) if (!asset(symbol) || !p || !Number.isSafeInteger(p.quantity) || p.quantity < 1 || !Number.isSafeInteger(p.basis) || p.basis < 0) throw Error("Nieprawidłowa pozycja w portfelu.");
    const orderIds = new Set();
    for (const o of s.orders) {
      if (!o || typeof o.id !== "string" || !o.id || !asset(o.symbol) || !["buy", "sell"].includes(o.side) || !["market", "limit"].includes(o.kind) || !Number.isSafeInteger(o.quantity) || o.quantity < 1 || o.quantity > 1e4 || !["Oczekujące", "Wykonane", "Anulowane", "Odrzucone"].includes(o.status) || (!Number.isSafeInteger(o.createdAt) || o.createdAt < 0 || o.createdAt > 8640000000000000) || (o.kind === "limit" ? !Number.isSafeInteger(o.limit) || o.limit < 1 || o.limit > 1e8 : o.limit !== null) || (o.status === "Oczekujące" && o.kind !== "limit")) throw Error("Nieprawidłowe zlecenie na giełdzie.");
      if (orderIds.has(o.id)) throw Error("Powielony identyfikator zlecenia.");
      orderIds.add(o.id);
    }
    const tradeIds = new Set();
    for (const t of s.trades) {
      if (!t || typeof t.id !== "string" || !t.id || tradeIds.has(t.id) || !asset(t.symbol) || !["buy", "sell"].includes(t.side) || !Number.isSafeInteger(t.quantity) || t.quantity < 1 || t.quantity > 1e4 || !Number.isSafeInteger(t.price) || t.price < 1 || !Number.isSafeInteger(t.fee) || t.fee < 1 || !Number.isSafeInteger(t.date) || t.date < 0 || t.date > 8640000000000000) throw Error("Nieprawidłowa transakcja na giełdzie.");
      tradeIds.add(t.id);
    }
    if (s.event !== null && (!s.event || !asset(s.event.symbol) || typeof s.event.title !== "string" || typeof s.event.text !== "string" || !Number.isFinite(s.event.impact) || !Number.isSafeInteger(s.event.until))) throw Error("Nieprawidłowe zdarzenie rynkowe.");
    const totals = Object.entries(s.positions).map(([symbol,p])=>s.prices[symbol].price*p.quantity);
    if (!totals.every(Number.isSafeInteger) || !Number.isSafeInteger(totals.reduce((a,b)=>a+b,0)+s.cash) || !Number.isSafeInteger(Object.values(s.positions).reduce((a,p)=>a+p.basis,0))) throw Error("Wartość portfela przekracza bezpieczny zakres obliczeń.");
    const free = available(s);
    if (!Number.isSafeInteger(free.cash) || Object.values(free.shares).some(n=>!Number.isSafeInteger(n))) throw Error("Nieprawidłowa wartość rezerwacji.");
    if (free.cash < 0 || Object.values(free.shares).some((quantity) => quantity < 0)) throw Error("Nieprawidłowa rezerwacja środków lub akcji.");
    return s;
  }
  function available(s, exclude) {
    let cash = s.cash;
    const shares = {};
    for (const [symbol, p] of Object.entries(s.positions)) shares[symbol] = p.quantity;
    for (const o of s.orders) if (o.status === "Oczekujące" && o.id !== exclude) {
      if (o.side === "buy") cash -= o.limit * o.quantity + fee(o.limit * o.quantity);
      else shares[o.symbol] = (shares[o.symbol] || 0) - o.quantity;
    }
    return { cash, shares };
  }
  function execute(s, o, now) {
    const price = s.prices[o.symbol].price, value = price * o.quantity, cost = fee(value), free = available(s, o.id);
    if (!Number.isSafeInteger(value) || !Number.isSafeInteger(value+cost)) throw Error("Wartość zlecenia przekracza bezpieczny zakres obliczeń.");
    if (o.side === "buy") {
      const existing=s.positions[o.symbol];
      if (!Number.isSafeInteger((existing?.quantity||0)+o.quantity) || !Number.isSafeInteger((existing?.basis||0)+value+cost)) throw Error("Wartość pozycji przekracza bezpieczny zakres obliczeń.");
      if (value + cost > free.cash) throw Error("Za mało wolnych środków. Uwzględnij prowizję i oczekujące zlecenia.");
      const p = s.positions[o.symbol] || (s.positions[o.symbol] = { quantity: 0, basis: 0 });
      p.quantity += o.quantity;
      p.basis += value + cost;
      s.cash -= value + cost;
    } else {
      if ((free.shares[o.symbol] || 0) < o.quantity) throw Error("Nie masz tylu wolnych akcji.");
      const p = s.positions[o.symbol], denominator=BigInt(p.quantity);
      const basis=o.quantity===p.quantity?p.basis:Number((BigInt(p.basis)*BigInt(o.quantity)+denominator/2n)/denominator);
      const nextCash=BigInt(s.cash)+BigInt(value)-BigInt(cost),nextRealized=BigInt(s.realized)+BigInt(value)-BigInt(cost)-BigInt(basis);
      const safe=n=>n>=BigInt(Number.MIN_SAFE_INTEGER)&&n<=BigInt(Number.MAX_SAFE_INTEGER);
      if(!safe(nextCash)||!safe(nextRealized))throw Error('Wynik sprzedaży przekracza bezpieczny zakres obliczeń.');
      p.quantity -= o.quantity;
      p.basis -= basis;
      s.cash = Number(nextCash);
      s.realized = Number(nextRealized);
      if (!p.quantity) delete s.positions[o.symbol];
    }
    o.status = "Wykonane";
    o.filledAt = now;
    o.price = price;
    s.trades.unshift({ id: o.id, symbol: o.symbol, side: o.side, quantity: o.quantity, price, fee: cost, date: now });
    s.trades.length = Math.min(100, s.trades.length);
    return o;
  }
  function place(s, input, now = Date.now()) {
    check(s);
    if(!Number.isSafeInteger(now)||now<0||now>8640000000000000)throw Error('Nieprawidłowy czas zlecenia.');
    const { symbol, side, kind } = input, quantity = Number(input.quantity), limit = kind === "limit" ? Number(input.limit) : null;
    if (!asset(symbol) || !["buy", "sell"].includes(side) || !["market", "limit"].includes(kind) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e4) throw Error("Wybierz spółkę i podaj od 1 do 10 000 akcji.");
    if (kind === "limit" && (!Number.isSafeInteger(limit) || limit < 1 || limit > 1e8)) throw Error("Podaj poprawny limit ceny, do 1 000 000 zł.");
    const immediate=kind==='market'||side==='buy'&&s.prices[symbol].price<=limit||side==='sell'&&s.prices[symbol].price>=limit;
    if (!immediate && s.orders.filter((o2) => o2.status === "Oczekujące").length >= 20) throw Error("Możesz mieć do 20 oczekujących zleceń.");
    const o = { id: id(), symbol, side, kind, quantity, limit, status: "Oczekujące", createdAt: now };
    if (immediate) {
      execute(s, o, now);
    } else {
      const free = available(s), value = limit * quantity;
      if (side === "buy" && value + fee(value) > free.cash) throw Error("Za mało środków na rezerwację zlecenia.");
      if (side === "sell" && (free.shares[symbol] || 0) < quantity) throw Error("Nie masz tylu wolnych akcji.");
    }
    s.orders.unshift(o);
    const pending = s.orders.filter((o2) => o2.status === "Oczekujące"), closed = s.orders.filter((o2) => o2.status !== "Oczekujące").slice(0, 80);
    s.orders = [...pending, ...closed];
    check(s);
    return o;
  }
  function cancel(s, orderId) {
    check(s);
    const o = s.orders.find((o2) => o2.id === orderId);
    if (!o || o.status !== "Oczekujące") throw Error("Zlecenie nie oczekuje na realizację.");
    o.status = "Anulowane";
    return o;
  }
  function tick(s, now = Date.now(), random = Math.random) {
    check(s);
    if (!Number.isSafeInteger(now) || now > 8640000000000000 || now < s.lastTick || s.tick >= Number.MAX_SAFE_INTEGER) throw Error("Nieprawidłowy czas aktualizacji notowań.");
    if (now - s.lastTick < 5e3) return { changed: false, filled: [] };
    s.lastTick = now;
    s.tick++;
    if (s.event && s.tick > s.event.until) s.event = null;
    const common = (random() - 0.5) * 4e-3;
    if (s.tick % 12 === 0) {
      const a = assets[Math.min(assets.length - 1, Math.floor(random() * assets.length))], positive = random() > 0.5;
      s.event = { symbol: a.symbol, title: positive ? "Dobre wyniki spółki" : "Słabsze prognozy spółki", text: a.name + (positive ? " publikuje lepsze wyniki." : " obniża prognozy sprzedaży."), impact: positive ? 0.018 : -0.018, until: s.tick + 3 };
    }
    for (const a of assets) {
      const p = s.prices[a.symbol], impulse = s.event?.symbol === a.symbol && s.tick <= s.event.until ? s.event.impact : 0;
      p.previous = p.price;
      p.price = Math.round(Math.max(a.base * 0.35, Math.min(a.base * 3.5, p.price * (1 + common + (random() - 0.5) * 0.012 + impulse))));
      p.history.push(p.price);
      if (p.history.length > 90) p.history.shift();
    }
    const filled = [];
    for (const o of s.orders.filter(o=>o.status==="Oczekujące").sort((a,b)=>a.createdAt-b.createdAt)) if (o.status === "Oczekujące" && (o.side === "buy" ? s.prices[o.symbol].price <= o.limit : s.prices[o.symbol].price >= o.limit)) {
      try {
        execute(s, o, now);
        filled.push(o.id);
      } catch {
        o.status = "Odrzucone";
      }
    }
    return { changed: true, filled };
  }
  function portfolio(s) {
    const holdings = Object.entries(s.positions).reduce((sum, [symbol, p]) => sum + s.prices[symbol].price * p.quantity, 0), basis = Object.values(s.positions).reduce((sum, p) => sum + p.basis, 0);
    return { cash: s.cash, free: available(s).cash, holdings, equity: s.cash + holdings, profit: s.cash + holdings - INITIAL, unrealized: holdings - basis, realized: s.realized };
  }
  return { assets, INITIAL, FEE, fee, create, check, available, place, cancel, tick, portfolio };
});
