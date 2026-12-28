// Independent exhaustive pick/return comparison over varied small wallets.
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../static/js/gem_plan.js');
const { bill, purchasePlan, protect, visitors } = window.GemPlan;
const hues = ['white', 'blue', 'green', 'red', 'black'],
  all = [...hues, 'gold'];
let state = 72417;
function random(n) {
  state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return (state >>> 8) % n;
}
const map = (keys, value) => Object.fromEntries(keys.map((k) => [k, value(k)]));
const total = (obj) => Object.values(obj).reduce((n, m) => n + m, 0);
let tries = 0,
  snapshots = 0,
  over = 0,
  visits = 0;
for (let i = 0; i < 4800; i++) {
  const bonuses = map(hues, () => random(5));
  const cost = map(hues, () => random(7));
  const card = { cost, bonus: hues[random(5)] };
  const tokens = map(all, () => 0),
    n = i % 2 ? random(11) : 10;
  for (let j = 0; j < n; j++) tokens[all[random(6)]]++;
  const player = { tokens, bonuses };
  const bank = map(hues, (k) => Math.max(0, random(9) - tokens[k]));
  const initial = JSON.stringify([player, card, bank]);
  const gap = (t) =>
    Math.max(0, hues.reduce((r, k) => r + Math.max(0, cost[k] - bonuses[k] - t[k]), 0) - t.gold);
  const payment = bill(player, card);
  assert.equal(payment.short, gap(tokens));
  assert(total(payment.pay) === total(payment.cost) - payment.short);
  const take = purchasePlan({ seat: 0, players: [player], bank }, card);
  let best = gap(tokens),
    reached = take ? null : best;
  // Deliberately generate choices by recursion, independent of the UI logic.
  const stock = hues.filter((k) => bank[k] > 0);
  function pick(plan) {
    tries++;
    const hand = { ...tokens };
    for (const c of plan) hand[c]++;
    const count = Math.max(0, total(hand) - 10);
    let price = Infinity;
    function discard(d, start) {
      if (!d) {
        snapshots++;
        price = Math.min(price, gap(hand));
        return;
      }
      for (let j = start; j < all.length; j++) {
        const colour = all[j];
        if (!hand[colour]) continue;
        hand[colour]--;
        discard(d - 1, j);
        hand[colour]++;
      }
    }
    discard(count, 0);
    const drop = protect({ bonuses, tokens: hand }, card, count);
    assert.equal(total(drop), count);
    for (const [k, x] of Object.entries(drop)) {
      assert(hand[k] >= x && Number.isInteger(x) && x > 0);
      hand[k] -= x;
    }
    if (count) over++;
    assert.equal(gap(hand), price, 'best return must keep the target in reach');
    best = Math.min(best, price);
    if (take && plan.join('/') === take.join('/')) reached = price;
  }
  for (const k of stock) if (bank[k] >= 4) pick([k, k]);
  function mix(plan, j) {
    if (plan.length === Math.min(3, stock.length)) {
      if (plan.length) pick(plan);
      return;
    }
    for (let k = j; k < stock.length; k++) mix([...plan, stock[k]], k + 1);
  }
  mix([], 0);
  assert.equal(reached, best);
  assert.equal(!!take, best < gap(tokens));
  const nobles = Array.from({ length: 4 }, (_, id) => ({ id, need: map(hues, () => random(5)) }));
  for (const { n: lord, left, after } of visitors(player, nobles, card)) {
    const need = hues.map((k) => lord.need[k] - bonuses[k]);
    assert.equal(
      left,
      need.reduce((s, k) => s + Math.max(0, k), 0),
    );
    need[hues.indexOf(card.bonus)]--;
    assert.equal(
      after,
      need.reduce((s, k) => s + Math.max(0, k), 0),
    );
    visits++;
  }
  assert.equal(JSON.stringify([player, card, bank]), initial);
}
console.log('4800 wallets', { tries, snapshots, over, visits });
