// Calculations on one public market and this seat's own wallet.
// No hidden reserves, deck order or other seats are needed here.
window.GemPlan = (() => {
  'use strict';
  const hues = ['white', 'blue', 'green', 'red', 'black'];
  const total = (amounts) => Object.values(amounts).reduce((n, x) => n + x, 0);
  function bill(player, card) {
    const missing = {},
      pay = {},
      cost = {};
    for (const k of hues) {
      cost[k] = Math.max(0, card.cost[k] - player.bonuses[k]);
      pay[k] = Math.min(cost[k], player.tokens[k]);
      missing[k] = cost[k] - pay[k];
    }
    const need = total(missing);
    pay.gold = Math.min(need, player.tokens.gold);
    return { missing, pay, cost, short: need - pay.gold, discounts: Math.max(0, total(cost) - 10) };
  }
  // Keep the colours needed by the bookmark first. A return can be changed
  // before confirmation. Keep a joker in preference to any particular colour.
  function protect(player, card, count) {
    const tokens = { ...player.tokens },
      give = {};
    for (let i = 0; i < count; i++) {
      const order = hues.filter((k) => tokens[k] > 0).concat(tokens.gold ? ['gold'] : []);
      if (!order.length) return null;
      const loss = (k) => {
        const after = { ...tokens, [k]: tokens[k] - 1 };
        return bill({ ...player, tokens: after }, card).short;
      };
      const [colour] = order.sort(
        (a, b) =>
          loss(a) - loss(b) ||
          +(a === 'gold') - +(b === 'gold') ||
          tokens[b] - card.cost[b] + player.bonuses[b] - (tokens[a] - card.cost[a] + player.bonuses[a]),
      );
      give[colour] = (give[colour] || 0) + 1;
      tokens[colour]--;
    }
    return give;
  }
  function purchasePlan(view, card) {
    const mine = view.players[view.seat],
      stock = hues.filter((k) => view.bank[k]);
    const before = bill(mine, card);
    if (!stock.length || !before.short) return;
    const candidates = stock.filter((k) => view.bank[k] >= 4).map((k) => [k, k]);
    // Up to 10 three-colour and 5 two-of-a-kind options. Examine all legal
    // choices so a colourful pick can't hide a better same-colour one.
    const size = Math.min(3, stock.length);
    for (let i = 1; i < 1 << stock.length; i++) {
      const pick = stock.filter((_, j) => i & (1 << j));
      if (pick.length === size) candidates.push(pick);
    }
    let best;
    for (const pick of candidates) {
      const tokens = { ...mine.tokens };
      pick.forEach((k) => tokens[k]++);
      const extra = Math.max(0, total(tokens) - 10);
      const give = protect({ ...mine, tokens }, card, extra);
      for (const [k, n] of Object.entries(give)) tokens[k] -= n;
      const gain = before.short - bill({ ...mine, tokens }, card).short;
      if (gain <= 0) continue;
      const spread = hues.filter((k) => tokens[k]).length;
      const score = 1000 * gain - 100 * extra + 10 * spread + pick.length;
      if (!best || score > best.score) best = { pick, score };
    }
    return best?.pick;
  }
  function visitors(player, nobles, card) {
    return nobles
      .map((n) => {
        const left = hues.reduce((s, k) => s + Math.max(0, n.need[k] - player.bonuses[k]), 0);
        const gain = card && n.need[card.bonus] > player.bonuses[card.bonus] ? 1 : 0;
        return { n, left, after: left - gain };
      })
      .sort((a, b) => a.after - b.after || b.left - a.left || a.n.id - b.n.id);
  }
  return { bill, protect, purchasePlan, visitors };
})();
