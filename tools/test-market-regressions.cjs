const assert = require('node:assert/strict');
const E = require('../market-engine.js');

function rejectsMutation(change, label) {
  const state = E.create(1000);
  change(state);
  assert.throws(() => E.check(state), undefined, label);
}

rejectsMutation((s) => s.orders.push({ id: 'broken', symbol: 'XXX', side: 'buy', kind: 'limit', quantity: 1, limit: 10, status: 'Oczekujące', createdAt: 1000 }), 'unknown order symbol');
rejectsMutation((s) => s.orders.push({ id: 'broken', symbol: 'ALP', side: 'buy', kind: 'limit', quantity: -4, limit: 10, status: 'Oczekujące', createdAt: 1000 }), 'negative order quantity');
rejectsMutation((s) => s.trades.push({ id: 'broken', symbol: 'ALP', side: 'buy', quantity: '<img src=x onerror=alert(1)>', price: 100, fee: 1, date: 1000 }), 'trade HTML must not reach table rendering');
rejectsMutation((s) => s.prices.ALP.open = 0, 'invalid opening price');
rejectsMutation((s) => s.prices.ALP.history = [], 'empty chart series');
rejectsMutation((s) => s.prices.ALP.history[0] = null, 'invalid chart point');
rejectsMutation((s) => s.positions.ALP = null, 'null holding');
const order = (id, status = 'Oczekujące', side = 'buy', quantity = 1, limit = 1) => ({ id, symbol: 'ALP', side, kind: 'limit', quantity, limit, status, createdAt: 1000 });
rejectsMutation((s) => s.orders.push(order('duplicate'), order('duplicate')), 'two orders must not share an id');
rejectsMutation((s) => s.orders = Array.from({ length: 101 }, (_, i) => order(String(i), 'Anulowane')), 'overlong order history');
rejectsMutation((s) => s.trades = Array.from({ length: 101 }, (_, i) => ({ id: String(i), symbol: 'ALP', side: 'buy', quantity: 1, price: 100, fee: 1, date: 1000 })), 'overlong trade history');
rejectsMutation((s) => s.orders.push(order('unfunded', 'Oczekujące', 'buy', 100, 100000000)), 'orders must not reserve more than the balance');
rejectsMutation((s) => s.orders.push(order('unowned', 'Oczekujące', 'sell', 1, 100)), 'orders must not reserve unowned shares');
const validTrade = (id) => ({ id, symbol: 'ALP', side: 'buy', quantity: 1, price: 100, fee: 1, date: 1000 });
rejectsMutation((s) => s.trades.push(validTrade('same'), validTrade('same')), 'trade ids must not repeat');
rejectsMutation((s) => s.trades.push(validTrade('')), 'trade ids must not be blank');
rejectsMutation((s) => s.trades.push({ ...validTrade('negative'), date: -100 }), 'trade timestamps must be valid');
rejectsMutation((s) => { s.tick = -1; }, 'market tick cannot be negative');
rejectsMutation((s) => { s.lastTick = -1; }, 'last market update cannot predate the epoch');
assert.throws(() => E.tick(E.create(1000), Infinity), /czas aktualizacji/);
assert.throws(() => E.tick(E.create(1000), 999), /czas aktualizacji/);
assert.throws(() => E.tick({ ...E.create(1000), tick: Number.MAX_SAFE_INTEGER }, 7000), /czas aktualizacji/);

const state = E.create(1000);
const placed = E.place(state, { symbol: 'ALP', side: 'buy', kind: 'limit', quantity: 1, limit: 1 }, 1000);
assert.equal(placed.status, 'Oczekujące');
const stored = JSON.parse(JSON.stringify(state));
assert.deepEqual(E.check(stored), stored);
assert.equal(E.cancel(stored, placed.id).status, 'Anulowane');
const trade = E.place(stored, { symbol: 'ALP', side: 'buy', kind: 'market', quantity: 1 }, 2000);
assert.equal(trade.status, 'Wykonane');
assert.deepEqual(E.check(JSON.parse(JSON.stringify(stored))).trades[0].id, trade.id);
stored.event = { symbol: 'ALP', title: 'News', text: 'Sample', impact: 0.018, until: 1 };
stored.tick = 1;
E.tick(stored, 7000, () => 0.5);
assert.equal(stored.event, null, 'expired market event should disappear');
console.log('PASS: saved market state, malformed orders/trades/quotes, lifecycle of market event.');
