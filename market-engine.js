((root, factory) => {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SwistakMarket = api;
})(globalThis, () => {
  "use strict";
  const assets = [
    { symbol: "ALP", name: "Alpine Energy", sector: "Energia", base: 12450 },
    { symbol: "NOR", name: "North Robotics", sector: "Technologia", base: 8620 },
    { symbol: "LAS", name: "Las i Papier", sector: "Przemysł", base: 4380 },
    { symbol: "GRO", name: "Grono Foods", sector: "Żywność", base: 6570 },
    { symbol: "TOR", name: "Tor Logistics", sector: "Transport", base: 11230 },
    { symbol: "MED", name: "Medica Labs", sector: "Zdrowie", base: 18480 },
    { symbol: "SKA", name: "Skała Materials", sector: "Przemysł", base: 5720 },
    { symbol: "CHM", name: "Chmura Systems", sector: "Technologia", base: 21340 }
  ];
  const INITIAL = 1e6, FEE = 1e-3;
  const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
  const fee = (value) => Math.max(1, Math.ceil(value * FEE));
  const asset = (symbol) => assets.find((a) => a.symbol === symbol);
  function create(now = Date.now()) {
    return { version: 1, cash: INITIAL, positions: {}, orders: [], trades: [], realized: 0, tick: 0, lastTick: now, event: null, prices: Object.fromEntries(assets.map((a) => [a.symbol, { price: a.base, previous: a.base, open: a.base, history: Array.from({ length: 48 }, (_, i) => Math.round(a.base * (1 + Math.sin(i * 0.33) * 6e-3 * (1 - i / 47)))) }])) };
  }
  function check(s) {
    if (!s || s.version !== 1 || !Number.isSafeInteger(s.cash) || s.cash < 0 || !s.prices || !s.positions || !Array.isArray(s.orders) || !Array.isArray(s.trades)) throw Error("Dane symulatora są nieprawidłowe.");
    for (const a of assets) if (!Number.isSafeInteger(s.prices[a.symbol]?.price) || s.prices[a.symbol].price <= 0 || !Array.isArray(s.prices[a.symbol].history)) throw Error("Brak poprawnych notowań.");
    if (!Number.isSafeInteger(s.realized) || !Number.isFinite(s.lastTick) || !Number.isSafeInteger(s.tick)) throw Error("Nieprawidłowy stan sesji.");
    for (const [symbol, p] of Object.entries(s.positions)) if (!asset(symbol) || !Number.isSafeInteger(p.quantity) || p.quantity < 1 || !Number.isSafeInteger(p.basis) || p.basis < 0) throw Error("Nieprawidłowa pozycja w portfelu.");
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
    if (o.side === "buy") {
      if (value + cost > free.cash) throw Error("Za mało wolnych środków. Uwzględnij prowizję i oczekujące zlecenia.");
      const p = s.positions[o.symbol] || (s.positions[o.symbol] = { quantity: 0, basis: 0 });
      p.quantity += o.quantity;
      p.basis += value + cost;
      s.cash -= value + cost;
    } else {
      if ((free.shares[o.symbol] || 0) < o.quantity) throw Error("Nie masz tylu wolnych akcji.");
      const p = s.positions[o.symbol], basis = o.quantity === p.quantity ? p.basis : Math.round(p.basis * o.quantity / p.quantity);
      p.quantity -= o.quantity;
      p.basis -= basis;
      s.cash += value - cost;
      s.realized += value - cost - basis;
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
    const { symbol, side, kind } = input, quantity = Number(input.quantity), limit = kind === "limit" ? Number(input.limit) : null;
    if (!asset(symbol) || !["buy", "sell"].includes(side) || !["market", "limit"].includes(kind) || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1e4) throw Error("Wybierz spółkę i podaj od 1 do 10 000 akcji.");
    if (kind === "limit" && (!Number.isSafeInteger(limit) || limit < 1 || limit > 1e8)) throw Error("Podaj poprawny limit ceny, do 1 000 000 zł.");
    if (s.orders.filter((o2) => o2.status === "Oczekujące").length >= 20) throw Error("Możesz mieć do 20 oczekujących zleceń.");
    const o = { id: id(), symbol, side, kind, quantity, limit, status: "Oczekujące", createdAt: now };
    if (kind === "market" || side === "buy" && s.prices[symbol].price <= limit || side === "sell" && s.prices[symbol].price >= limit) {
      execute(s, o, now);
    } else {
      const free = available(s), value = limit * quantity;
      if (side === "buy" && value + fee(value) > free.cash) throw Error("Za mało środków na rezerwację zlecenia.");
      if (side === "sell" && (free.shares[symbol] || 0) < quantity) throw Error("Nie masz tylu wolnych akcji.");
    }
    s.orders.unshift(o);
    const pending = s.orders.filter((o2) => o2.status === "Oczekujące"), closed = s.orders.filter((o2) => o2.status !== "Oczekujące").slice(0, 80);
    s.orders = [...pending, ...closed];
    return o;
  }
  function cancel(s, orderId) {
    const o = s.orders.find((o2) => o2.id === orderId);
    if (!o || o.status !== "Oczekujące") throw Error("Zlecenie nie oczekuje na realizację.");
    o.status = "Anulowane";
    return o;
  }
  function tick(s, now = Date.now(), random = Math.random) {
    check(s);
    if (now - s.lastTick < 5e3) return { changed: false, filled: [] };
    s.lastTick = now;
    s.tick++;
    const common = (random() - 0.5) * 4e-3;
    if (s.tick % 12 === 0) {
      const a = assets[Math.min(assets.length - 1, Math.floor(random() * assets.length))], positive = random() > 0.5;
      s.event = { symbol: a.symbol, title: positive ? "Dobre wyniki spółki" : "Słabsze prognozy spółki", text: a.name + (positive ? " publikuje w symulacji lepsze wyniki." : " obniża w symulacji prognozy sprzedaży."), impact: positive ? 0.018 : -0.018, until: s.tick + 3 };
    }
    for (const a of assets) {
      const p = s.prices[a.symbol], impulse = s.event?.symbol === a.symbol && s.tick <= s.event.until ? s.event.impact : 0;
      p.previous = p.price;
      p.price = Math.round(Math.max(a.base * 0.35, Math.min(a.base * 3.5, p.price * (1 + common + (random() - 0.5) * 0.012 + impulse))));
      p.history.push(p.price);
      if (p.history.length > 90) p.history.shift();
    }
    const filled = [];
    for (const o of s.orders) if (o.status === "Oczekujące" && (o.side === "buy" ? s.prices[o.symbol].price <= o.limit : s.prices[o.symbol].price >= o.limit)) {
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
