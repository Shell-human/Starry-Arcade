/*! DeskPark https://github.com/solitern/DeskPark
MIT License

Copyright (c) 2026 solitern

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

// entry.ts
var import_node_readline = require("node:readline");

// src/core/clone.ts
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// src/core/cards.ts
var SUITS = ["S", "H", "C", "D"];
var SMALL_JOKER = 16;
var BIG_JOKER = 17;
var SUIT_SYMBOL = {
  S: "\u2660",
  H: "\u2665",
  C: "\u2663",
  D: "\u2666",
  J: ""
};
function rankLabel(rank) {
  switch (rank) {
    case 11:
      return "J";
    case 12:
      return "Q";
    case 13:
      return "K";
    case 14:
    case 1:
      return "A";
    case SMALL_JOKER:
      return "\u5C0F\u738B";
    case BIG_JOKER:
      return "\u5927\u738B";
    default:
      return String(rank);
  }
}
function cardLabel(card) {
  if (card.suit === "J") return rankLabel(card.rank);
  return SUIT_SYMBOL[card.suit] + rankLabel(card.rank);
}
function createDeck(decks = 1, withJokers = true) {
  const cards = [];
  let id = 0;
  for (let d = 0; d < decks; d++) {
    for (const suit of SUITS) {
      for (let rank = 2; rank <= 14; rank++) cards.push({ id: id++, suit, rank });
    }
    if (withJokers) {
      cards.push({ id: id++, suit: "J", rank: SMALL_JOKER });
      cards.push({ id: id++, suit: "J", rank: BIG_JOKER });
    }
  }
  return cards;
}
var SUIT_ORDER = { J: 4, S: 3, H: 2, C: 1, D: 0 };
function sortCards(cards, value) {
  return [...cards].sort(
    (a, b) => value(b) - value(a) || SUIT_ORDER[b.suit] - SUIT_ORDER[a.suit] || a.id - b.id
  );
}
function removeCards(hand, ids2) {
  const want = new Set(ids2);
  if (want.size !== ids2.length) return null;
  const rest = hand.filter((c) => !want.has(c.id));
  if (rest.length !== hand.length - ids2.length) return null;
  return rest;
}
function pickCards(hand, ids2) {
  const byId2 = new Map(hand.map((c) => [c.id, c]));
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const id of ids2) {
    const c = byId2.get(id);
    if (!c || seen.has(id)) return null;
    seen.add(id);
    out.push(c);
  }
  return out;
}

// src/core/rng.ts
var Rng = class {
  constructor(state) {
    this.state = state;
    this.state = state >>> 0;
  }
  next() {
    let t = this.state = this.state + 1831565813 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  /** [0, n) 的整数 */
  int(n2) {
    return Math.floor(this.next() * n2);
  }
  pick(items) {
    return items[this.int(items.length)];
  }
  /** 原地洗牌（Fisher–Yates） */
  shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
};

// src/core/ai.ts
function cardsText(cards) {
  return cards.length ? cards.map(cardLabel).join(" ") : "\uFF08\u65E0\uFF09";
}
function uniqueOptions(options, max = 32) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const o of options) {
    const key2 = JSON.stringify(o.action);
    if (seen.has(key2)) continue;
    seen.add(key2);
    out.push(o);
    if (out.length >= max) break;
  }
  return out;
}
function withRecommended(recommended, options, max = 32) {
  const key2 = JSON.stringify(recommended);
  const hit = options.find((o) => JSON.stringify(o.action) === key2);
  const first = { label: `${hit?.label ?? "\u89C4\u5219\u5EFA\u8BAE"}\uFF08\u89C4\u5219\u7535\u8111\u7684\u5EFA\u8BAE\uFF09`, action: recommended };
  return uniqueOptions([first, ...options], max);
}
function seatName(me, other, n2, names) {
  if (other === me) return "\u4F60";
  const d = (other - me + n2) % n2;
  const rel2 = n2 === 3 ? d === 1 ? "\u4E0B\u5BB6" : "\u4E0A\u5BB6" : n2 === 4 ? ["", "\u4E0B\u5BB6", "\u5BF9\u5BB6", "\u4E0A\u5BB6"][d] : `${d} \u53F7\u4F4D`;
  return names?.[other] ? `${rel2}\u300C${names[other]}\u300D` : rel2;
}

// src/games/guandan/patterns.ts
var GD_KIND_NAME = {
  single: "\u5355\u5F20",
  pair: "\u5BF9\u5B50",
  trio: "\u4E09\u540C\u5F20",
  fullhouse: "\u4E09\u5E26\u4E8C",
  straight: "\u987A\u5B50",
  tube: "\u4E09\u8FDE\u5BF9",
  plate: "\u94A2\u677F",
  bomb: "\u70B8\u5F39",
  straightflush: "\u540C\u82B1\u987A",
  jokerbomb: "\u5929\u738B\u70B8"
};
function isWild(card, level) {
  return card.suit === "H" && card.rank === level;
}
function gdRankValue(rank, level) {
  if (rank === SMALL_JOKER) return 16;
  if (rank === BIG_JOKER) return 17;
  if (rank === level) return 15;
  return rank;
}
function gdValue(card, level) {
  return gdRankValue(card.rank, level);
}
function bombPower(p) {
  if (p.kind === "jokerbomb") return 100;
  if (p.kind === "straightflush") return 5.5;
  if (p.kind === "bomb") return p.size;
  return 0;
}
function isBombPattern(p) {
  return bombPower(p) > 0;
}
function gdBeats(a, b) {
  const pa = bombPower(a);
  const pb = bombPower(b);
  if (pa > 0 || pb > 0) {
    if (pa !== pb) return pa > pb;
    return a.main > b.main;
  }
  return a.kind === b.kind && a.size === b.size && a.main > b.main;
}
function windowRanks(top, len) {
  const out = [];
  for (let r = top - len + 1; r <= top; r++) out.push(r);
  return out;
}
function toWindowRank(rank, window) {
  if (rank === 14 && window.includes(1)) return 1;
  return rank;
}
function fitsChain(normals, wilds, top, len, per) {
  const window = windowRanks(top, len);
  const cnt = /* @__PURE__ */ new Map();
  for (const c of normals) {
    const r = toWindowRank(c.rank, window);
    if (!window.includes(r)) return false;
    cnt.set(r, (cnt.get(r) ?? 0) + 1);
  }
  let need = 0;
  for (const r of window) {
    const c = cnt.get(r) ?? 0;
    if (c > per) return false;
    need += per - c;
  }
  return need === wilds;
}
function classify(cards, level) {
  const n2 = cards.length;
  if (n2 === 0) return [];
  const out = [];
  const push = (kind, main) => out.push({ kind, main, size: n2 });
  const wildCards = cards.filter((c) => isWild(c, level));
  const w = wildCards.length;
  const normals = cards.filter((c) => !isWild(c, level));
  const jokers = normals.filter((c) => c.suit === "J");
  const plain = normals.filter((c) => c.suit !== "J");
  const small = jokers.filter((c) => c.rank === SMALL_JOKER).length;
  const big = jokers.length - small;
  const plainRanks = [...new Set(plain.map((c) => c.rank))];
  if (n2 === 4 && small === 2 && big === 2) {
    push("jokerbomb", 100);
    return out;
  }
  if (n2 === 1) {
    push("single", gdValue(cards[0], level));
    return out;
  }
  if (jokers.length === 0 && plainRanks.length <= 1) {
    const rank = plainRanks[0] ?? level;
    const v = gdRankValue(rank, level);
    if (n2 === 2) push("pair", v);
    if (n2 === 3) push("trio", v);
    if (n2 >= 4 && n2 <= 10) push("bomb", v);
  }
  if (n2 === 2 && jokers.length === 2 && (small === 2 || big === 2)) {
    push("pair", small === 2 ? 16 : 17);
  }
  if (n2 === 5) {
    if (jokers.length > 0) {
      if (jokers.length === 2 && (small === 2 || big === 2) && plainRanks.length <= 1) {
        const rank = plainRanks[0] ?? level;
        push("fullhouse", gdRankValue(rank, level));
      }
    } else {
      const cnt = /* @__PURE__ */ new Map();
      for (const c of plain) cnt.set(c.rank, (cnt.get(c.rank) ?? 0) + 1);
      const ranks = [...cnt.keys()];
      const tried = /* @__PURE__ */ new Set();
      if (ranks.length === 2) {
        for (const [t, p] of [
          [ranks[0], ranks[1]],
          [ranks[1], ranks[0]]
        ]) {
          const ct = cnt.get(t);
          const cp = cnt.get(p);
          if (ct <= 3 && cp <= 2 && 3 - ct + (2 - cp) === w) {
            const v = gdRankValue(t, level);
            if (!tried.has(v)) {
              tried.add(v);
              push("fullhouse", v);
            }
          }
        }
      } else if (ranks.length === 1 && w === 2 && cnt.get(ranks[0]) === 3 && ranks[0] !== level) {
        push("fullhouse", gdRankValue(ranks[0], level));
      }
    }
  }
  if (jokers.length === 0) {
    if (n2 === 5) {
      const suits = new Set(plain.map((c) => c.suit));
      for (let top = 14; top >= 5; top--) {
        if (fitsChain(plain, w, top, 5, 1)) {
          push("straight", top);
          if (suits.size <= 1) push("straightflush", top);
          break;
        }
      }
    }
    if (n2 === 6) {
      for (let top = 14; top >= 3; top--) {
        if (fitsChain(plain, w, top, 3, 2)) {
          push("tube", top);
          break;
        }
      }
      for (let top = 14; top >= 2; top--) {
        if (fitsChain(plain, w, top, 2, 3)) {
          push("plate", top);
          break;
        }
      }
    }
  }
  return out;
}
var LEAD_ORDER = [
  "jokerbomb",
  "bomb",
  "straightflush",
  "plate",
  "tube",
  "straight",
  "fullhouse",
  "trio",
  "pair",
  "single"
];
function strongest(patterns) {
  return [...patterns].sort(
    (a, b) => bombPower(b) - bombPower(a) || LEAD_ORDER.indexOf(a.kind) - LEAD_ORDER.indexOf(b.kind) || b.main - a.main
  )[0];
}
function resolveGd(cards, level, target) {
  const pats = classify(cards, level);
  if (pats.length === 0) return null;
  if (!target) return strongest(pats);
  const ok = pats.filter((p) => gdBeats(p, target));
  return ok.length ? strongest(ok) : null;
}

// src/games/guandan/moves.ts
function indexHand(hand, level) {
  const idx = { wilds: [], byRank: /* @__PURE__ */ new Map(), small: [], big: [] };
  for (const c of hand) {
    if (isWild(c, level)) idx.wilds.push(c);
    else if (c.rank === SMALL_JOKER) idx.small.push(c);
    else if (c.rank === BIG_JOKER) idx.big.push(c);
    else {
      const list = idx.byRank.get(c.rank) ?? [];
      list.push(c);
      idx.byRank.set(c.rank, list);
    }
  }
  return idx;
}
function finalize(cards, level, target, wilds) {
  const pattern = resolveGd(cards, level, target);
  if (!pattern) return null;
  if (target && !gdBeats(pattern, target)) return null;
  return { cards, pattern, wilds };
}
function sameRank(idx, size, maxWilds) {
  const out = [];
  for (const [rank, list] of idx.byRank) {
    const nat = Math.min(list.length, size);
    const need = size - nat;
    if (need <= Math.min(maxWilds, idx.wilds.length)) {
      out.push({ rank, cards: [...list.slice(0, nat), ...idx.wilds.slice(0, need)], wilds: need });
    }
  }
  return out;
}
var CHAIN_SPEC = {
  straight: { len: 5, per: 1, minTop: 5 },
  straightflush: { len: 5, per: 1, minTop: 5 },
  tube: { len: 3, per: 2, minTop: 3 },
  plate: { len: 2, per: 3, minTop: 2 }
};
function chainCandidates(idx, kind, level, target) {
  const spec = CHAIN_SPEC[kind];
  const out = [];
  const suits = kind === "straightflush" ? ["S", "H", "C", "D"] : [null];
  for (const suit of suits) {
    for (let top = spec.minTop; top <= 14; top++) {
      const cards = [];
      let wildsUsed = 0;
      let ok = true;
      for (let r = top - spec.len + 1; r <= top; r++) {
        const natural = r === 1 ? 14 : r;
        const pool = (idx.byRank.get(natural) ?? []).filter((c) => !suit || c.suit === suit);
        const take = Math.min(pool.length, spec.per);
        cards.push(...pool.slice(0, take));
        wildsUsed += spec.per - take;
        if (wildsUsed > idx.wilds.length) {
          ok = false;
          break;
        }
      }
      if (!ok || wildsUsed === spec.len * spec.per) continue;
      cards.push(...idx.wilds.slice(0, wildsUsed));
      const cand = finalize(cards, level, target, wildsUsed);
      if (cand && (kind !== "straightflush" || cand.pattern.kind === "straightflush"))
        out.push(cand);
    }
  }
  return out;
}
function candidatesOfKind(hand, level, kind, target) {
  const idx = indexHand(hand, level);
  const out = [];
  const add = (cards, wilds) => {
    const c = finalize(cards, level, target, wilds);
    if (c && c.pattern.kind === kind) out.push(c);
  };
  switch (kind) {
    case "single": {
      for (const [, list] of idx.byRank) add([list[0]], 0);
      if (idx.small.length) add([idx.small[0]], 0);
      if (idx.big.length) add([idx.big[0]], 0);
      if (idx.wilds.length && !idx.byRank.has(level)) add([idx.wilds[0]], 1);
      break;
    }
    case "pair":
    case "trio": {
      const size = kind === "pair" ? 2 : 3;
      for (const s of sameRank(idx, size, 2)) add(s.cards, s.wilds);
      if (kind === "pair") {
        if (idx.small.length >= 2) add(idx.small.slice(0, 2), 0);
        if (idx.big.length >= 2) add(idx.big.slice(0, 2), 0);
        if (idx.wilds.length >= 2 && !idx.byRank.has(level)) add(idx.wilds.slice(0, 2), 2);
      }
      break;
    }
    case "bomb": {
      for (let size = 4; size <= 10; size++) {
        for (const s of sameRank(idx, size, 2)) {
          add(s.cards, s.wilds);
        }
      }
      break;
    }
    case "fullhouse": {
      const trios = sameRank(idx, 3, 2);
      for (const t of trios) {
        const left = idx.wilds.length - t.wilds;
        let best = null;
        for (const [rank, list] of idx.byRank) {
          if (rank === t.rank) continue;
          const nat = Math.min(list.length, 2);
          const need = 2 - nat;
          if (need > left) continue;
          const value = gdRankValue(rank, level) + need * 20 + (list.length >= 3 ? 8 : 0);
          if (!best || value < best.value) {
            best = {
              cards: [...list.slice(0, nat), ...idx.wilds.slice(t.wilds, t.wilds + need)],
              wilds: need,
              value
            };
          }
        }
        for (const jokers of [idx.small, idx.big]) {
          if (jokers.length >= 2) {
            const value = gdRankValue(jokers[0].rank, level) + 10;
            if (!best || value < best.value) best = { cards: jokers.slice(0, 2), wilds: 0, value };
          }
        }
        if (best) add([...t.cards, ...best.cards], t.wilds + best.wilds);
      }
      break;
    }
    case "straight":
    case "straightflush":
    case "tube":
    case "plate":
      return chainCandidates(idx, kind, level, target);
    case "jokerbomb":
      if (idx.small.length === 2 && idx.big.length === 2) add([...idx.small, ...idx.big], 0);
      break;
  }
  return out;
}
var NON_BOMB = ["single", "pair", "trio", "fullhouse", "straight", "tube", "plate"];
var BOMBS = ["bomb", "straightflush", "jokerbomb"];
function gdCandidates(hand, level, target) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (list) => {
    for (const c of list) {
      const key2 = c.cards.map((x) => x.id).sort((a, b) => a - b).join(",");
      if (seen.has(key2)) continue;
      seen.add(key2);
      out.push(c);
    }
  };
  if (!target) {
    for (const k of [...NON_BOMB, ...BOMBS]) push(candidatesOfKind(hand, level, k, null));
    return out;
  }
  if (!isBombPattern(target)) push(candidatesOfKind(hand, level, target.kind, target));
  for (const k of BOMBS) push(candidatesOfKind(hand, level, k, target));
  return out;
}
function planHand(hand, level) {
  const idx = indexHand(hand, level);
  const groups = [];
  const by = /* @__PURE__ */ new Map();
  for (const [r, list] of idx.byRank) by.set(r, [...list]);
  const take = (rank, n2) => {
    const list = by.get(rank);
    const got = list.splice(0, n2);
    if (list.length === 0) by.delete(rank);
    return got;
  };
  const count = (rank) => by.get(rank === 1 ? 14 : rank)?.length ?? 0;
  if (idx.small.length === 2 && idx.big.length === 2) {
    groups.push({ kind: "jokerbomb", cards: [...idx.small, ...idx.big], main: 100 });
  } else {
    for (const j of [idx.small, idx.big]) {
      if (j.length === 2)
        groups.push({ kind: "pair", cards: j, main: gdRankValue(j[0].rank, level) });
      else if (j.length === 1)
        groups.push({ kind: "single", cards: j, main: gdRankValue(j[0].rank, level) });
    }
  }
  for (const [r, list] of [...by]) {
    if (list.length >= 4) {
      groups.push({ kind: "bomb", cards: take(r, list.length), main: gdRankValue(r, level) });
    }
  }
  for (let top = 14; top >= 2; top--) {
    const lo = top - 1;
    if (count(lo) === 3 && count(top) === 3) {
      const cards = [...take(lo === 1 ? 14 : lo, 3), ...take(top, 3)];
      groups.push({ kind: "plate", cards, main: top });
    }
  }
  for (let top = 14; top >= 3; top--) {
    if (count(top - 2) === 2 && count(top - 1) === 2 && count(top) === 2) {
      const cards = [top - 2, top - 1, top].flatMap((r) => take(r === 1 ? 14 : r, 2));
      groups.push({ kind: "tube", cards, main: top });
    }
  }
  for (let top = 5; top <= 14; top++) {
    const ranks = [0, 1, 2, 3, 4].map((i) => top - 4 + i);
    if (!ranks.every((r) => count(r) >= 1)) continue;
    const singles2 = ranks.filter((r) => count(r) === 1).length;
    if (singles2 >= 3) {
      const cards = ranks.flatMap((r) => take(r === 1 ? 14 : r, 1));
      groups.push({ kind: "straight", cards, main: top });
    }
  }
  const trios = [];
  const pairs = [];
  const singles = [];
  for (const [r, list] of [...by].sort(
    (a, b) => gdRankValue(a[0], level) - gdRankValue(b[0], level)
  )) {
    const v = gdRankValue(r, level);
    if (list.length === 3) trios.push({ kind: "trio", cards: [...list], main: v });
    else if (list.length === 2) pairs.push({ kind: "pair", cards: [...list], main: v });
    else singles.push({ kind: "single", cards: [...list], main: v });
  }
  for (const t of trios) {
    const i = pairs.findIndex((p) => p.main < 14);
    if (i >= 0) {
      const p = pairs.splice(i, 1)[0];
      t.cards.push(...p.cards);
      t.kind = "fullhouse";
    }
  }
  groups.push(...trios, ...pairs, ...singles);
  const bombs = groups.filter((g) => g.kind === "bomb" || g.kind === "jokerbomb").length;
  const control = groups.filter(
    (g) => g.kind !== "bomb" && g.kind !== "jokerbomb" && g.main >= 16
  ).length;
  const turns = groups.length - bombs * 0.6 - control * 0.4 - idx.wilds.length * 0.7;
  return { groups, wilds: idx.wilds, turns };
}

// src/games/guandan/bot.ts
var ids = (cards) => cards.map((c) => c.id);
function without(hand, cards) {
  const s = new Set(cards.map((c) => c.id));
  return hand.filter((c) => !s.has(c.id));
}
function gdBot(view, seat, rng) {
  if (view.phase === "roundOver") return { type: "ready" };
  const hand = view.hand;
  const level = view.level;
  if (view.phase === "tribute") return { type: "return", card: chooseReturn(hand, level).id };
  const partner = (seat + 2) % 4;
  const opponents = [(seat + 1) % 4, (seat + 3) % 4].filter((s) => !view.finished.includes(s));
  const minOpp = opponents.length ? Math.min(...opponents.map((s) => view.handCounts[s])) : 99;
  const whole = resolveGd(hand, level, view.lastPlay?.pattern ?? null);
  if (whole) return { type: "play", cards: ids(hand) };
  if (!view.lastPlay) return lead(hand, level, view, seat, minOpp, rng);
  const last = view.lastPlay;
  const candidates = gdCandidates(hand, level, last.pattern);
  if (candidates.length === 0) return { type: "pass" };
  if (last.seat === partner) return { type: "pass" };
  const base = planHand(hand, level).turns;
  const danger = Math.min(minOpp, view.handCounts[last.seat]);
  const threat = danger <= 2 ? 120 : danger <= 5 ? 20 : danger <= 9 ? 6 : 0;
  let best = { c: null, cost: base * 10 + threat };
  for (const c of candidates) {
    const rest = without(hand, c.cards);
    let cost = planHand(rest, level).turns * 10;
    cost += c.wilds * 6;
    if (isBombPattern(c.pattern)) {
      const big = c.pattern.kind === "jokerbomb" || c.pattern.size >= 6;
      cost += threat >= 20 ? big ? 8 : 3 : big ? 40 : 24;
    } else if (c.pattern.kind === "single" && c.pattern.main >= 16) {
      cost += 4;
    }
    cost += rng.next() * 2;
    if (cost < best.cost) best = { c, cost };
  }
  if (!best.c) return { type: "pass" };
  return { type: "play", cards: ids(best.c.cards) };
}
function lead(hand, level, view, seat, minOpp, rng) {
  const plan = planHand(hand, level);
  const isBombGroup = (g) => g.kind === "bomb" || g.kind === "jokerbomb";
  let normal = plan.groups.filter((g) => !isBombGroup(g));
  const bombs = plan.groups.filter(isBombGroup);
  if (normal.length === 0) {
    if (bombs.length) return { type: "play", cards: ids(bombs[0].cards) };
    return { type: "play", cards: ids([plan.wilds[0]]) };
  }
  if (normal.length === 1 && plan.wilds.length) {
    const merged = [...normal[0].cards, ...plan.wilds];
    if (classify(merged, level).length) return { type: "play", cards: ids(merged) };
  }
  if (normal.length === 1 && bombs.length) return { type: "play", cards: ids(bombs[0].cards) };
  const partner = (seat + 2) % 4;
  const partnerCount = view.finished.includes(partner) ? 99 : view.handCounts[partner];
  if (partnerCount === 1 && minOpp > 1) {
    const singles = sortCards(
      hand.filter((c) => !isWild(c, level)),
      (c) => -gdValue(c, level)
    );
    if (singles.length) return { type: "play", cards: [singles[0].id] };
  }
  if (minOpp === 1) {
    const multi = normal.filter((g) => g.kind !== "single");
    if (multi.length) normal = multi;
    else return { type: "play", cards: ids([...normal].sort((a, b) => b.main - a.main)[0].cards) };
  } else if (minOpp === 2) {
    const nonPair = normal.filter((g) => g.kind !== "pair");
    if (nonPair.length) normal = nonPair;
  }
  if (normal.length === 2) {
    const sorted = [...normal].sort((a, b) => b.main - a.main);
    if (sorted[0].main >= 15) return { type: "play", cards: ids(sorted[0].cards) };
  }
  const score = (g) => g.main - Math.min(g.cards.length, 6) * 0.6 + rng.next() * 0.8;
  const chosen = [...normal].sort((a, b) => score(a) - score(b))[0];
  return { type: "play", cards: ids(chosen.cards) };
}
function chooseReturn(hand, level) {
  const small = hand.filter((c) => c.suit !== "J" && c.rank <= 10 && !isWild(c, level));
  const pool = small.length ? small : hand.filter((c) => c.suit !== "J");
  const count = /* @__PURE__ */ new Map();
  for (const c of hand) count.set(c.rank, (count.get(c.rank) ?? 0) + 1);
  return [...pool].sort(
    (a, b) => Number(count.get(a.rank) > 1) - Number(count.get(b.rank) > 1) || gdValue(a, level) - gdValue(b, level)
  )[0];
}

// src/games/guandan/ai.ts
var lvLabel = (lv) => ({ 11: "J", 12: "Q", 13: "K", 14: "A" })[lv] ?? String(lv);
function curate(all, perKind = 3) {
  const byKind = /* @__PURE__ */ new Map();
  for (const c of all) {
    const key2 = `${c.pattern.kind}:${c.cards.length}`;
    const list = byKind.get(key2) ?? [];
    list.push(c);
    byKind.set(key2, list);
  }
  const out = [];
  for (const list of byKind.values()) {
    list.sort((a, b) => a.wilds - b.wilds || a.pattern.main - b.pattern.main);
    out.push(...list.slice(0, perKind));
  }
  return out;
}
function gdAiPrompt(view, seat, rng) {
  if (view.phase !== "playing" || view.turn !== seat) return null;
  const rec = gdBot(view, seat, rng);
  const level = view.level;
  const label = (cards) => cards.map((c) => isWild(c, level) ? `${cardLabel(c)}(\u914D)` : cardLabel(c)).join(" ");
  const partner = (seat + 2) % 4;
  const lines = [
    `\u9636\u6BB5\uFF1A\u51FA\u724C\u3002\u672C\u5C40\u6253 ${lvLabel(level)}\uFF08\u7EA2\u6843 ${lvLabel(level)} \u662F\u53EF\u4EE5\u5F53\u4EFB\u610F\u724C\u7684\u300C\u914D\u300D\uFF09\u3002\u4F60\u548C${seatName(seat, partner, 4)}\u662F\u4E00\u961F\u3002`,
    `\u4F60\u7684\u624B\u724C\uFF08${view.hand.length} \u5F20\uFF09\uFF1A${label(view.hand)}`
  ];
  for (const d of [1, 2, 3]) {
    const s = (seat + d) % 4;
    const done = view.finished.indexOf(s);
    lines.push(
      `${seatName(seat, s, 4)}${s === partner ? "\uFF08\u961F\u53CB\uFF09" : "\uFF08\u5BF9\u624B\uFF09"}\uFF1A${done >= 0 ? `\u5DF2\u51FA\u5B8C\uFF08\u7B2C ${done + 1} \u540D\uFF09` : `\u5269 ${view.handCounts[s]} \u5F20`}`
    );
  }
  const leading = !view.lastPlay;
  if (!leading && view.lastPlay) {
    const lp = view.lastPlay;
    lines.push(
      `\u5F53\u524D\u8981\u538B\u7684\u724C\uFF1A${seatName(seat, lp.seat, 4)}${lp.seat === partner ? "\uFF08\u961F\u53CB\uFF09" : "\uFF08\u5BF9\u624B\uFF09"}\u51FA\u7684 ${GD_KIND_NAME[lp.pattern.kind]} ${label(lp.cards)}`
    );
  } else {
    lines.push("\u73B0\u5728\u8F6E\u5230\u4F60\u81EA\u7531\u51FA\u724C\uFF08\u9886\u51FA\uFF09\u3002");
  }
  const all = gdCandidates(view.hand, level, leading ? null : view.lastPlay.pattern);
  const picked = leading ? curate(all) : all;
  const options = picked.map((c) => ({
    label: `\u51FA ${GD_KIND_NAME[c.pattern.kind]}\uFF1A${label(c.cards)}`,
    action: { type: "play", cards: c.cards.map((x) => x.id).sort((a, b) => a - b) }
  }));
  if (!leading) options.unshift({ label: "\u4E0D\u51FA", action: { type: "pass" } });
  const norm = (a) => a.type === "play" ? { type: "play", cards: [...a.cards].sort((x, y) => x - y) } : a;
  return { situation: lines.join("\n"), options: withRecommended(norm(rec), options) };
}

// src/games/guandan/index.ts
var N = 4;
var teamOf = (s) => s % 2;
var partnerOf = (s) => (s + 2) % N;
function sortHand(cards, level) {
  return sortCards(cards, (c) => isWild(c, level) ? 15.5 : gdValue(c, level));
}
function nextActive(state, seat) {
  for (let i = 1; i <= N; i++) {
    const s = (seat + i) % N;
    if (!state.finished.includes(s)) return s;
  }
  return seat;
}
function tributeCard(hand, level) {
  const candidates = hand.filter((c) => !isWild(c, level));
  return sortCards(candidates.length ? candidates : hand, (c) => gdValue(c, level))[0];
}
function canReturn(card) {
  return card.suit !== "J" && card.rank <= 10;
}
function startRound(state) {
  const rng = new Rng(state.rng);
  const deck = rng.shuffle(createDeck(2, true));
  state.level = state.levels[state.levelTeam];
  state.hands = [0, 1, 2, 3].map((i) => deck.slice(i * 27, i * 27 + 27));
  state.lastPlay = null;
  state.passes = 0;
  state.lastMoves = [null, null, null, null];
  state.ready = [false, false, false, false];
  state.result = null;
  state.tribute = null;
  state.jiefeng = null;
  const prev = state.history[state.history.length - 1];
  state.finished = [];
  if (!prev || !state.options.tribute) {
    state.turn = prev ? prev.order[0] : rng.int(N);
    state.phase = "playing";
  } else {
    const order = prev.order;
    const doubleDown = teamOf(order[0]) === teamOf(order[1]);
    const payers = doubleDown ? [order[2], order[3]] : [order[3]];
    const bigJokers = payers.reduce(
      (n2, s) => n2 + state.hands[s].filter((c) => c.rank === BIG_JOKER).length,
      0
    );
    if (bigJokers >= 2) {
      state.tribute = { anti: true, pays: [], returns: [] };
      state.turn = order[0];
      state.phase = "playing";
    } else {
      const pays = [];
      if (doubleDown) {
        const cards = payers.map((s) => tributeCard(state.hands[s], state.level));
        const v = cards.map((c) => gdValue(c, state.level));
        const firstPayer = v[0] !== v[1] ? v[0] > v[1] ? 0 : 1 : payers[0] === (order[0] + 1) % N ? 0 : 1;
        pays.push({ from: payers[firstPayer], to: order[0], card: cards[firstPayer] });
        pays.push({ from: payers[1 - firstPayer], to: order[1], card: cards[1 - firstPayer] });
      } else {
        pays.push({
          from: payers[0],
          to: order[0],
          card: tributeCard(state.hands[payers[0]], state.level)
        });
      }
      for (const p of pays) {
        state.hands[p.from] = removeCards(state.hands[p.from], [p.card.id]);
        state.hands[p.to] = [...state.hands[p.to], p.card];
      }
      state.tribute = {
        anti: false,
        pays,
        returns: pays.map((p) => ({ from: p.to, to: p.from, card: null }))
      };
      state.turn = pays[0].from;
      state.phase = "tribute";
    }
  }
  state.hands = state.hands.map((h) => sortHand(h, state.level));
  state.rng = rng.state;
}
function finishRound(state) {
  const order = [...state.finished];
  for (let s = 0; s < N; s++) if (!order.includes(s)) order.push(s);
  const winTeam = teamOf(order[0]);
  const partnerPos = order.indexOf(partnerOf(order[0]));
  const up = partnerPos === 1 ? 3 : partnerPos === 2 ? 2 : 1;
  const before = [...state.levels];
  const matchWon = state.levelTeam === winTeam && state.levels[winTeam] === 14 && state.level === 14 && up >= 2;
  if (!matchWon) state.levels[winTeam] = Math.min(14, state.levels[winTeam] + up);
  const result = {
    round: state.round,
    level: state.level,
    order,
    winTeam,
    up: matchWon ? 0 : up,
    levelsBefore: before,
    levelsAfter: [...state.levels],
    matchWon
  };
  state.levelTeam = winTeam;
  state.result = result;
  state.history.push(result);
  state.finished = order;
  state.ready = [false, false, false, false];
  if (matchWon) {
    state.winnerTeam = winTeam;
    state.phase = "matchOver";
  } else {
    state.phase = "roundOver";
  }
}
var guandan = {
  meta: {
    id: "guandan",
    category: "poker",
    name: "\u63BC\u86CB",
    nameEn: "Guandan",
    tagline: "\u4E24\u526F\u724C\u56DB\u4EBA\u7EC4\u961F\uFF0C\u6253\u8FC7 A \u8005\u80DC",
    minPlayers: 4,
    maxPlayers: 4,
    defaultPlayers: 4,
    botDelayMs: [700, 1300],
    rules: [
      "\u4E24\u526F\u724C\u5171 108 \u5F20\uFF0C\u56DB\u4EBA\u6BCF\u4EBA 27 \u5F20\uFF0C\u5BF9\u5BB6\u4E3A\u961F\u53CB\uFF08\u4F60\u4E0E\u4E0A\u65B9\u73A9\u5BB6\u4E00\u961F\uFF09\u3002",
      '\u4ECE 2 \u5F00\u59CB\u6253\uFF0C\u672C\u5C40"\u7EA7\u724C"\u5927\u4E8E A\u3001\u5C0F\u4E8E\u738B\uFF1B\u7EA2\u6843\u7EA7\u724C\u662F\u4E07\u80FD\u724C\uFF08\u9022\u4EBA\u914D\uFF09\uFF0C\u53EF\u66FF\u4EE3\u9664\u738B\u4EE5\u5916\u7684\u4EFB\u610F\u724C\u3002',
      "\u724C\u578B\uFF1A\u5355\u5F20\u3001\u5BF9\u5B50\u3001\u4E09\u540C\u5F20\u3001\u4E09\u5E26\u4E8C\u3001\u987A\u5B50\uFF085 \u5F20\uFF09\u3001\u4E09\u8FDE\u5BF9\u3001\u94A2\u677F\uFF08\u4E24\u4E2A\u8FDE\u7EED\u4E09\u5F20\uFF09\u3002",
      "\u70B8\u5F39\uFF1A4~10 \u5F20\u540C\u70B9\u6570\uFF0C\u5F20\u6570\u8D8A\u591A\u8D8A\u5927\uFF1B\u540C\u82B1\u987A\u4ECB\u4E8E 5 \u70B8\u4E0E 6 \u70B8\u4E4B\u95F4\uFF1B\u56DB\u738B\uFF08\u5929\u738B\u70B8\uFF09\u6700\u5927\u3002",
      "\u5148\u51FA\u5B8C\u7684\u4E3A\u5934\u6E38\u3002\u961F\u53CB\u4E8C\u6E38\u5347 3 \u7EA7\u3001\u4E09\u6E38\u5347 2 \u7EA7\u3001\u672B\u6E38\u5347 1 \u7EA7\u3002\u67D0\u961F\u5728\u81EA\u5DF1\u6253 A \u65F6\u53D6\u80DC\uFF08\u961F\u53CB\u975E\u672B\u6E38\uFF09\u5373\u8D62\u5F97\u6574\u573A\u3002",
      "\u63A5\u98CE\uFF1A\u51FA\u5B8C\u724C\u7684\u73A9\u5BB6\u6700\u540E\u4E00\u624B\u65E0\u4EBA\u80FD\u63A5\u65F6\uFF0C\u7531\u5176\u961F\u53CB\u83B7\u5F97\u51FA\u724C\u6743\u3002",
      "\u8FDB\u8D21\uFF1A\u4E0B\u4E00\u5C40\u672B\u6E38\u5411\u5934\u6E38\u8FDB\u8D21\u6700\u5927\u7684\u724C\uFF08\u53CC\u4E0B\u5219\u4E24\u4EBA\u90FD\u8FDB\u8D21\uFF09\uFF0C\u6536\u8D21\u8005\u8FD8\u4E00\u5F20 10 \u4EE5\u4E0B\u7684\u724C\uFF1B\u8FDB\u8D21\u65B9\u5408\u8BA1\u6301\u6709\u4E24\u5F20\u5927\u738B\u53EF\u6297\u8D21\u3002"
    ]
  },
  defaultOptions: { startLevel: 2, tribute: true },
  optionFields: [
    {
      key: "startLevel",
      label: "\u8D77\u59CB\u7EA7\u724C",
      hint: "\u4ECE\u66F4\u9AD8\u7684\u7EA7\u6570\u5F00\u59CB\uFF0C\u5BF9\u5C40\u66F4\u5FEB\u7ED3\u675F",
      type: "select",
      choices: [
        { value: 2, label: "\u4ECE 2 \u6253\u8D77" },
        { value: 8, label: "\u4ECE 8 \u6253\u8D77" },
        { value: 12, label: "\u4ECE Q \u6253\u8D77" }
      ]
    },
    { key: "tribute", label: "\u8FDB\u8D21\u8FD8\u8D21", type: "toggle" }
  ],
  setup({ options, seed }) {
    const start = Math.min(14, Math.max(2, options.startLevel || 2));
    const state = {
      options: { ...options, startLevel: start },
      rng: seed >>> 0,
      round: 1,
      phase: "playing",
      levels: [start, start],
      levelTeam: 0,
      level: start,
      hands: [],
      turn: 0,
      lastPlay: null,
      passes: 0,
      lastMoves: [],
      finished: [],
      tribute: null,
      ready: [false, false, false, false],
      result: null,
      history: [],
      winnerTeam: null,
      jiefeng: null
    };
    startRound(state);
    return state;
  },
  activeSeats(state) {
    switch (state.phase) {
      case "tribute":
        return state.tribute.returns.filter((r) => !r.card).map((r) => r.from);
      case "playing":
        return [state.turn];
      case "roundOver":
        return [0, 1, 2, 3].filter((s) => !state.ready[s]);
      default:
        return [];
    }
  },
  validate(state, seat, action) {
    switch (action.type) {
      case "return": {
        if (state.phase !== "tribute") return "\u73B0\u5728\u4E0D\u662F\u8FD8\u8D21\u9636\u6BB5";
        const r = state.tribute.returns.find((x) => x.from === seat && !x.card);
        if (!r) return "\u4F60\u4E0D\u9700\u8981\u8FD8\u8D21";
        const card = state.hands[seat].find((c) => c.id === action.card);
        if (!card) return "\u8BF7\u9009\u62E9\u4E00\u5F20\u724C";
        const hasSmall = state.hands[seat].some(canReturn);
        if (hasSmall && !canReturn(card)) return "\u8FD8\u8D21\u987B\u662F 10 \u6216\u4EE5\u4E0B\u7684\u724C";
        if (card.suit === "J") return "\u4E0D\u80FD\u8FD8\u738B";
        return null;
      }
      case "play": {
        if (state.phase !== "playing") return "\u73B0\u5728\u4E0D\u80FD\u51FA\u724C";
        const cards = pickCards(state.hands[seat], action.cards);
        if (!cards || cards.length === 0) return "\u8BF7\u9009\u62E9\u8981\u51FA\u7684\u724C";
        const target = state.lastPlay ? state.lastPlay.pattern : null;
        const pattern = resolveGd(cards, state.level, target);
        if (!pattern) return target ? "\u51FA\u7684\u724C\u6CA1\u6709\u5927\u8FC7\u4E0A\u5BB6" : "\u4E0D\u662F\u6709\u6548\u7684\u724C\u578B";
        return null;
      }
      case "pass":
        if (state.phase !== "playing") return "\u73B0\u5728\u4E0D\u80FD\u64CD\u4F5C";
        if (!state.lastPlay) return "\u4F60\u9700\u8981\u51FA\u724C";
        return null;
      case "ready":
        if (state.phase !== "roundOver") return "\u672C\u5C40\u5C1A\u672A\u7ED3\u675F";
        return null;
      default:
        return "\u672A\u77E5\u64CD\u4F5C";
    }
  },
  apply(prev, seat, action) {
    const state = clone(prev);
    switch (action.type) {
      case "return": {
        const r = state.tribute.returns.find((x) => x.from === seat && !x.card);
        const card = state.hands[seat].find((c) => c.id === action.card);
        r.card = card;
        state.hands[seat] = removeCards(state.hands[seat], [card.id]);
        state.hands[r.to] = sortHand([...state.hands[r.to], card], state.level);
        if (state.tribute.returns.every((x) => x.card)) state.phase = "playing";
        break;
      }
      case "play": {
        const cards = pickCards(state.hands[seat], action.cards);
        const pattern = resolveGd(cards, state.level, state.lastPlay?.pattern ?? null);
        if (!state.lastPlay) state.lastMoves = [null, null, null, null];
        const sorted = sortHand(cards, state.level);
        state.hands[seat] = removeCards(state.hands[seat], action.cards);
        state.lastPlay = { seat, cards: sorted, pattern };
        state.lastMoves[seat] = { type: "play", cards: sorted, kind: pattern.kind };
        state.passes = 0;
        state.jiefeng = null;
        if (state.hands[seat].length === 0) {
          state.finished.push(seat);
          const f = state.finished;
          if (f.length === 2 && teamOf(f[0]) === teamOf(f[1]) || f.length === 3) {
            finishRound(state);
            break;
          }
        }
        state.turn = nextActive(state, seat);
        break;
      }
      case "pass": {
        state.lastMoves[seat] = { type: "pass" };
        state.passes++;
        const last = state.lastPlay;
        const activeCount = N - state.finished.length;
        const lastActive = !state.finished.includes(last.seat);
        const needed = lastActive ? activeCount - 1 : activeCount;
        if (state.passes >= needed) {
          let leader = last.seat;
          if (!lastActive) {
            leader = partnerOf(last.seat);
            if (state.finished.includes(leader)) leader = nextActive(state, last.seat);
            state.jiefeng = leader;
          }
          state.turn = leader;
          state.lastPlay = null;
          state.passes = 0;
        } else {
          state.turn = nextActive(state, seat);
        }
        break;
      }
      case "ready": {
        state.ready[seat] = true;
        if (state.ready.every(Boolean)) {
          state.round++;
          startRound(state);
        }
        break;
      }
    }
    return state;
  },
  view(state, seat) {
    const over = state.phase === "roundOver" || state.phase === "matchOver";
    return {
      seat,
      phase: state.phase,
      round: state.round,
      options: state.options,
      level: state.level,
      levels: state.levels,
      levelTeam: state.levelTeam,
      hand: seat === null ? [] : state.hands[seat],
      handCounts: state.hands.map((h) => h.length),
      turn: state.phase === "playing" ? state.turn : null,
      lastPlay: state.lastPlay,
      lastMoves: state.lastMoves,
      finished: state.finished,
      tribute: state.tribute,
      ready: state.ready,
      result: state.result,
      revealed: over ? state.hands : null,
      history: state.history,
      winnerTeam: state.winnerTeam,
      jiefeng: state.jiefeng
    };
  },
  isOver(state) {
    return state.phase === "matchOver";
  },
  bot: gdBot,
  aiPrompt: gdAiPrompt
};

// src/mahjong/tiles.ts
var MJ_SUITS = ["wan", "tiao", "tong"];
var MJ_SUIT_LABEL = { wan: "\u4E07", tiao: "\u6761", tong: "\u7B52" };
var KINDS = 27;
function tileOf(id) {
  const suitIndex2 = Math.floor(id / 36);
  return { id, suit: MJ_SUITS[suitIndex2], rank: Math.floor(id % 36 / 4) + 1 };
}
function createTiles() {
  return Array.from({ length: 108 }, (_, id) => tileOf(id));
}
function suitIndex(suit) {
  return MJ_SUITS.indexOf(suit);
}
function kindOf(t) {
  return suitIndex(t.suit) * 9 + t.rank - 1;
}
function kindSuit(kind) {
  return MJ_SUITS[Math.floor(kind / 9)];
}
function kindRank(kind) {
  return kind % 9 + 1;
}
function tileName(t) {
  return `${t.rank}${MJ_SUIT_LABEL[t.suit]}`;
}
function countKinds(tiles) {
  const c = new Array(KINDS).fill(0);
  for (const t of tiles) c[kindOf(t)]++;
  return c;
}
function sortTiles(tiles, que = null) {
  const order = (s) => s === que ? 9 : suitIndex(s);
  return [...tiles].sort((a, b) => order(a.suit) - order(b.suit) || a.rank - b.rank || a.id - b.id);
}
function suitsOf(tiles) {
  return new Set(tiles.map((t) => t.suit));
}

// src/mahjong/analysis.ts
var total = (c) => c.reduce((a, b) => a + b, 0);
function standardDecomps(counts2, setsNeeded) {
  if (total(counts2) !== setsNeeded * 3 + 2) return [];
  const c = [...counts2];
  const out = [];
  const sets = [];
  const rec = (i, pair) => {
    while (i < KINDS && c[i] === 0) i++;
    if (i === KINDS) {
      if (pair >= 0 && sets.length === setsNeeded) out.push({ pair, sets: [...sets] });
      return;
    }
    if (sets.length > setsNeeded) return;
    if (pair < 0 && c[i] >= 2) {
      c[i] -= 2;
      rec(i, i);
      c[i] += 2;
    }
    if (c[i] >= 3) {
      c[i] -= 3;
      sets.push({ type: "pung", kind: i });
      rec(i, pair);
      sets.pop();
      c[i] += 3;
    }
    if (i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      sets.push({ type: "chow", kind: i });
      rec(i, pair);
      sets.pop();
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
  };
  rec(0, -1);
  return out;
}
function isStandardWin(counts2, setsNeeded) {
  if (total(counts2) !== setsNeeded * 3 + 2) return false;
  const c = [...counts2];
  const rec = (i, sets, hasPair) => {
    while (i < KINDS && c[i] === 0) i++;
    if (i === KINDS) return hasPair && sets === setsNeeded;
    let ok = false;
    if (!hasPair && c[i] >= 2) {
      c[i] -= 2;
      ok = rec(i, sets, true);
      c[i] += 2;
      if (ok) return true;
    }
    if (c[i] >= 3) {
      c[i] -= 3;
      ok = rec(i, sets + 1, hasPair);
      c[i] += 3;
      if (ok) return true;
    }
    if (i % 9 <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      ok = rec(i, sets + 1, hasPair);
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
    return ok;
  };
  return rec(0, 0, false);
}
function isSevenPairs(counts2, melds) {
  return melds === 0 && total(counts2) === 14 && counts2.every((n2) => n2 % 2 === 0);
}
function isWinningShape(counts2, melds) {
  return isStandardWin(counts2, 4 - melds) || isSevenPairs(counts2, melds);
}
var suitCache = /* @__PURE__ */ new Map();
function suitPartials(counts2, off) {
  let key2 = 0;
  for (let i = off + 8; i >= off; i--) key2 = key2 * 5 + counts2[i];
  const hit = suitCache.get(key2);
  if (hit) return hit;
  const c = counts2.slice(off, off + 9);
  const found = /* @__PURE__ */ new Map();
  const rec = (i, m, t, p) => {
    while (i < 9 && c[i] === 0) i++;
    if (i === 9) {
      found.set(`${m},${t},${p}`, [m, t, p]);
      return;
    }
    if (c[i] >= 3) {
      c[i] -= 3;
      rec(i, m + 1, t, p);
      c[i] += 3;
    }
    if (i <= 6 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--;
      c[i + 1]--;
      c[i + 2]--;
      rec(i, m + 1, t, p);
      c[i]++;
      c[i + 1]++;
      c[i + 2]++;
    }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (p === 0) rec(i, m, t, 1);
      rec(i, m, t + 1, p);
      c[i] += 2;
    }
    if (i <= 7 && c[i + 1] > 0) {
      c[i]--;
      c[i + 1]--;
      rec(i, m, t + 1, p);
      c[i]++;
      c[i + 1]++;
    }
    if (i <= 6 && c[i + 2] > 0) {
      c[i]--;
      c[i + 2]--;
      rec(i, m, t + 1, p);
      c[i]++;
      c[i + 2]++;
    }
    c[i]--;
    rec(i, m, t, p);
    c[i]++;
  };
  rec(0, 0, 0, 0);
  const all = [...found.values()];
  const front = all.filter(
    (a) => !all.some(
      (b) => b !== a && b[0] >= a[0] && b[1] >= a[1] && b[2] >= a[2] && (b[0] > a[0] || b[1] > a[1] || b[2] > a[2])
    )
  );
  suitCache.set(key2, front);
  return front;
}
function shantenStandard(counts2, melds) {
  const parts = [suitPartials(counts2, 0), suitPartials(counts2, 9), suitPartials(counts2, 18)];
  const n2 = total(counts2);
  let best = Infinity;
  for (const a of parts[0])
    for (const b of parts[1])
      for (const d of parts[2]) {
        const sets = a[0] + b[0] + d[0];
        const m = melds + sets;
        const t = Math.min(a[1] + b[1] + d[1], Math.max(0, 4 - m));
        const p = a[2] + b[2] + d[2] > 0 ? 1 : 0;
        const free = n2 - 3 * sets - 2 * t - 2 * p;
        const seeds = Math.max(0, 4 - m - t) + (1 - p);
        const s = 8 - 2 * m - t - p + Math.max(0, seeds - free);
        if (s < best) best = s;
      }
  return best;
}
function shantenSevenPairs(counts2) {
  let pairs = 0;
  let singles = 0;
  for (const n2 of counts2) {
    pairs += n2 >> 1;
    singles += n2 & 1;
  }
  pairs = Math.min(7, pairs);
  return 6 - pairs + Math.max(0, 7 - pairs - singles);
}
function shanten(counts2, melds) {
  const std = shantenStandard(counts2, melds);
  return melds === 0 ? Math.min(std, shantenSevenPairs(counts2)) : std;
}
function waitingKinds(counts2, melds, allowed) {
  const out = [];
  const c = [...counts2];
  for (let k = 0; k < KINDS; k++) {
    if (c[k] >= 4 || allowed && !allowed(k)) continue;
    c[k]++;
    if (isWinningShape(c, melds)) out.push(k);
    c[k]--;
  }
  return out;
}

// src/games/sichuan/bot.ts
function connectivity(tiles, t) {
  let s = 0;
  for (const o of tiles) {
    if (o.id === t.id || o.suit !== t.suit) continue;
    const d = Math.abs(o.rank - t.rank);
    if (d === 0) s += 2;
    else if (d === 1) s += 1;
    else if (d === 2) s += 0.5;
  }
  return s;
}
function suitWeakness(hand, suit) {
  const ts = hand.filter((t) => t.suit === suit);
  return ts.length * 10 + ts.reduce((a, t) => a + connectivity(ts, t), 0);
}
function chooseExchange(hand) {
  const suits = MJ_SUITS.filter((s) => hand.filter((t) => t.suit === s).length >= 3);
  const suit = [...suits].sort((a, b) => suitWeakness(hand, a) - suitWeakness(hand, b))[0];
  const ts = hand.filter((t) => t.suit === suit);
  return [...ts].sort((a, b) => connectivity(ts, a) - connectivity(ts, b) || a.id - b.id).slice(0, 3).map((t) => t.id);
}
function chooseQue(hand) {
  return [...MJ_SUITS].sort((a, b) => suitWeakness(hand, a) - suitWeakness(hand, b))[0];
}
function usefulCounts(tiles, que) {
  return countKinds(que ? tiles.filter((t) => t.suit !== que) : tiles);
}
function evalDiscard(counts2, melds, visible, que) {
  const s = shanten(counts2, melds);
  let ukeire = 0;
  for (let k = 0; k < KINDS; k++) {
    if (que && kindSuit(k) === que) continue;
    const left = 4 - visible[k];
    if (left <= 0) continue;
    counts2[k]++;
    if (shanten(counts2, melds) < s) ukeire += left;
    counts2[k]--;
  }
  return { s, ukeire };
}
function sichuanBot(view, seat, rng) {
  const L = view.legal;
  if (!L) return { type: "pass" };
  if (L.ready) return { type: "ready" };
  if (L.exchange) return { type: "exchange", tiles: chooseExchange(view.hand) };
  if (L.que) return { type: "que", suit: chooseQue(view.hand) };
  if (L.hu) return { type: "hu" };
  const me = view.players[seat];
  const que = me.que;
  const hand = view.hand;
  const melds = me.melds.length;
  const visible = view.visible;
  if (view.window) {
    const tile = view.window.tile;
    const kind = kindOf(tile);
    const base = usefulCounts(hand, que);
    const now = shanten(base, melds);
    if (L.gang.length) {
      const c = [...base];
      c[kind] = 0;
      if (shanten(c, melds + 1) <= now) return { type: "gang" };
    }
    if (L.peng) {
      const c = [...base];
      c[kind] -= 2;
      let best2 = 99;
      for (let k = 0; k < KINDS; k++) {
        if (c[k] === 0) continue;
        c[k]--;
        best2 = Math.min(best2, shanten(c, melds + 1));
        c[k]++;
      }
      const pairs = base.filter((n2) => n2 >= 2).length;
      if (best2 < now || best2 === now && pairs >= 3 && rng.next() < 0.6) return { type: "peng" };
    }
    return { type: "pass" };
  }
  const qTiles = que ? hand.filter((t) => t.suit === que) : [];
  if (qTiles.length) {
    const pick = [...qTiles].sort(
      (a, b) => connectivity(qTiles, a) - connectivity(qTiles, b) || Math.abs(5 - b.rank) - Math.abs(5 - a.rank)
    )[0];
    return { type: "discard", tile: pick.id };
  }
  const counts2 = usefulCounts(hand, que);
  if (L.gang.length) {
    for (const g of L.gang) {
      const t = hand.find((x) => x.id === g.tile);
      const k = kindOf(t);
      const c = [...counts2];
      if (g.type === "an") {
        c[k] = 0;
        if (shanten(c, melds + 1) <= shanten(counts2, melds) - 0)
          return { type: "gang", tile: g.tile };
      } else {
        c[k] -= 1;
        if (shanten(c, melds) <= shanten(counts2, melds)) return { type: "gang", tile: g.tile };
      }
    }
  }
  const suitCount = /* @__PURE__ */ new Map();
  for (const t of [...hand, ...me.melds.flatMap((m) => m.tiles)]) {
    if (t.suit !== que) suitCount.set(t.suit, (suitCount.get(t.suit) ?? 0) + 1);
  }
  const sorted = [...suitCount.entries()].sort((a, b) => a[1] - b[1]);
  const minorSuit = suitCount.size === 2 && (sorted[0][1] <= 3 || sorted[1][1] >= 9) ? sorted[0][0] : null;
  const minorWeight = minorSuit ? sorted[1][1] >= 10 ? 28 : 12 : 0;
  let best = null;
  const tried = /* @__PURE__ */ new Set();
  for (const id of L.discard) {
    const t = hand.find((x) => x.id === id);
    const k = kindOf(t);
    if (tried.has(k)) continue;
    tried.add(k);
    const c = [...counts2];
    c[k]--;
    const { s, ukeire } = evalDiscard(c, melds, visible, que);
    const r = kindRank(k);
    let score = s * 1e3 - ukeire * 10;
    if (r === 1 || r === 9) score -= 3;
    if (minorSuit && t.suit === minorSuit) score -= minorWeight;
    score += rng.next();
    if (!best || score < best.score) best = { id, score };
  }
  return { type: "discard", tile: best.id };
}

// src/games/sichuan/ai.ts
var tilesText = (tiles) => tiles.length ? [...tiles].sort((a, b) => kindOf(a) - kindOf(b)).map(tileName).join(" ") : "\uFF08\u65E0\uFF09";
var meldText = (m) => `${m.type === "kong" ? "\u6760" : "\u78B0"}${tileName(m.tiles[0])}`;
function scAiPrompt(view, seat, rng) {
  const L = view.legal;
  if (!L || L.ready || L.exchange) return null;
  const rec = sichuanBot(view, seat, rng);
  const me = view.players[seat];
  const lines = [
    "\u56DB\u5DDD\u9EBB\u5C06\uFF08\u8840\u6218\u5230\u5E95\uFF09\uFF1A\u53EA\u6709\u4E07\u3001\u6761\u3001\u7B52\uFF1B\u5FC5\u987B\u5B9A\u7F3A\u4E00\u95E8\uFF0C\u7F3A\u95E8\u7684\u724C\u6253\u5B8C\u624D\u80FD\u80E1\uFF1B\u4E00\u5BB6\u80E1\u4E86\u5176\u4F59\u7EE7\u7EED\u3002"
  ];
  lines.push(
    `\u4F60\u7684\u624B\u724C\uFF1A${tilesText(view.hand)}${view.drawn !== null ? `\uFF08\u521A\u6478\u5230 ${tileName(view.hand.find((t) => t.id === view.drawn) ?? view.hand[0])}\uFF09` : ""}`
  );
  if (me.que) lines.push(`\u4F60\u5B9A\u7F3A\uFF1A${MJ_SUIT_LABEL[me.que]}`);
  if (me.melds.length) lines.push(`\u4F60\u7684\u78B0\u6760\uFF1A${me.melds.map(meldText).join("\uFF0C")}`);
  for (const d of [1, 2, 3]) {
    const s = (seat + d) % 4;
    const p = view.players[s];
    const parts = [`${seatName(seat, s, 4)}\uFF1A\u624B\u724C ${p.handCount} \u5F20`];
    if (p.que) parts.push(`\u7F3A${MJ_SUIT_LABEL[p.que]}`);
    if (p.melds.length) parts.push(`\u78B0\u6760 ${p.melds.map(meldText).join(" ")}`);
    if (p.river.length)
      parts.push(
        `\u6700\u8FD1\u6253\u51FA ${p.river.slice(-6).map((r2) => tileName(r2.tile)).join(" ")}`
      );
    if (p.won) parts.push("\u5DF2\u80E1");
    lines.push(parts.join("\uFF0C"));
  }
  lines.push(`\u724C\u5899\u5269 ${view.wallCount} \u5F20\u3002`);
  const options = [];
  if (L.que) {
    lines.unshift("\u9636\u6BB5\uFF1A\u5B9A\u7F3A\uFF08\u9009\u4E00\u95E8\u82B1\u8272\uFF0C\u4E4B\u540E\u5FC5\u987B\u5148\u628A\u8FD9\u95E8\u6253\u5B8C\uFF09\u3002");
    for (const suit of ["wan", "tiao", "tong"]) {
      const n2 = view.hand.filter((t) => t.suit === suit).length;
      options.push({
        label: `\u5B9A\u7F3A${MJ_SUIT_LABEL[suit]}\uFF08\u624B\u91CC\u6709 ${n2} \u5F20\uFF09`,
        action: { type: "que", suit }
      });
    }
    return { situation: lines.join("\n"), options: withRecommended(rec, options) };
  }
  if (view.window?.tile) {
    lines.push(
      `${view.window.source !== null ? seatName(seat, view.window.source, 4) : "\u6709\u4EBA"}\u6253\u51FA\u4E86 ${tileName(view.window.tile)}\uFF0C\u4F60\u53EF\u4EE5\u9009\u62E9\uFF1A`
    );
  }
  if (L.hu) options.push({ label: "\u80E1\u724C", action: { type: "hu" } });
  if (L.mustHu) return { situation: lines.join("\n"), options: withRecommended(rec, options) };
  if (view.window) {
    if (L.gang.length)
      options.push({ label: `\u6760 ${tileName(view.window.tile)}`, action: { type: "gang" } });
    if (L.peng)
      options.push({ label: `\u78B0 ${tileName(view.window.tile)}`, action: { type: "peng" } });
  } else {
    for (const g of L.gang) {
      const t = view.hand.find((x) => x.id === g.tile);
      options.push({
        label: `${g.type === "an" ? "\u6697\u6760" : "\u8865\u6760"} ${t ? tileName(t) : ""}`,
        action: { type: "gang", tile: g.tile }
      });
    }
  }
  if (L.pass) options.push({ label: L.hu ? "\u8FC7\uFF08\u4E0D\u80E1\uFF09" : "\u8FC7", action: { type: "pass" } });
  const seenKind = /* @__PURE__ */ new Set();
  for (const id of L.discard) {
    const t = view.hand.find((x) => x.id === id);
    if (!t || seenKind.has(kindOf(t))) continue;
    seenKind.add(kindOf(t));
    options.push({ label: `\u6253\u51FA ${tileName(t)}`, action: { type: "discard", tile: id } });
  }
  if (!options.length) return null;
  let r = rec;
  if (rec.type === "discard") {
    const t = view.hand.find((x) => x.id === rec.tile);
    const same = options.find(
      (o) => o.action.type === "discard" && t && view.hand.find(
        (x) => x.id === o.action.tile && kindOf(x) === kindOf(t)
      )
    );
    if (same) r = same.action;
  }
  return { situation: lines.join("\n"), options: withRecommended(r, options, 40) };
}

// src/games/sichuan/log.ts
var CN_RANK = ["", "\u4E00", "\u4E8C", "\u4E09", "\u56DB", "\u4E94", "\u516D", "\u4E03", "\u516B", "\u4E5D"];
var DIR_LABEL = {
  next: "\u987A\u65F6\u9488",
  prev: "\u9006\u65F6\u9488",
  across: "\u5BF9\u5BB6\u4E92\u6362"
};
var KONG_LABEL = { an: "\u6697\u6760", zhi: "\u6760", ba: "\u8865\u6760" };
function scKindLabel(kind) {
  return `${CN_RANK[kindRank(kind)]}${MJ_SUIT_LABEL[kindSuit(kind)]}`;
}
function tileLabel(t) {
  return `${CN_RANK[t.rank]}${MJ_SUIT_LABEL[t.suit]}`;
}
function describeSichuan(prev, next2, seat, action) {
  const out = [];
  if (next2.round !== prev.round) out.push({ seat: null, text: `\u7B2C ${next2.round} \u76D8\u5F00\u59CB` });
  if (action.type === "discard") {
    const tile = prev.players[seat].hand.find((t) => t.id === action.tile);
    if (tile) out.push({ seat, face: kindOf(tile), text: `\u6253\u51FA ${tileLabel(tile)}` });
  }
  for (const e of next2.events) {
    if (e.seq <= prev.eventSeq) continue;
    switch (e.type) {
      case "exchange":
        out.push({ seat: null, text: `\u6362\u4E09\u5F20\u5B8C\u6210\uFF08${DIR_LABEL[e.dir]}\uFF09` });
        break;
      case "que":
        next2.players.forEach((p, s) => {
          if (p.que) out.push({ seat: s, text: `\u5B9A\u7F3A ${MJ_SUIT_LABEL[p.que]}` });
        });
        break;
      case "peng": {
        const meld = next2.players[e.seat].melds.findLast((m) => m.type === "pung");
        out.push({ seat: e.seat, face: meld?.kind, text: meld ? `\u78B0 ${scKindLabel(meld.kind)}` : "\u78B0" });
        break;
      }
      case "gang": {
        const type = e.kongType ?? "zhi";
        const meld = next2.players[e.seat].melds.findLast(
          (m, i) => m.type === "kong" && m.kongType === type && prev.players[e.seat].melds[i]?.type !== "kong"
        );
        const label = KONG_LABEL[type];
        out.push({ seat: e.seat, face: meld?.kind, text: meld ? `${label} ${scKindLabel(meld.kind)}` : label });
        break;
      }
      case "zimo":
      case "hu":
      case "rob": {
        const won = next2.players[e.seat].won;
        const verb = e.type === "zimo" ? "\u81EA\u6478" : e.type === "rob" ? "\u62A2\u6760\u80E1" : "\u80E1";
        const detail = won ? ` ${tileLabel(won.tile)}\uFF0C${won.score.fanCharged} \u756A` : "";
        out.push({ seat: e.seat, face: won ? kindOf(won.tile) : void 0, text: `${verb}${detail}` });
        break;
      }
    }
  }
  const ended = (s) => s.phase === "roundOver" || s.phase === "matchOver";
  if (!ended(prev) && ended(next2) && next2.result) {
    out.push({
      seat: null,
      text: next2.result.reason === "wall" ? `\u7B2C ${next2.result.round} \u76D8\u7ED3\u675F\uFF1A\u724C\u5899\u6478\u5B8C` : `\u7B2C ${next2.result.round} \u76D8\u7ED3\u675F`
    });
  }
  return out;
}

// src/games/sichuan/scoring.ts
var FAN_NAME = {
  pinghu: "\u5E73\u80E1",
  duidui: "\u5BF9\u5BF9\u80E1",
  qingyise: "\u6E05\u4E00\u8272",
  anqidui: "\u6697\u4E03\u5BF9",
  quanyaojiu: "\u5168\u5E7A\u4E5D",
  qingyaojiu: "\u6E05\u5E7A\u4E5D",
  qingdui: "\u6E05\u5BF9",
  jiangdui: "\u5C06\u5BF9",
  qingqidui: "\u6E05\u4E03\u5BF9",
  longqidui: "\u9F99\u4E03\u5BF9",
  gen: "\u6839",
  jingoudiao: "\u91D1\u94A9\u9493",
  gangshanghua: "\u6760\u4E0A\u82B1",
  gangshangpao: "\u6760\u4E0A\u70AE",
  qianggang: "\u62A2\u6760",
  haidi: "\u6D77\u5E95\u635E\u6708",
  tianhu: "\u5929\u80E1",
  dihu: "\u5730\u80E1"
};
var FAN_CAP = 5;
function scoreOf(fan, baseScore, cap = FAN_CAP) {
  const f = Math.max(1, Math.min(fan, cap));
  return baseScore * 2 ** (f - 1);
}
var isTerminal = (kind) => kindRank(kind) === 1 || kindRank(kind) === 9;
var is258 = (kind) => [2, 5, 8].includes(kindRank(kind));
function combinedCounts(concealed, melds) {
  const c = [...concealed];
  for (const m of melds) c[m.kind] += m.type === "kong" ? 4 : 3;
  return c;
}
function standardValue(d, melds, qingyise, roots, jingoudiaoOn, concealedTotal) {
  const sets = [...d.sets, ...melds.map((m) => ({ type: "pung", kind: m.kind }))];
  const duidui = sets.every((s) => s.type === "pung");
  const yaojiu = isTerminal(d.pair) && sets.every(
    (s) => s.type === "pung" ? isTerminal(s.kind) : kindRank(s.kind) === 1 || kindRank(s.kind) === 7
  );
  const jiang = duidui && is258(d.pair) && sets.every((s) => is258(s.kind));
  const matched = [["pinghu", 1]];
  if (duidui) matched.push(["duidui", 2]);
  if (qingyise) matched.push(["qingyise", 3]);
  if (yaojiu) matched.push(["quanyaojiu", 3]);
  if (qingyise && yaojiu) matched.push(["qingyaojiu", 4]);
  if (qingyise && duidui) matched.push(["qingdui", 4]);
  if (jiang) matched.push(["jiangdui", 4]);
  const top = Math.max(...matched.map((m) => m[1]));
  const jingoudiao = jingoudiaoOn && concealedTotal === 2;
  return {
    skeleton: "standard",
    patterns: matched.filter((m) => m[1] === top).map((m) => m[0]),
    patternFan: top,
    roots,
    jingoudiao,
    base: top + roots + (jingoudiao ? 1 : 0)
  };
}
function evaluateHand(concealed, melds, opts = { jingoudiao: false }) {
  const all = combinedCounts(concealed, melds);
  const suits = [0, 1, 2].filter((s) => all.slice(s * 9, s * 9 + 9).some((n2) => n2 > 0));
  if (suits.length > 2) return null;
  const qingyise = suits.length === 1;
  let rootCount = 0;
  for (let k = 0; k < KINDS; k++) if (all[k] === 4) rootCount++;
  const concealedTotal = concealed.reduce((a, b) => a + b, 0);
  let best = null;
  for (const d of standardDecomps(concealed, 4 - melds.length)) {
    const v = standardValue(d, melds, qingyise, rootCount, opts.jingoudiao, concealedTotal);
    if (!best || v.base > best.base) best = v;
  }
  if (isSevenPairs(concealed, melds.length)) {
    const has4 = concealed.some((n2) => n2 === 4);
    const matched = [];
    if (!has4) matched.push(["anqidui", 3]);
    if (has4) matched.push(["longqidui", 4]);
    if (qingyise) matched.push(["qingqidui", 4]);
    const top = Math.max(...matched.map((m) => m[1]));
    let charged = matched.filter((m) => m[1] === top).map((m) => m[0]);
    let absorb = charged.length === 1 && charged[0] === "longqidui";
    if (charged.includes("longqidui") && charged.length > 1) {
      charged = charged.filter((p) => p !== "longqidui");
      absorb = false;
    }
    const roots = Math.max(0, rootCount - (absorb ? 1 : 0));
    const v = {
      skeleton: "qidui",
      patterns: charged,
      patternFan: top,
      roots,
      jingoudiao: false,
      base: top + roots
    };
    if (!best || v.base >= best.base) best = v;
  }
  return best;
}
function scoreWin(value, ctx, baseScore) {
  const items = value.patterns.map((id, i) => ({
    id,
    fan: i === 0 ? value.patternFan : 0
  }));
  if (value.roots > 0) items.push({ id: "gen", fan: value.roots });
  if (value.jingoudiao) items.push({ id: "jingoudiao", fan: 1 });
  if (ctx.afterKong && ctx.selfDrawn) items.push({ id: "gangshanghua", fan: 1 });
  if (ctx.afterKong && !ctx.selfDrawn && !ctx.robbing) items.push({ id: "gangshangpao", fan: 1 });
  if (ctx.robbing) items.push({ id: "qianggang", fan: 1 });
  if (ctx.haidi && ctx.selfDrawn) items.push({ id: "haidi", fan: 1 });
  if (ctx.tianhu) items.push({ id: "tianhu", fan: 4 });
  if (ctx.dihu) items.push({ id: "dihu", fan: 4 });
  const fanRaw = items.reduce((a, b) => a + b.fan, 0);
  const fanCharged = Math.min(fanRaw, FAN_CAP);
  return {
    skeleton: value.skeleton,
    items,
    fanRaw,
    fanCharged,
    points: scoreOf(fanRaw, baseScore)
  };
}

// src/games/sichuan/slim.ts
var CLAUSE_NAME = {
  "pay.zimo": "\u81EA\u6478",
  "pay.dianpao": "\u70B9\u70AE",
  "pay.hujiao_zhuanyi": "\u547C\u53EB\u8F6C\u79FB",
  "kong.xia_yu": "\u4E0B\u96E8\uFF08\u6697\u6760\uFF09",
  "kong.gua_feng_zhi": "\u522E\u98CE\uFF08\u76F4\u6760\uFF09",
  "kong.gua_feng_ba": "\u522E\u98CE\uFF08\u5DF4\u6760\uFF09",
  "tax.huazhu": "\u67E5\u82B1\u732A",
  "tax.chajiao": "\u67E5\u5927\u53EB",
  "tax.tuishui": "\u9000\u7A0E"
};
var N2 = 4;
var others = (s) => [1, 2, 3].map((d) => (s + d) % N2);
var hasQue = (p) => p.que !== null && p.hand.some((t) => t.suit === p.que);
var meldShapes = (p) => p.melds.map((m) => ({ type: m.type, kind: m.kind }));
var countOfKind = (tiles, kind) => tiles.filter((t) => kindOf(t) === kind).length;
function pushEvent(state, e) {
  state.events.push({ ...e, seq: ++state.eventSeq });
  if (state.events.length > 16) state.events.shift();
}
function addLedger(state, from, to, amount, clause) {
  state.ledger.push({ from, to, amount, clause });
  return state.ledger.length - 1;
}
function activeSeats(state) {
  return [0, 1, 2, 3].filter((s) => !state.players[s].won);
}
function nextActive2(state, from) {
  for (let d = 1; d <= N2; d++) {
    const s = (from + d) % N2;
    if (!state.players[s].won) return s;
  }
  return from;
}
function winValue(state, p, extra) {
  const tiles = extra ? [...p.hand, extra] : p.hand;
  if (p.que && tiles.some((t) => t.suit === p.que)) return null;
  return evaluateHand(countKinds(tiles), meldShapes(p), { jingoudiao: state.options.jingoudiao });
}
function deal(state) {
  const rng = new Rng(state.rng);
  const wall = rng.shuffle(createTiles());
  state.exchangeDir = state.options.exchange ? ["next", "prev", "across"][rng.int(3)] : null;
  state.rng = rng.state;
  state.players = [0, 1, 2, 3].map(() => ({
    hand: [],
    melds: [],
    river: [],
    que: null,
    won: null,
    passHu: false,
    afterKong: false,
    lastReceipt: null,
    hasDrawn: false
  }));
  for (let i = 0; i < 13; i++)
    for (let s = 0; s < N2; s++) state.players[(state.dealer + s) % N2].hand.push(wall.shift());
  state.players[state.dealer].hand.push(wall.shift());
  state.wall = wall;
  state.turn = state.dealer;
  state.drawnThisTurn = null;
  state.canSelfHu = true;
  state.mustHuSelf = false;
  state.dihuChance = false;
  state.exchanged = null;
  state.lastDiscard = null;
  state.discards = 0;
  state.claimsOrKongs = 0;
  state.receipts = [];
  state.ledger = [];
  state.groups = 0;
  state.firstGroup = null;
  state.result = null;
  state.ready = [false, false, false, false];
  state.events = [];
  const kind = state.options.exchange ? "exchange" : "dingque";
  state.phase = kind;
  state.window = newWindow(kind, [0, 1, 2, 3]);
}
function newWindow(kind, seats) {
  return {
    kind,
    required: [0, 1, 2, 3].map((s) => seats.includes(s)),
    decisions: [null, null, null, null],
    options: [null, null, null, null],
    mustHu: [false, false, false, false],
    source: null,
    tile: null,
    afterKong: false,
    timely: false
  };
}
function windowDone(w) {
  return w.required.every((r, s) => !r || w.decisions[s] !== null);
}
function waitingIn(w, seat) {
  return w.required[seat] && w.decisions[seat] === null;
}
function draw(state, seat, replacement) {
  if (state.wall.length === 0) {
    endRound(state, "wall");
    return;
  }
  const p = state.players[seat];
  state.mustHuSelf = state.wall.length <= 4;
  state.dihuChance = !replacement && seat !== state.dealer && !p.hasDrawn && state.claimsOrKongs === 0;
  const tile = state.wall.shift();
  p.hand.push(tile);
  p.hasDrawn = true;
  p.passHu = false;
  if (!replacement) {
    p.afterKong = false;
    p.lastReceipt = null;
  }
  state.turn = seat;
  state.drawnThisTurn = tile.id;
  state.canSelfHu = true;
  state.window = null;
}
function closeDiscarderKong(state, seat) {
  state.players[seat].afterKong = false;
  state.players[seat].lastReceipt = null;
}
function recordWinGroup(state, seats, supplier) {
  if (!state.firstGroup) state.firstGroup = { seats, supplier };
}
function finishIfThree(state) {
  if (state.players.filter((p) => p.won).length >= 3) {
    endRound(state, "three");
    return true;
  }
  return false;
}
function openClaims(state, discarder, tile) {
  const kind = kindOf(tile);
  const w = newWindow("claims", []);
  w.source = discarder;
  w.tile = tile;
  w.afterKong = state.players[discarder].afterKong;
  const mustWindow = state.wall.length <= 4;
  let anyChoice = false;
  for (const s of others(discarder)) {
    const p = state.players[s];
    if (p.won) continue;
    w.required[s] = true;
    const opts = [];
    const blocked = hasQue(p) || tile.suit === p.que;
    if (!blocked) {
      const canHu = !!winValue(state, p, tile);
      if (canHu && mustWindow) {
        w.mustHu[s] = true;
        w.options[s] = ["hu"];
        anyChoice = true;
        continue;
      }
      if (canHu && !p.passHu) opts.push("hu");
      const n2 = countOfKind(p.hand, kind);
      if (n2 === 3 && state.wall.length > 0) opts.push("gang");
      if (n2 >= 2) opts.push("peng");
    }
    if (opts.length === 0) {
      w.decisions[s] = { type: "pass" };
      w.options[s] = ["pass"];
    } else {
      w.options[s] = [...opts, "pass"];
      anyChoice = true;
    }
  }
  if (!anyChoice) {
    closeDiscarderKong(state, discarder);
    draw(state, nextActive2(state, discarder), false);
    return;
  }
  state.window = w;
}
function payKong(state, seat, type, from, timely) {
  const entries = [];
  if (type === "an") {
    for (const s of others(seat))
      if (!state.players[s].won) entries.push(addLedger(state, s, seat, 2, "kong.xia_yu"));
  } else if (type === "zhi") {
    entries.push(addLedger(state, from, seat, 2, "kong.gua_feng_zhi"));
  } else if (timely) {
    for (const s of others(seat))
      if (!state.players[s].won) entries.push(addLedger(state, s, seat, 1, "kong.gua_feng_ba"));
  }
  const p = state.players[seat];
  p.afterKong = true;
  if (entries.length) {
    const gross = entries.reduce((a, i) => a + state.ledger[i].amount, 0);
    state.receipts.push({ seat, entries, gross, transferred: 0 });
    p.lastReceipt = state.receipts.length - 1;
  } else {
    p.lastReceipt = null;
  }
  state.claimsOrKongs++;
  pushEvent(state, { type: "gang", seat, from, kongType: type });
}
function completeBa(state, seat, tile, timely) {
  const p = state.players[seat];
  const meld = p.melds.find((m) => m.type === "pung" && m.kind === kindOf(tile));
  meld.type = "kong";
  meld.kongType = "ba";
  meld.tiles = [...meld.tiles, tile];
  payKong(state, seat, "ba", null, timely);
  draw(state, seat, true);
}
function ronWins(state, winners, supplier, tile, robbing, afterKong) {
  const group = ++state.groups;
  const supplierP = state.players[supplier];
  for (const s of winners) {
    const p = state.players[s];
    const value = winValue(state, p, tile);
    const score = scoreWin(
      value,
      {
        selfDrawn: false,
        afterKong: afterKong && !robbing,
        robbing,
        haidi: false,
        tianhu: false,
        dihu: false
      },
      state.options.baseScore
    );
    p.won = { seat: s, group, selfDrawn: false, tile, from: supplier, score };
    addLedger(state, supplier, s, score.points, "pay.dianpao");
    pushEvent(state, { type: robbing ? "rob" : "hu", seat: s, from: supplier });
  }
  if (!robbing && afterKong && supplierP.lastReceipt !== null) {
    const r = state.receipts[supplierP.lastReceipt];
    if (r.gross > 0) {
      for (const s of winners) addLedger(state, supplier, s, r.gross, "pay.hujiao_zhuanyi");
      r.transferred += r.gross * winners.length;
    }
  }
  recordWinGroup(state, winners, winners.length === 1 ? null : supplier);
}
function resolveWindow(state) {
  const w = state.window;
  const dec = (s) => w.decisions[s];
  const order = others(w.source);
  const huSeats = order.filter((s) => dec(s)?.type === "hu");
  for (const s of order) {
    if (w.options[s]?.includes("hu") && dec(s)?.type !== "hu") state.players[s].passHu = true;
  }
  const source = w.source;
  const tile = w.tile;
  state.window = null;
  if (w.kind === "rob") {
    if (huSeats.length) {
      state.players[source].river.push({ tile, claimedBy: huSeats });
      ronWins(state, huSeats, source, tile, true, false);
      closeDiscarderKong(state, source);
      if (!finishIfThree(state)) draw(state, nextActive2(state, source), false);
    } else {
      completeBa(state, source, tile, w.timely);
    }
    return;
  }
  const discarder = state.players[source];
  const riverIdx = discarder.river.length - 1;
  if (huSeats.length) {
    discarder.river[riverIdx].claimedBy = huSeats;
    ronWins(state, huSeats, source, tile, false, w.afterKong);
    closeDiscarderKong(state, source);
    if (!finishIfThree(state)) draw(state, nextActive2(state, source), false);
    return;
  }
  const gangSeat = order.find((s) => dec(s)?.type === "gang");
  if (gangSeat !== void 0) {
    discarder.river.pop();
    state.lastDiscard = null;
    closeDiscarderKong(state, source);
    const p = state.players[gangSeat];
    const kind = kindOf(tile);
    const own = p.hand.filter((t) => kindOf(t) === kind);
    p.hand = p.hand.filter((t) => kindOf(t) !== kind);
    p.melds.push({ type: "kong", kongType: "zhi", kind, tiles: [...own, tile], from: source });
    payKong(state, gangSeat, "zhi", source, false);
    draw(state, gangSeat, true);
    return;
  }
  const pengSeat = order.find((s) => dec(s)?.type === "peng");
  if (pengSeat !== void 0) {
    discarder.river.pop();
    state.lastDiscard = null;
    closeDiscarderKong(state, source);
    const p = state.players[pengSeat];
    const kind = kindOf(tile);
    const own = p.hand.filter((t) => kindOf(t) === kind).slice(0, 2);
    const ids2 = new Set(own.map((t) => t.id));
    p.hand = p.hand.filter((t) => !ids2.has(t.id));
    p.melds.push({ type: "pung", kind, tiles: [...own, tile], from: source });
    state.claimsOrKongs++;
    pushEvent(state, { type: "peng", seat: pengSeat, from: source });
    state.turn = pengSeat;
    state.drawnThisTurn = null;
    state.canSelfHu = false;
    state.mustHuSelf = false;
    state.dihuChance = false;
    return;
  }
  closeDiscarderKong(state, source);
  draw(state, nextActive2(state, source), false);
}
function visibleIds(state, viewer) {
  const ids2 = /* @__PURE__ */ new Set();
  state.players.forEach((p, s) => {
    for (const m of p.melds) for (const t of m.tiles) ids2.add(t.id);
    for (const r of p.river) ids2.add(r.tile.id);
    if (p.won || s === viewer) for (const t of p.hand) ids2.add(t.id);
  });
  return ids2;
}
function visibleCounts(state, viewer) {
  const c = new Array(KINDS).fill(0);
  const all = createTilesCache();
  for (const id of visibleIds(state, viewer)) c[kindOf(all[id])]++;
  return c;
}
var tilesCache = null;
function createTilesCache() {
  if (!tilesCache) tilesCache = createTiles();
  return tilesCache;
}
function tingOf(state, seat) {
  const p = state.players[seat];
  if (hasQue(p)) return null;
  const counts2 = countKinds(p.hand);
  const shapes = meldShapes(p);
  const waits = waitingKinds(counts2, shapes.length, (k) => kindSuit(k) !== p.que);
  if (!waits.length) return null;
  const visible = visibleCounts(state, seat);
  let best = null;
  for (const k of waits) {
    if (visible[k] >= 4) continue;
    const c = [...counts2];
    c[k]++;
    const v = evaluateHand(c, shapes, { jingoudiao: state.options.jingoudiao });
    if (!v) continue;
    const points = scoreOf(v.base, state.options.baseScore);
    if (!best || points > best.points) best = { seat, kind: k, points };
  }
  return best;
}
function settle(state) {
  const base = state.options.baseScore;
  const nonWon = activeSeats(state);
  const huazhu = nonWon.filter((s) => {
    const p = state.players[s];
    return suitsOf([...p.hand, ...p.melds.flatMap((m) => m.tiles)]).size === 3;
  });
  for (const h of huazhu) {
    for (let s = 0; s < N2; s++) {
      if (s !== h && !huazhu.includes(s))
        addLedger(state, h, s, scoreOf(FAN_CAP, base), "tax.huazhu");
    }
  }
  const candidates = nonWon.filter((s) => !huazhu.includes(s));
  const ting = [];
  const notReady = [];
  for (const s of candidates) {
    const t = tingOf(state, s);
    if (t) ting.push(t);
    else notReady.push(s);
  }
  for (const n2 of notReady)
    for (const t of ting) addLedger(state, n2, t.seat, t.points, "tax.chajiao");
  const refunders = nonWon.filter((s) => !ting.some((t) => t.seat === s));
  for (const s of refunders) {
    for (const r of state.receipts) {
      if (r.seat !== s || r.gross === 0 || r.transferred > 0) continue;
      for (const i of [...r.entries]) {
        const e = state.ledger[i];
        addLedger(state, e.to, e.from, e.amount, "tax.tuishui");
      }
    }
  }
  return { huazhu, ting, notReady };
}
function deltasOf(ledger) {
  const d = [0, 0, 0, 0];
  for (const e of ledger) {
    d[e.from] -= e.amount;
    d[e.to] += e.amount;
  }
  return d;
}
function endRound(state, reason) {
  state.window = null;
  const { huazhu, ting, notReady } = settle(state);
  const deltas = deltasOf(state.ledger);
  for (let s = 0; s < N2; s++) state.scores[s] += deltas[s];
  const g = state.firstGroup;
  const nextDealer = g ? g.seats.length === 1 ? g.seats[0] : g.supplier ?? state.dealer : state.dealer;
  const wins = state.players.filter((p) => p.won).map((p) => p.won).sort((a, b) => a.group - b.group || a.seat - b.seat);
  state.result = {
    round: state.round,
    reason,
    wins,
    ledger: [...state.ledger],
    deltas,
    huazhu,
    ting,
    notReady,
    hands: state.players.map((p) => sortTiles(p.hand, p.que)),
    nextDealer
  };
  state.history.push({
    round: state.round,
    deltas,
    wins: wins.map((w) => ({ seat: w.seat, fan: w.score.fanRaw }))
  });
  state.ready = [false, false, false, false];
  const roundsDone = state.options.rounds > 0 && state.round >= state.options.rounds;
  const busted = (state.options.chips ?? 0) > 0 && state.scores.some((x) => x <= 0);
  state.phase = roundsDone || busted ? "matchOver" : "roundOver";
}
function legalActions(state, seat) {
  const L = {
    discard: [],
    hu: false,
    gang: [],
    peng: false,
    pass: false,
    exchange: false,
    que: false,
    ready: false,
    mustHu: false
  };
  if (state.phase === "roundOver") {
    if (state.ready[seat]) return null;
    L.ready = true;
    return L;
  }
  const w = state.window;
  if (state.phase === "exchange") {
    if (!w || !waitingIn(w, seat)) return null;
    L.exchange = true;
    return L;
  }
  if (state.phase === "dingque") {
    if (!w || !waitingIn(w, seat)) return null;
    L.que = true;
    return L;
  }
  if (state.phase !== "play") return null;
  const p = state.players[seat];
  if (p.won) return null;
  if (w) {
    if (!waitingIn(w, seat)) return null;
    const opts = w.options[seat] ?? [];
    L.mustHu = w.mustHu[seat];
    L.hu = opts.includes("hu");
    L.peng = opts.includes("peng");
    L.pass = opts.includes("pass");
    if (opts.includes("gang")) L.gang = [{ tile: w.tile.id, type: "zhi" }];
    return L;
  }
  if (state.turn !== seat) return null;
  const que = hasQue(p);
  const canHu = state.canSelfHu && !que && !!winValue(state, p, null);
  if (canHu && state.mustHuSelf) {
    L.hu = true;
    L.mustHu = true;
    return L;
  }
  L.hu = canHu;
  L.discard = (que ? p.hand.filter((t) => t.suit === p.que) : p.hand).map((t) => t.id);
  if (!que && state.wall.length > 0) {
    const counts2 = countKinds(p.hand);
    for (let k = 0; k < KINDS; k++) {
      if (counts2[k] === 4)
        L.gang.push({ tile: p.hand.find((t) => kindOf(t) === k).id, type: "an" });
    }
    for (const m of p.melds) {
      if (m.type !== "pung") continue;
      const t = p.hand.find((x) => kindOf(x) === m.kind);
      if (t) L.gang.push({ tile: t.id, type: "ba" });
    }
  }
  return L;
}
function cleanAction(a) {
  switch (a.type) {
    case "exchange":
      return { type: "exchange", tiles: a.tiles.map(Number) };
    case "que":
      return { type: "que", suit: a.suit };
    case "discard":
      return { type: "discard", tile: Number(a.tile) };
    case "gang":
      return typeof a.tile === "number" ? { type: "gang", tile: a.tile } : { type: "gang" };
    default:
      return { type: a.type };
  }
}
function applyInPlace(state, seat, raw) {
  const action = cleanAction(raw);
  const p = state.players[seat];
  switch (action.type) {
    case "ready": {
      state.ready[seat] = true;
      if (state.ready.every(Boolean)) {
        state.dealer = state.result.nextDealer;
        state.round++;
        deal(state);
      }
      return state;
    }
    case "exchange": {
      state.window.decisions[seat] = action;
      if (windowDone(state.window)) {
        const shift = state.exchangeDir === "next" ? 1 : state.exchangeDir === "prev" ? 3 : 2;
        const given = state.players.map((pl, s) => {
          const ids2 = new Set(state.window.decisions[s].tiles);
          const out = pl.hand.filter((t) => ids2.has(t.id));
          pl.hand = pl.hand.filter((t) => !ids2.has(t.id));
          return out;
        });
        state.exchanged = [0, 1, 2, 3].map((s) => ({
          given: given[s],
          received: given[(s + N2 - shift) % N2]
        }));
        for (let s = 0; s < N2; s++) state.players[(s + shift) % N2].hand.push(...given[s]);
        pushEvent(state, { type: "exchange", dir: state.exchangeDir });
        state.phase = "dingque";
        state.window = newWindow("dingque", [0, 1, 2, 3]);
      }
      return state;
    }
    case "que": {
      state.window.decisions[seat] = action;
      if (windowDone(state.window)) {
        state.players.forEach((pl, s) => {
          pl.que = state.window.decisions[s].suit;
        });
        pushEvent(state, { type: "que" });
        state.phase = "play";
        state.window = null;
        state.turn = state.dealer;
        state.drawnThisTurn = null;
        state.canSelfHu = true;
        state.mustHuSelf = false;
      }
      return state;
    }
    case "discard": {
      const tile = p.hand.find((t) => t.id === action.tile);
      p.hand = p.hand.filter((t) => t.id !== tile.id);
      p.river.push({ tile });
      state.lastDiscard = { seat, id: tile.id };
      state.discards++;
      state.drawnThisTurn = null;
      state.dihuChance = false;
      openClaims(state, seat, tile);
      return state;
    }
    case "hu": {
      if (state.window) {
        state.window.decisions[seat] = action;
        if (windowDone(state.window)) resolveWindow(state);
        return state;
      }
      const value = winValue(state, p, null);
      const tianhu = seat === state.dealer && state.discards === 0 && state.claimsOrKongs === 0 && state.drawnThisTurn === null;
      const ctx = {
        selfDrawn: true,
        afterKong: p.afterKong,
        robbing: false,
        haidi: state.drawnThisTurn !== null && state.wall.length === 0,
        tianhu,
        dihu: state.dihuChance
      };
      const score = scoreWin(value, ctx, state.options.baseScore);
      const tile = p.hand.find((t) => t.id === state.drawnThisTurn) ?? p.hand[p.hand.length - 1];
      const group = ++state.groups;
      p.won = { seat, group, selfDrawn: true, tile, from: null, score };
      for (const s of others(seat)) {
        if (!state.players[s].won) addLedger(state, s, seat, score.points, "pay.zimo");
      }
      pushEvent(state, { type: "zimo", seat });
      recordWinGroup(state, [seat], null);
      p.afterKong = false;
      p.lastReceipt = null;
      if (!finishIfThree(state)) draw(state, nextActive2(state, seat), false);
      return state;
    }
    case "gang": {
      if (state.window) {
        state.window.decisions[seat] = action;
        if (windowDone(state.window)) resolveWindow(state);
        return state;
      }
      const target = p.hand.find((t) => t.id === action.tile);
      const kind = kindOf(target);
      const pung = p.melds.find((m) => m.type === "pung" && m.kind === kind);
      if (pung) {
        const timely = state.drawnThisTurn === target.id;
        p.hand = p.hand.filter((t) => t.id !== target.id);
        state.drawnThisTurn = null;
        const w = newWindow("rob", []);
        w.source = seat;
        w.tile = target;
        w.timely = timely;
        const must = state.wall.length <= 4;
        let any = false;
        for (const s of others(seat)) {
          const o = state.players[s];
          if (o.won) continue;
          w.required[s] = true;
          const can = !hasQue(o) && target.suit !== o.que && !!winValue(state, o, target);
          if (can && must) {
            w.mustHu[s] = true;
            w.options[s] = ["hu"];
            any = true;
          } else if (can && !o.passHu) {
            w.options[s] = ["hu", "pass"];
            any = true;
          } else {
            w.options[s] = ["pass"];
            w.decisions[s] = { type: "pass" };
          }
        }
        if (any) state.window = w;
        else completeBa(state, seat, target, timely);
        return state;
      }
      const four = p.hand.filter((t) => kindOf(t) === kind);
      p.hand = p.hand.filter((t) => kindOf(t) !== kind);
      p.melds.push({ type: "kong", kongType: "an", kind, tiles: four, from: null });
      state.drawnThisTurn = null;
      payKong(state, seat, "an", null, false);
      draw(state, seat, true);
      return state;
    }
    case "peng":
    case "pass": {
      state.window.decisions[seat] = action;
      if (windowDone(state.window)) resolveWindow(state);
      return state;
    }
  }
  return state;
}
var sichuan = {
  meta: {
    id: "sichuan",
    category: "mahjong",
    name: "\u56DB\u5DDD\u9EBB\u5C06",
    nameEn: "Sichuan Mahjong",
    tagline: "\u8840\u6218\u5230\u5E95\uFF1A\u6362\u4E09\u5F20\u3001\u5B9A\u7F3A\uFF0C\u80E1\u4E86\u8FD8\u8981\u7EE7\u7EED\u6253",
    minPlayers: 4,
    maxPlayers: 4,
    defaultPlayers: 4,
    botDelayMs: [450, 950],
    rules: [
      "\u6210\u90FD\u8840\u6218\u5230\u5E95\uFF08\u89C4\u5219\u7248\u672C chengdu-xz-1\uFF09\uFF1A\u53EA\u7528\u4E07\u3001\u6761\u3001\u7B52\u5171 108 \u5F20\uFF0C\u4E0D\u80FD\u5403\uFF0C\u53EA\u80FD\u78B0\u3001\u6760\u3001\u80E1\u3002",
      "\u5F00\u5C40\u6362\u4E09\u5F20\uFF08\u53EF\u5173\uFF09\uFF1A\u6BCF\u4EBA\u4EA4\u51FA\u540C\u4E00\u82B1\u8272\u7684\u4E09\u5F20\uFF0C\u65B9\u5411\u5728\u9009\u724C\u524D\u516C\u5E03\u3002\u968F\u540E\u5B9A\u7F3A\uFF1A\u6BCF\u4EBA\u9009\u4E00\u95E8\u82B1\u8272\uFF0C\u624B\u4E0A\u6709\u7F3A\u95E8\u65F6\u53EA\u80FD\u5148\u6253\u7F3A\u95E8\uFF0C\u4E14\u4E0D\u80FD\u78B0\u3001\u6760\u3001\u80E1\u3002",
      "\u80E1\u724C\uFF1A4 \u4E2A\u9762\u5B50 + 1 \u5C06\uFF0C\u6216\u4E03\u5BF9\uFF1B\u624B\u724C\u6700\u591A\u4E24\u95E8\u82B1\u8272\u3001\u4E0D\u542B\u7F3A\u95E8\u3002\u80E1 > \u6760 > \u78B0\uFF0C\u4E00\u5F20\u724C\u53EF\u4EE5\u591A\u4EBA\u540C\u65F6\u80E1\uFF08\u4E00\u70AE\u591A\u54CD\uFF09\u3002",
      "\u8840\u6218\u5230\u5E95\uFF1A\u80E1\u724C\u8005\u9000\u51FA\u672C\u76D8\uFF0C\u5176\u4F59\u73A9\u5BB6\u7EE7\u7EED\uFF0C\u76F4\u5230\u4E09\u5BB6\u80E1\u724C\u6216\u724C\u5899\u6478\u5B8C\u3002",
      "\u756A\u578B\u53D6\u6700\u9AD8\u4E0D\u53E0\u52A0\uFF1A\u5E73\u80E1 1\u3001\u5BF9\u5BF9\u80E1 2\u3001\u6E05\u4E00\u8272 / \u6697\u4E03\u5BF9 / \u5168\u5E7A\u4E5D 3\u3001\u6E05\u5BF9 / \u5C06\u5BF9 / \u6E05\u4E03\u5BF9 / \u9F99\u4E03\u5BF9 / \u6E05\u5E7A\u4E5D 4\uFF1B\u53E6\u52A0\u6839\uFF08\u56DB\u5F20\u76F8\u540C\uFF09\u3001\u6760\u4E0A\u82B1\u3001\u6760\u4E0A\u70AE\u3001\u62A2\u6760\u3001\u6D77\u5E95\u635E\u6708 \u5404 +1\uFF0C\u5929\u80E1 / \u5730\u80E1 +4\u3002\u81EA\u6478\u4E0D\u52A0\u756A\u3002",
      "\u5206\u6570 = \u5E95\u5206 \xD7 2^(\u756A \u2212 1)\uFF0C5 \u756A\u5C01\u9876\u3002\u81EA\u6478\u7531\u672A\u80E1\u7684\u6BCF\u5BB6\u5404\u4ED8\u4E00\u4EFD\uFF0C\u70B9\u70AE\u53EA\u7531\u70B9\u70AE\u8005\u4ED8\u3002",
      "\u522E\u98CE\u4E0B\u96E8\uFF1A\u6697\u6760\u6BCF\u5BB6\u4ED8 2\uFF0C\u76F4\u6760\u70B9\u6760\u8005\u4ED8 2\uFF0C\u5DF4\u6760\u6BCF\u5BB6\u4ED8 1\uFF08\u4EC5\u5F53\u7B2C\u56DB\u5F20\u662F\u672C\u56DE\u5408\u521A\u6478\u5230\u7684\u300C\u53CA\u65F6\u96E8\u300D\uFF09\u3002\u6760\u4E0A\u70AE\u65F6\u6760\u5206\u8F6C\u7ED9\u80E1\u724C\u8005\uFF08\u547C\u53EB\u8F6C\u79FB\uFF09\u3002",
      "\u8FC7\u6C34\uFF1A\u80FD\u80E1\u5374\u6CA1\u80E1\uFF0C\u5728\u4E0B\u6B21\u6478\u724C\u524D\u4E0D\u80FD\u80E1\u522B\u4EBA\u6253\u51FA\u7684\u724C\u3002\u724C\u5899\u53EA\u5269 4 \u5F20\u53CA\u4EE5\u4E0B\u65F6\uFF0C\u80FD\u80E1\u5FC5\u987B\u80E1\u3002",
      "\u6D41\u5C40\u67E5\u8D26\uFF1A\u4E09\u95E8\u82B1\u8272\u672A\u6253\u7F3A\u7684\u662F\u82B1\u732A\uFF0C\u5411\u5176\u4ED6\u4EBA\u5404\u8D54 5 \u756A\u5C01\u9876\u5206\uFF1B\u672A\u542C\u724C\u7684\u5411\u542C\u724C\u8005\u6309\u5176\u6700\u5927\u756A\u8D54\u4ED8\uFF08\u67E5\u5927\u53EB\uFF09\uFF1B\u672A\u542C\u724C\u8005\u9000\u8FD8\u6760\u5206\uFF08\u9000\u7A0E\uFF09\u3002"
    ]
  },
  defaultOptions: { baseScore: 1, exchange: true, jingoudiao: false, rounds: 8, chips: 0 },
  optionFields: [
    {
      key: "baseScore",
      label: "\u5E95\u5206",
      type: "select",
      choices: [
        { value: 1, label: "1" },
        { value: 2, label: "2" },
        { value: 5, label: "5" }
      ]
    },
    {
      key: "rounds",
      label: "\u76D8\u6570",
      type: "select",
      choices: [
        { value: 4, label: "4 \u76D8" },
        { value: 8, label: "8 \u76D8" },
        { value: 16, label: "16 \u76D8" },
        { value: 0, label: "\u4E0D\u9650" }
      ]
    },
    {
      key: "chips",
      label: "\u7B79\u7801",
      hint: "\u6BCF\u4EBA\u521D\u59CB\u7B79\u7801\uFF0C\u6709\u4EBA\u8F93\u5149\u5373\u7ED3\u675F",
      type: "select",
      choices: [
        { value: 0, label: "\u4E0D\u7528" },
        { value: 100, label: "100" },
        { value: 200, label: "200" },
        { value: 500, label: "500" }
      ]
    },
    { key: "exchange", label: "\u6362\u4E09\u5F20", type: "toggle" },
    { key: "jingoudiao", label: "\u91D1\u94A9\u9493", hint: "\u5355\u9493\u5C06\u4E14\u5176\u4F59\u5168\u662F\u78B0\u6760\u65F6 +1 \u756A", type: "toggle" }
  ],
  setup({ options, seed }) {
    const rng = new Rng(seed);
    const state = {
      options: { ...options },
      rng: 0,
      round: 1,
      phase: "exchange",
      dealer: rng.int(N2),
      wall: [],
      players: [],
      turn: 0,
      drawnThisTurn: null,
      canSelfHu: true,
      mustHuSelf: false,
      dihuChance: false,
      window: null,
      lastDiscard: null,
      exchangeDir: null,
      exchanged: null,
      discards: 0,
      claimsOrKongs: 0,
      receipts: [],
      ledger: [],
      groups: 0,
      firstGroup: null,
      scores: [0, 1, 2, 3].map(() => Math.max(0, options.chips ?? 0)),
      ready: [false, false, false, false],
      result: null,
      history: [],
      events: [],
      eventSeq: 0
    };
    state.rng = rng.state;
    deal(state);
    return state;
  },
  activeSeats(state) {
    if (state.phase === "roundOver") return [0, 1, 2, 3].filter((s) => !state.ready[s]);
    if (state.phase === "matchOver") return [];
    if (state.window) return [0, 1, 2, 3].filter((s) => waitingIn(state.window, s));
    return [state.turn];
  },
  validate(state, seat, action) {
    const L = legalActions(state, seat);
    if (!L) return "\u73B0\u5728\u4E0D\u662F\u4F60\u7684\u64CD\u4F5C\u65F6\u673A";
    const p = state.players[seat];
    switch (action.type) {
      case "ready":
        return L.ready ? null : "\u672C\u76D8\u5C1A\u672A\u7ED3\u675F";
      case "exchange": {
        if (!L.exchange) return "\u73B0\u5728\u4E0D\u80FD\u6362\u724C";
        const ids2 = action.tiles;
        if (!Array.isArray(ids2) || ids2.length !== 3 || new Set(ids2).size !== 3)
          return "\u8BF7\u9009\u62E9\u4E09\u5F20\u724C";
        const tiles = ids2.map((id) => p.hand.find((t) => t.id === id));
        if (tiles.some((t) => !t)) return "\u8BF7\u9009\u62E9\u81EA\u5DF1\u7684\u624B\u724C";
        if (new Set(tiles.map((t) => t.suit)).size !== 1) return "\u6362\u4E09\u5F20\u5FC5\u987B\u662F\u540C\u4E00\u82B1\u8272";
        return null;
      }
      case "que":
        if (!L.que) return "\u73B0\u5728\u4E0D\u80FD\u5B9A\u7F3A";
        return MJ_SUITS.includes(action.suit) ? null : "\u8BF7\u9009\u62E9\u4E00\u95E8\u82B1\u8272";
      case "discard":
        if (L.mustHu) return "\u6700\u540E\u56DB\u5F20\uFF0C\u80FD\u80E1\u5FC5\u987B\u80E1";
        if (!L.discard.includes(action.tile))
          return hasQue(p) ? "\u624B\u4E0A\u6709\u7F3A\u95E8\uFF0C\u5FC5\u987B\u5148\u6253\u7F3A\u95E8" : "\u4E0D\u80FD\u6253\u8FD9\u5F20\u724C";
        return null;
      case "hu":
        return L.hu ? null : "\u8FD8\u4E0D\u80FD\u80E1";
      case "peng":
        if (L.mustHu) return "\u6700\u540E\u56DB\u5F20\uFF0C\u80FD\u80E1\u5FC5\u987B\u80E1";
        return L.peng ? null : "\u4E0D\u80FD\u78B0";
      case "gang": {
        if (L.mustHu) return "\u6700\u540E\u56DB\u5F20\uFF0C\u80FD\u80E1\u5FC5\u987B\u80E1";
        if (state.window) return L.gang.length ? null : "\u4E0D\u80FD\u6760";
        const t = p.hand.find((x) => x.id === action.tile);
        if (!t) return "\u8BF7\u9009\u62E9\u8981\u6760\u7684\u724C";
        return L.gang.some((g) => kindOf(tileOf(g.tile)) === kindOf(t)) ? null : "\u4E0D\u80FD\u6760";
      }
      case "pass":
        if (L.mustHu) return "\u6700\u540E\u56DB\u5F20\uFF0C\u80FD\u80E1\u5FC5\u987B\u80E1";
        return L.pass ? null : "\u73B0\u5728\u4E0D\u80FD\u8FC7";
      default:
        return "\u672A\u77E5\u64CD\u4F5C";
    }
  },
  apply: (prev, seat, raw) => applyInPlace(clone(prev), seat, raw),
  view(state, seat) {
    const over = state.phase === "roundOver" || state.phase === "matchOver";
    const queRevealed = state.phase === "play" || over;
    const w = state.window;
    const me = seat !== null ? state.players[seat] : null;
    return {
      seat,
      phase: state.phase,
      round: state.round,
      options: state.options,
      dealer: state.dealer,
      wallCount: state.wall.length,
      turn: state.phase === "play" ? state.turn : null,
      players: state.players.map((p, s) => ({
        handCount: p.hand.length,
        melds: p.melds,
        river: p.river,
        que: queRevealed || s === seat ? p.que : null,
        queChosen: state.phase === "dingque" ? !!w?.decisions[s] : p.que !== null,
        exchangeChosen: state.phase === "exchange" ? !!w?.decisions[s] : true,
        won: p.won,
        hand: over || p.won ? sortTiles(p.hand, p.que) : null
      })),
      hand: me ? sortTiles(me.hand, me.que) : [],
      drawn: seat !== null && state.turn === seat && !w ? state.drawnThisTurn : null,
      legal: seat !== null ? legalActions(state, seat) : null,
      // 抢牌窗口只给需要决定的座位看：否则旁人能从「窗口打开了」推断出有人能碰 / 胡这张牌
      window: w && (w.kind === "claims" || w.kind === "rob") && seat !== null && w.required[seat] ? { kind: w.kind, source: w.source, tile: w.tile } : null,
      lastDiscard: state.lastDiscard,
      exchangeDir: state.exchangeDir,
      exchange: seat !== null && state.exchanged ? state.exchanged[seat] : null,
      scores: state.scores,
      roundDeltas: deltasOf(state.ledger),
      visible: visibleCounts(state, seat),
      myKongIncome: seat === null ? 0 : state.receipts.filter((r) => r.seat === seat && r.transferred === 0).reduce((a, r) => a + r.gross, 0),
      myAfterKong: me && me.afterKong ? me.lastReceipt !== null ? state.receipts[me.lastReceipt].gross : 0 : null,
      events: state.events,
      result: state.result,
      ready: state.ready,
      history: state.history
    };
  },
  isOver: (state) => state.phase === "matchOver",
  describe: describeSichuan,
  bot: sichuanBot,
  aiPrompt: scAiPrompt
};

// src/games/doudizhu/patterns.ts
var DDZ_KIND_NAME = {
  single: "\u5355\u5F20",
  pair: "\u5BF9\u5B50",
  trio: "\u4E09\u5F20",
  trio1: "\u4E09\u5E26\u4E00",
  trio2: "\u4E09\u5E26\u4E8C",
  straight: "\u987A\u5B50",
  pairs: "\u8FDE\u5BF9",
  plane: "\u98DE\u673A",
  plane1: "\u98DE\u673A\u5E26\u7FC5\u8180",
  plane2: "\u98DE\u673A\u5E26\u7FC5\u8180",
  four2: "\u56DB\u5E26\u4E8C",
  four22: "\u56DB\u5E26\u4E24\u5BF9",
  bomb: "\u70B8\u5F39",
  rocket: "\u738B\u70B8"
};
var CHAIN_MAX = 14;
function ddzValue(card) {
  if (card.rank === 2) return 15;
  return card.rank;
}
function counts(values) {
  const m = /* @__PURE__ */ new Map();
  for (const v of values) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}
function isChain(sortedUnique) {
  if (sortedUnique[sortedUnique.length - 1] > CHAIN_MAX) return false;
  for (let i = 1; i < sortedUnique.length; i++) {
    if (sortedUnique[i] !== sortedUnique[i - 1] + 1) return false;
  }
  return true;
}
function analyzeValues(values) {
  const n2 = values.length;
  if (n2 === 0) return [];
  const cnt = counts(values);
  const keys = [...cnt.keys()].sort((a, b) => a - b);
  const out = [];
  const push = (kind, main, len = 1) => out.push({ kind, main, len, size: n2 });
  if (n2 === 2 && cnt.get(SMALL_JOKER) === 1 && cnt.get(BIG_JOKER) === 1) {
    push("rocket", BIG_JOKER);
    return out;
  }
  if (n2 === 1) push("single", values[0]);
  if (n2 === 2 && keys.length === 1) push("pair", keys[0]);
  if (n2 === 3 && keys.length === 1) push("trio", keys[0]);
  if (n2 === 4 && keys.length === 1) push("bomb", keys[0]);
  if (n2 === 4 && keys.length === 2) {
    const t = keys.find((k) => cnt.get(k) === 3);
    if (t !== void 0) push("trio1", t);
  }
  if (n2 === 5 && keys.length === 2) {
    const t = keys.find((k) => cnt.get(k) === 3);
    const p = keys.find((k) => cnt.get(k) === 2);
    if (t !== void 0 && p !== void 0) push("trio2", t);
  }
  if (n2 >= 5 && keys.length === n2 && isChain(keys)) {
    push("straight", keys[keys.length - 1], n2);
  }
  if (n2 >= 6 && n2 % 2 === 0 && keys.length === n2 / 2 && keys.every((k) => cnt.get(k) === 2)) {
    if (isChain(keys)) push("pairs", keys[keys.length - 1], n2 / 2);
  }
  if (n2 >= 6 && n2 % 3 === 0 && keys.length === n2 / 3 && keys.every((k) => cnt.get(k) === 3)) {
    if (isChain(keys)) push("plane", keys[keys.length - 1], n2 / 3);
  }
  for (const k of keys) {
    if (cnt.get(k) < 4) continue;
    const rest = new Map(cnt);
    rest.set(k, rest.get(k) - 4);
    if (rest.get(k) === 0) rest.delete(k);
    const restCount = n2 - 4;
    if (restCount === 2) {
      const hasRocket = rest.get(SMALL_JOKER) === 1 && rest.get(BIG_JOKER) === 1;
      if (!hasRocket) push("four2", k);
    }
    if (restCount === 4 && [...rest.values()].every((c) => c % 2 === 0)) {
      if (!rest.has(k)) push("four22", k);
    }
  }
  for (const [wing, per] of [
    ["plane1", 4],
    ["plane2", 5]
  ]) {
    if (n2 < per * 2 || n2 % per !== 0) continue;
    const k = n2 / per;
    for (let top = CHAIN_MAX; top - k + 1 >= 3; top--) {
      let ok = true;
      for (let v = top - k + 1; v <= top; v++) if ((cnt.get(v) ?? 0) < 3) ok = false;
      if (!ok) continue;
      const rest = new Map(cnt);
      for (let v = top - k + 1; v <= top; v++) {
        rest.set(v, rest.get(v) - 3);
        if (rest.get(v) === 0) rest.delete(v);
      }
      let clash = false;
      for (let v = top - k + 1; v <= top; v++) if (rest.has(v)) clash = true;
      if (clash) continue;
      if (wing === "plane1") {
        const hasRocket = rest.get(SMALL_JOKER) === 1 && rest.get(BIG_JOKER) === 1;
        if (!hasRocket) push("plane1", top, k);
      } else if ([...rest.values()].every((c) => c % 2 === 0)) {
        push("plane2", top, k);
      }
    }
  }
  return out;
}
function analyze(cards) {
  return analyzeValues(cards.map(ddzValue));
}
function beats(a, b) {
  if (a.kind === "rocket") return true;
  if (b.kind === "rocket") return false;
  if (a.kind === "bomb" && b.kind !== "bomb") return true;
  if (a.kind === "bomb" && b.kind === "bomb") return a.main > b.main;
  return a.kind === b.kind && a.size === b.size && a.len === b.len && a.main > b.main;
}
var LEAD_PRIORITY = [
  "rocket",
  "bomb",
  "plane2",
  "plane",
  "plane1",
  "four22",
  "four2",
  "pairs",
  "straight",
  "trio2",
  "trio1",
  "trio",
  "pair",
  "single"
];
function preferredPattern(patterns) {
  if (patterns.length === 0) return null;
  return [...patterns].sort(
    (a, b) => b.len - a.len || LEAD_PRIORITY.indexOf(a.kind) - LEAD_PRIORITY.indexOf(b.kind) || b.main - a.main
  )[0];
}
function resolvePlay(cards, target) {
  const pats = analyze(cards);
  if (!target) return preferredPattern(pats);
  const ok = pats.filter((p) => beats(p, target));
  if (ok.length === 0) return null;
  return ok.sort((a, b) => Number(a.kind !== target.kind) - Number(b.kind !== target.kind))[0];
}

// src/games/doudizhu/moves.ts
function countValues(cards) {
  const m = /* @__PURE__ */ new Map();
  for (const c of cards) {
    const v = ddzValue(c);
    m.set(v, (m.get(v) ?? 0) + 1);
  }
  return m;
}
function sub(cnt, values) {
  const m = new Map(cnt);
  for (const v of values) {
    const c = (m.get(v) ?? 0) - 1;
    if (c <= 0) m.delete(v);
    else m.set(v, c);
  }
  return m;
}
var rep = (v, n2) => Array.from({ length: n2 }, () => v);
function pickKickers(cnt, k, pairs, exclude) {
  const vals = [...cnt.keys()].filter((v) => !exclude.has(v)).sort((a, b) => a - b);
  const out = [];
  if (pairs) {
    const order2 = [...vals].sort(
      (a, b) => Number(cnt.get(a) !== 2) - Number(cnt.get(b) !== 2) || a - b
    );
    for (const v of order2) {
      if (out.length / 2 >= k) break;
      if (cnt.get(v) >= 2 && v < SMALL_JOKER) out.push(v, v);
    }
    return out.length / 2 === k ? out : null;
  }
  const order = [...vals].sort(
    (a, b) => Number(cnt.get(a) !== 1) - Number(cnt.get(b) !== 1) || a - b
  );
  let usedJoker = false;
  for (const v of order) {
    if (out.length >= k) break;
    if (v >= SMALL_JOKER) {
      if (usedJoker) continue;
      usedJoker = true;
    }
    const take = Math.min(cnt.get(v), k - out.length, 1);
    for (let i = 0; i < take; i++) out.push(v);
  }
  if (out.length < k) {
    for (const v of order) {
      while (out.length < k && out.filter((x) => x === v).length < cnt.get(v) && v < SMALL_JOKER)
        out.push(v);
    }
  }
  return out.length === k ? out : null;
}
function chainStarts(cnt, len, need) {
  const tops = [];
  for (let top = 3 + len - 1; top <= 14; top++) {
    let ok = true;
    for (let v = top - len + 1; v <= top; v++) if ((cnt.get(v) ?? 0) < need) ok = false;
    if (ok) tops.push(top);
  }
  return tops;
}
function range(lo, hi) {
  const out = [];
  for (let v = lo; v <= hi; v++) out.push(v);
  return out;
}
function generateKind(cnt, kind, len = 1) {
  const out = [];
  const keys = [...cnt.keys()].sort((a, b) => a - b);
  const add = (values, main, l = 1) => out.push({ kind, values, main, len: l });
  switch (kind) {
    case "single":
      for (const v of keys) add([v], v);
      break;
    case "pair":
      for (const v of keys) if (cnt.get(v) >= 2) add([v, v], v);
      break;
    case "trio":
      for (const v of keys) if (cnt.get(v) >= 3) add(rep(v, 3), v);
      break;
    case "trio1":
    case "trio2":
      for (const v of keys) {
        if (cnt.get(v) < 3) continue;
        const k = pickKickers(sub(cnt, rep(v, 3)), 1, kind === "trio2", /* @__PURE__ */ new Set([v]));
        if (k) add([...rep(v, 3), ...k], v);
      }
      break;
    case "straight":
      for (const top of chainStarts(cnt, len, 1)) add(range(top - len + 1, top), top, len);
      break;
    case "pairs":
      for (const top of chainStarts(cnt, len, 2))
        add(
          range(top - len + 1, top).flatMap((v) => [v, v]),
          top,
          len
        );
      break;
    case "plane":
    case "plane1":
    case "plane2":
      for (const top of chainStarts(cnt, len, 3)) {
        const body = range(top - len + 1, top).flatMap((v) => rep(v, 3));
        if (kind === "plane") {
          add(body, top, len);
          continue;
        }
        const k = pickKickers(
          sub(cnt, body),
          len,
          kind === "plane2",
          new Set(range(top - len + 1, top))
        );
        if (k) add([...body, ...k], top, len);
      }
      break;
    case "four2":
    case "four22":
      for (const v of keys) {
        if (cnt.get(v) < 4) continue;
        const k = pickKickers(sub(cnt, rep(v, 4)), 2, kind === "four22", /* @__PURE__ */ new Set([v]));
        if (k) add([...rep(v, 4), ...k], v);
      }
      break;
    case "bomb":
      for (const v of keys) if (cnt.get(v) === 4) add(rep(v, 4), v);
      break;
    case "rocket":
      if (cnt.has(SMALL_JOKER) && cnt.has(BIG_JOKER)) add([SMALL_JOKER, BIG_JOKER], BIG_JOKER);
      break;
  }
  return out.filter(
    (c) => analyzeValues(c.values).some((p) => p.kind === kind && p.main === c.main)
  );
}
function beatingCombos(cnt, target) {
  const out = [];
  if (!target) {
    for (const kind of ["single", "pair", "trio", "trio1", "trio2"])
      out.push(...generateKind(cnt, kind));
    for (let len = 5; len <= 12; len++) out.push(...generateKind(cnt, "straight", len));
    for (let len = 3; len <= 10; len++) out.push(...generateKind(cnt, "pairs", len));
    for (let len = 2; len <= 6; len++) {
      out.push(...generateKind(cnt, "plane", len));
      out.push(...generateKind(cnt, "plane1", len));
      out.push(...generateKind(cnt, "plane2", len));
    }
    out.push(...generateKind(cnt, "four2"), ...generateKind(cnt, "four22"));
    out.push(...generateKind(cnt, "bomb"), ...generateKind(cnt, "rocket"));
    return out;
  }
  if (target.kind === "rocket") return out;
  if (target.kind !== "bomb") {
    for (const c of generateKind(cnt, target.kind, target.len)) {
      const p = { kind: c.kind, main: c.main, len: c.len, size: c.values.length };
      if (beats(p, target)) out.push(c);
    }
  }
  for (const c of generateKind(cnt, "bomb")) {
    if (target.kind !== "bomb" || c.main > target.main) out.push(c);
  }
  out.push(...generateKind(cnt, "rocket"));
  return out;
}
function valuesToCards(hand, values) {
  const pool = [...hand];
  const out = [];
  for (const v of values) {
    const idx = pool.findIndex((c) => ddzValue(c) === v);
    if (idx < 0) throw new Error(`value ${v} not in hand`);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}
function extractChains(cnt, need, minLen, kind) {
  const out = [];
  let changed = true;
  while (changed) {
    changed = false;
    let bestLo = -1;
    let bestLen = 0;
    for (let lo = 3; lo <= 14; lo++) {
      let len = 0;
      while (lo + len <= 14 && (cnt.get(lo + len) ?? 0) >= need) len++;
      if (len >= minLen && len > bestLen) {
        bestLo = lo;
        bestLen = len;
      }
    }
    if (bestLo >= 0) {
      const vals = range(bestLo, bestLo + bestLen - 1);
      for (const v of vals) {
        const c = cnt.get(v) - need;
        if (c === 0) cnt.delete(v);
        else cnt.set(v, c);
      }
      out.push({
        kind,
        values: vals.flatMap((v) => rep(v, need)),
        main: bestLo + bestLen - 1,
        len: bestLen
      });
      changed = true;
    }
  }
  return out;
}
function extractStraights(cnt) {
  const out = [];
  for (; ; ) {
    let best = null;
    for (let lo = 3; lo <= 10; lo++) {
      let len = 0;
      while (lo + len <= 14 && (cnt.get(lo + len) ?? 0) >= 1) len++;
      if (len < 5) continue;
      let gain = 0;
      for (let v = lo; v < lo + len; v++) {
        const c = cnt.get(v);
        if (c === 1) gain += 1;
        else if (c === 2) gain -= 0.6;
        else if (c === 3) gain -= 0.8;
        else gain -= 3;
      }
      if (gain >= 2 && (!best || gain > best.gain)) best = { lo, len, gain };
    }
    if (!best) break;
    const vals = range(best.lo, best.lo + best.len - 1);
    for (const v of vals) {
      const c = cnt.get(v) - 1;
      if (c === 0) cnt.delete(v);
      else cnt.set(v, c);
    }
    out.push({ kind: "straight", values: vals, main: vals[vals.length - 1], len: vals.length });
  }
  return out;
}
function splitHand(input) {
  const cnt = new Map(input);
  const combos = [];
  if (cnt.has(SMALL_JOKER) && cnt.has(BIG_JOKER)) {
    combos.push({ kind: "rocket", values: [SMALL_JOKER, BIG_JOKER], main: BIG_JOKER, len: 1 });
    cnt.delete(SMALL_JOKER);
    cnt.delete(BIG_JOKER);
  }
  for (const [v, c] of [...cnt]) {
    if (c === 4) {
      combos.push({ kind: "bomb", values: rep(v, 4), main: v, len: 1 });
      cnt.delete(v);
    }
  }
  const planes = extractChains(cnt, 3, 2, "plane");
  const straights = extractStraights(cnt);
  const pairChains = extractChains(cnt, 2, 3, "pairs");
  const trios = [];
  const pairs = [];
  const singles = [];
  for (const [v, c] of [...cnt].sort((a, b) => a[0] - b[0])) {
    if (c === 3) trios.push({ kind: "trio", values: rep(v, 3), main: v, len: 1 });
    else if (c === 2) pairs.push({ kind: "pair", values: [v, v], main: v, len: 1 });
    else if (c === 1) singles.push({ kind: "single", values: [v], main: v, len: 1 });
  }
  const takeSingle = () => {
    const i = singles.findIndex((s) => s.main < 14);
    return i >= 0 ? singles.splice(i, 1)[0] : null;
  };
  const takePair = () => {
    const i = pairs.findIndex((s) => s.main < 14);
    return i >= 0 ? pairs.splice(i, 1)[0] : null;
  };
  for (const p of planes) {
    const usable = singles.filter((s) => s.main < 14).length;
    const usablePairs = pairs.filter((s) => s.main < 14).length;
    if (usable >= p.len) {
      for (let i = 0; i < p.len; i++) p.values.push(...takeSingle().values);
      p.kind = "plane1";
    } else if (usablePairs >= p.len) {
      for (let i = 0; i < p.len; i++) p.values.push(...takePair().values);
      p.kind = "plane2";
    }
  }
  for (const t of trios) {
    const s = takeSingle();
    if (s) {
      t.values.push(...s.values);
      t.kind = "trio1";
      continue;
    }
    const p = takePair();
    if (p) {
      t.values.push(...p.values);
      t.kind = "trio2";
    }
  }
  combos.push(...planes, ...straights, ...pairChains, ...trios, ...pairs, ...singles);
  const bombs = combos.filter((c) => c.kind === "bomb" || c.kind === "rocket").length;
  return { combos, turns: combos.length - bombs * 0.5 };
}

// src/games/doudizhu/bot.ts
function strength(cnt) {
  let s = 0;
  s += (cnt.get(17) ?? 0) * 4;
  s += (cnt.get(16) ?? 0) * 3;
  s += (cnt.get(15) ?? 0) * 2;
  s += (cnt.get(14) ?? 0) * 0.7;
  for (const [v, c] of cnt) if (c === 4 && v < 16) s += 4;
  const { turns } = splitHand(cnt);
  s += Math.max(0, 9 - turns) * 0.6;
  return s;
}
function sub2(cnt, values) {
  const m = new Map(cnt);
  for (const v of values) {
    const c = (m.get(v) ?? 0) - 1;
    if (c <= 0) m.delete(v);
    else m.set(v, c);
  }
  return m;
}
var isBomb = (c) => c.kind === "bomb" || c.kind === "rocket";
function play(hand, combo) {
  return { type: "play", cards: valuesToCards(hand, combo.values).map((c) => c.id) };
}
function ddzBot(view, seat, rng) {
  if (view.phase === "roundOver") return { type: "ready" };
  const hand = view.hand;
  const cnt = countValues(hand);
  if (view.phase === "bidding") {
    const s = strength(cnt) + (rng.next() - 0.5) * 1.5;
    const want = s >= 11 ? 3 : s >= 8.5 ? 2 : s >= 6.5 ? 1 : 0;
    return { type: "bid", score: want > view.currentBid ? want : 0 };
  }
  const landlord = view.landlord;
  const isLandlord = seat === landlord;
  const nextSeat = (seat + 1) % 3;
  const counts2 = view.handCounts;
  const opponents = isLandlord ? [0, 1, 2].filter((s) => s !== seat) : [landlord];
  const minOpp = Math.min(...opponents.map((s) => counts2[s]));
  const leading = !view.lastPlay || view.lastPlay.seat === seat;
  const all = beatingCombos(cnt, leading ? null : view.lastPlay.pattern);
  const finisher = all.find((c) => c.values.length === hand.length);
  if (finisher) return play(hand, finisher);
  if (leading) return lead2(hand, cnt, { isLandlord, nextSeat, landlord, counts: counts2, minOpp, rng });
  const last = view.lastPlay;
  const teammatePlayed = !isLandlord && last.seat !== landlord;
  const candidates = all;
  if (candidates.length === 0) return { type: "pass" };
  const baseTurns = splitHand(cnt).turns;
  const threat = minOpp <= 2 ? 100 : minOpp <= 4 ? 18 : minOpp <= 6 ? 6 : 0;
  if (teammatePlayed) {
    const landlordNext = nextSeat === landlord;
    const small = last.pattern.main <= 11 && last.pattern.kind === "single";
    if (!(landlordNext && counts2[landlord] <= 2 && small)) return { type: "pass" };
  }
  let best = { combo: null, cost: baseTurns * 10 + threat };
  for (const c of candidates) {
    const rest = sub2(cnt, c.values);
    let cost = splitHand(rest).turns * 10;
    if (isBomb(c)) cost += threat >= 18 ? 4 : 22;
    if (c.main >= 15 && c.kind === "single") cost += 3;
    if (c.main >= 14 && c.kind === "pair") cost += 3;
    cost += rng.next() * 2;
    if (cost < best.cost) best = { combo: c, cost };
  }
  if (!best.combo) return { type: "pass" };
  return play(hand, best.combo);
}
function lead2(hand, cnt, ctx) {
  const { combos } = splitHand(cnt);
  const normal = combos.filter((c) => !isBomb(c));
  const bombs = combos.filter(isBomb);
  if (normal.length <= 1 && bombs.length > 0 && normal.length + bombs.length >= 2) {
    return play(hand, bombs[0]);
  }
  if (normal.length === 0) return play(hand, combos[0]);
  if (!ctx.isLandlord && ctx.nextSeat !== ctx.landlord && ctx.counts[ctx.nextSeat] === 1) {
    const vals = [...cnt.keys()].sort((a, b) => a - b);
    return play(hand, { kind: "single", values: [vals[0]], main: vals[0], len: 1 });
  }
  if (normal.length === 2) {
    const sorted = [...normal].sort((a, b) => b.main - a.main);
    return play(hand, sorted[0]);
  }
  let pool = normal;
  if (ctx.minOpp === 1) {
    const nonSingle = pool.filter((c) => c.kind !== "single");
    if (nonSingle.length) pool = nonSingle;
    else {
      const sorted = [...pool].sort((a, b) => b.main - a.main);
      return play(hand, sorted[0]);
    }
  } else if (ctx.minOpp === 2) {
    const nonPair = pool.filter((c) => c.kind !== "pair");
    if (nonPair.length) pool = nonPair;
  }
  const score = (c) => c.main - Math.min(c.values.length, 8) * 0.45 + ctx.rng.next() * 0.6;
  const chosen = [...pool].sort((a, b) => score(a) - score(b))[0];
  return play(hand, chosen);
}

// src/games/doudizhu/ai.ts
function curate2(all, perKind = 4) {
  const byKind = /* @__PURE__ */ new Map();
  for (const c of all) {
    const key2 = `${c.kind}:${c.len}`;
    const list = byKind.get(key2) ?? [];
    list.push(c);
    byKind.set(key2, list);
  }
  const out = [];
  for (const list of byKind.values()) {
    list.sort((a, b) => a.main - b.main);
    out.push(...list.slice(0, perKind));
    if (list.length > perKind) out.push(list[list.length - 1]);
  }
  return out;
}
function ddzAiPrompt(view, seat, rng) {
  if (view.phase !== "bidding" && view.phase !== "playing") return null;
  const rec = ddzBot(view, seat, rng);
  const lines = [`\u4F60\u7684\u624B\u724C\uFF08${view.hand.length} \u5F20\uFF09\uFF1A${cardsText(view.hand)}`];
  if (view.phase === "bidding") {
    lines.unshift("\u9636\u6BB5\uFF1A\u53EB\u5730\u4E3B\uFF08\u53EB\u5206 1~3\uFF0C\u5206\u9AD8\u8005\u5F53\u5730\u4E3B\uFF0C\u5730\u4E3B\u591A\u62FF 3 \u5F20\u5E95\u724C\uFF0C\u4E00\u6253\u4E8C\uFF09\u3002");
    lines.push(`\u5F53\u524D\u6700\u9AD8\u53EB\u5206\uFF1A${view.currentBid}`);
    const options2 = [{ label: "\u4E0D\u53EB", action: { type: "bid", score: 0 } }];
    for (const s of [1, 2, 3]) {
      if (s > view.currentBid)
        options2.push({ label: `\u53EB ${s} \u5206`, action: { type: "bid", score: s } });
    }
    return { situation: lines.join("\n"), options: withRecommended(rec, options2) };
  }
  const landlord = view.landlord;
  lines.unshift(
    `\u9636\u6BB5\uFF1A\u51FA\u724C\u3002\u4F60\u662F${seat === landlord ? "\u5730\u4E3B" : "\u519C\u6C11"}\uFF08\u500D\u6570 \xD7${view.multiplier}\uFF0C\u5DF2\u51FA\u70B8\u5F39 ${view.bombs} \u4E2A\uFF09\u3002`
  );
  for (const s of [1, 2].map((d) => (seat + d) % 3)) {
    lines.push(
      `${seatName(seat, s, 3)}\uFF08${s === landlord ? "\u5730\u4E3B" : "\u519C\u6C11"}\uFF09\u5269 ${view.handCounts[s]} \u5F20`
    );
  }
  const leading = !view.lastPlay || view.lastPlay.seat === seat;
  if (view.lastPlay && !leading) {
    const lp = view.lastPlay;
    lines.push(
      `\u5F53\u524D\u8981\u538B\u7684\u724C\uFF1A${seatName(seat, lp.seat, 3)}\uFF08${lp.seat === landlord ? "\u5730\u4E3B" : "\u519C\u6C11"}\uFF09\u51FA\u7684 ${DDZ_KIND_NAME[lp.pattern.kind]} ${cardsText(lp.cards)}`
    );
  } else {
    lines.push("\u73B0\u5728\u8F6E\u5230\u4F60\u81EA\u7531\u51FA\u724C\uFF08\u9886\u51FA\uFF09\u3002");
  }
  const big = view.played.filter((c) => c.rank >= 15);
  if (big.length) lines.push(`\u5DF2\u7ECF\u6253\u51FA\u7684\u5927\u724C\uFF1A${cardsText(big)}`);
  const cnt = countValues(view.hand);
  const combos = beatingCombos(cnt, leading ? null : view.lastPlay.pattern);
  const picked = leading ? curate2(combos) : combos;
  const options = picked.map((c) => {
    const cards = valuesToCards(view.hand, c.values);
    return {
      label: `\u51FA ${DDZ_KIND_NAME[c.kind]}\uFF1A${cardsText(cards)}`,
      action: { type: "play", cards: cards.map((x) => x.id) }
    };
  });
  if (!leading) options.unshift({ label: "\u4E0D\u51FA", action: { type: "pass" } });
  const label = (a) => {
    if (a.type !== "play") return a;
    return { type: "play", cards: [...a.cards].sort((x, y) => x - y) };
  };
  const norm = options.map((o) => ({ ...o, action: label(o.action) }));
  return { situation: lines.join("\n"), options: withRecommended(label(rec), norm) };
}

// src/games/doudizhu/index.ts
var N3 = 3;
var next = (s) => (s + 1) % N3;
var sortHand2 = (cards) => sortCards(cards, ddzValue);
function deal2(state) {
  const rng = new Rng(state.rng);
  const deck = rng.shuffle(createDeck(1, true));
  state.rng = rng.state;
  state.hands = [0, 1, 2].map((i) => sortHand2(deck.slice(i * 17, i * 17 + 17)));
  state.bottom = deck.slice(51);
  state.phase = "bidding";
  state.bids = [null, null, null];
  state.currentBid = 0;
  state.bidWinner = null;
  state.landlord = null;
  state.turn = state.firstBidder;
  state.lastPlay = null;
  state.passes = 0;
  state.lastMoves = [null, null, null];
  state.playCounts = [0, 0, 0];
  state.played = [];
  state.bombs = 0;
  state.ready = [false, false, false];
  state.result = null;
}
function multiplierOf(state, spring = false) {
  return 2 ** state.bombs * (spring ? 2 : 1);
}
function becomeLandlord(state, seat) {
  state.landlord = seat;
  state.hands[seat] = sortHand2([...state.hands[seat], ...state.bottom]);
  state.phase = "playing";
  state.turn = seat;
  state.lastMoves = [null, null, null];
}
function finishRound2(state, winner) {
  const landlord = state.landlord;
  const landlordWin = winner === landlord;
  const farmers = [0, 1, 2].filter((s) => s !== landlord);
  const spring = landlordWin ? farmers.every((s) => state.playCounts[s] === 0) : state.playCounts[landlord] === 1;
  const multiplier = multiplierOf(state, spring);
  const unit = state.currentBid * multiplier * state.options.baseScore;
  const deltas = [0, 0, 0];
  for (const f of farmers) deltas[f] = landlordWin ? -unit : unit;
  deltas[landlord] = landlordWin ? unit * 2 : -unit * 2;
  for (let s = 0; s < N3; s++) state.scores[s] += deltas[s];
  const result = {
    round: state.round,
    landlord,
    landlordWin,
    bid: state.currentBid,
    bombs: state.bombs,
    spring,
    multiplier,
    deltas
  };
  state.result = result;
  state.history.push(result);
  state.phase = state.options.rounds > 0 && state.round >= state.options.rounds ? "matchOver" : "roundOver";
  state.ready = [false, false, false];
}
var doudizhu = {
  meta: {
    id: "doudizhu",
    category: "poker",
    name: "\u6597\u5730\u4E3B",
    nameEn: "Dou Dizhu",
    tagline: "\u4E00\u4EBA\u5730\u4E3B\uFF0C\u4E24\u4EBA\u519C\u6C11\uFF0C\u5148\u51FA\u5B8C\u8005\u80DC",
    minPlayers: 3,
    maxPlayers: 3,
    defaultPlayers: 3,
    botDelayMs: [700, 1300],
    rules: [
      "54 \u5F20\u724C\uFF0C\u6BCF\u4EBA 17 \u5F20\uFF0C\u7559 3 \u5F20\u5E95\u724C\u3002\u8F6E\u6D41\u53EB\u5206\uFF081\u20133 \u5206\uFF09\uFF0C\u53EB\u5206\u6700\u9AD8\u8005\u6210\u4E3A\u5730\u4E3B\u5E76\u83B7\u5F97\u5E95\u724C\u3002",
      '\u5730\u4E3B\u5148\u51FA\u724C\uFF0C\u6309\u9006\u65F6\u9488\u51FA\u724C\uFF0C\u4E0B\u5BB6\u5FC5\u987B\u51FA\u540C\u724C\u578B\u4E14\u66F4\u5927\u7684\u724C\uFF0C\u6216\u9009\u62E9"\u4E0D\u51FA"\u3002',
      "\u724C\u578B\uFF1A\u5355\u5F20\u3001\u5BF9\u5B50\u3001\u4E09\u5F20\u3001\u4E09\u5E26\u4E00\u3001\u4E09\u5E26\u4E8C\u3001\u987A\u5B50\uFF08\u22655\uFF09\u3001\u8FDE\u5BF9\uFF08\u22653 \u5BF9\uFF09\u3001\u98DE\u673A\uFF08\u53EF\u5E26\u5355\u6216\u5BF9\uFF09\u3001\u56DB\u5E26\u4E8C\u3001\u70B8\u5F39\u3001\u738B\u70B8\u3002",
      "\u70B8\u5F39\u53EF\u4EE5\u538B\u4EFB\u4F55\u975E\u70B8\u5F39\u724C\u578B\uFF0C\u738B\u70B8\u6700\u5927\u3002\u6BCF\u51FA\u4E00\u4E2A\u70B8\u5F39\u6216\u738B\u70B8\uFF0C\u500D\u6570 \xD72\u3002",
      "\u5730\u4E3B\u5148\u51FA\u5B8C\u5219\u5730\u4E3B\u80DC\uFF0C\u4EFB\u4E00\u519C\u6C11\u5148\u51FA\u5B8C\u5219\u519C\u6C11\u80DC\u3002\u6625\u5929 / \u53CD\u6625\u989D\u5916 \xD72\u3002"
    ]
  },
  defaultOptions: { baseScore: 1, rounds: 0 },
  optionFields: [
    {
      key: "baseScore",
      label: "\u5E95\u5206",
      type: "select",
      choices: [
        { value: 1, label: "1" },
        { value: 5, label: "5" },
        { value: 10, label: "10" }
      ]
    },
    {
      key: "rounds",
      label: "\u5C40\u6570",
      type: "select",
      choices: [
        { value: 0, label: "\u4E0D\u9650" },
        { value: 3, label: "3 \u5C40" },
        { value: 6, label: "6 \u5C40" },
        { value: 10, label: "10 \u5C40" }
      ]
    }
  ],
  setup({ options, seed }) {
    const rng = new Rng(seed);
    const state = {
      options: { ...options },
      rng: rng.state,
      round: 1,
      phase: "bidding",
      hands: [],
      bottom: [],
      firstBidder: rng.int(N3),
      bids: [],
      currentBid: 0,
      bidWinner: null,
      redeals: 0,
      landlord: null,
      turn: 0,
      lastPlay: null,
      passes: 0,
      lastMoves: [],
      playCounts: [],
      played: [],
      bombs: 0,
      scores: [0, 0, 0],
      ready: [false, false, false],
      result: null,
      history: []
    };
    state.rng = rng.state;
    deal2(state);
    return state;
  },
  activeSeats(state) {
    if (state.phase === "roundOver") return [0, 1, 2].filter((s) => !state.ready[s]);
    if (state.phase === "matchOver") return [];
    return [state.turn];
  },
  validate(state, seat, action) {
    switch (action.type) {
      case "bid":
        if (state.phase !== "bidding") return "\u73B0\u5728\u4E0D\u662F\u53EB\u5206\u9636\u6BB5";
        if (![0, 1, 2, 3].includes(action.score)) return "\u65E0\u6548\u53EB\u5206";
        if (action.score !== 0 && action.score <= state.currentBid) return "\u53EB\u5206\u5FC5\u987B\u9AD8\u4E8E\u5F53\u524D\u5206\u6570";
        return null;
      case "play": {
        if (state.phase !== "playing") return "\u73B0\u5728\u4E0D\u80FD\u51FA\u724C";
        const cards = pickCards(state.hands[seat], action.cards);
        if (!cards || cards.length === 0) return "\u8BF7\u9009\u62E9\u8981\u51FA\u7684\u724C";
        const target = state.lastPlay && state.lastPlay.seat !== seat ? state.lastPlay.pattern : null;
        const pattern = resolvePlay(cards, target);
        if (!pattern) return target ? "\u51FA\u7684\u724C\u6CA1\u6709\u5927\u8FC7\u4E0A\u5BB6" : "\u4E0D\u662F\u6709\u6548\u7684\u724C\u578B";
        return null;
      }
      case "pass":
        if (state.phase !== "playing") return "\u73B0\u5728\u4E0D\u80FD\u64CD\u4F5C";
        if (!state.lastPlay || state.lastPlay.seat === seat) return "\u4F60\u9700\u8981\u51FA\u724C";
        return null;
      case "ready":
        if (state.phase !== "roundOver") return "\u672C\u5C40\u5C1A\u672A\u7ED3\u675F";
        return null;
      default:
        return "\u672A\u77E5\u64CD\u4F5C";
    }
  },
  apply(prev, seat, action) {
    const state = clone(prev);
    switch (action.type) {
      case "bid": {
        state.bids[seat] = action.score;
        if (action.score > state.currentBid) {
          state.currentBid = action.score;
          state.bidWinner = seat;
        }
        if (action.score === 3) {
          becomeLandlord(state, seat);
          break;
        }
        const done = state.bids.every((b) => b !== null);
        if (done) {
          if (state.bidWinner === null) {
            state.redeals++;
            state.firstBidder = next(state.firstBidder);
            deal2(state);
          } else {
            becomeLandlord(state, state.bidWinner);
          }
        } else {
          state.turn = next(seat);
        }
        break;
      }
      case "play": {
        const cards = pickCards(state.hands[seat], action.cards);
        const target = state.lastPlay && state.lastPlay.seat !== seat ? state.lastPlay.pattern : null;
        const pattern = resolvePlay(cards, target);
        if (!target) state.lastMoves = [null, null, null];
        state.hands[seat] = removeCards(state.hands[seat], action.cards);
        const sorted = sortHand2(cards);
        state.lastPlay = { seat, cards: sorted, pattern };
        state.lastMoves[seat] = { type: "play", cards: sorted, kind: pattern.kind };
        state.passes = 0;
        state.playCounts[seat]++;
        state.played.push(...sorted);
        if (pattern.kind === "bomb" || pattern.kind === "rocket") state.bombs++;
        if (state.hands[seat].length === 0) {
          finishRound2(state, seat);
        } else {
          state.turn = next(seat);
        }
        break;
      }
      case "pass": {
        state.lastMoves[seat] = { type: "pass" };
        state.passes++;
        state.turn = next(seat);
        if (state.passes >= 2) {
          state.turn = state.lastPlay.seat;
          state.lastPlay = null;
          state.passes = 0;
        }
        break;
      }
      case "ready": {
        state.ready[seat] = true;
        if (state.ready.every(Boolean)) {
          state.round++;
          state.firstBidder = next(state.result?.landlord ?? state.firstBidder);
          deal2(state);
        }
        break;
      }
    }
    return state;
  },
  view(state, seat) {
    const over = state.phase === "roundOver" || state.phase === "matchOver";
    return {
      seat,
      phase: state.phase,
      round: state.round,
      options: state.options,
      hand: seat === null ? [] : state.hands[seat],
      handCounts: state.hands.map((h) => h.length),
      bottom: state.landlord === null ? null : state.bottom,
      bids: state.bids,
      currentBid: state.currentBid,
      landlord: state.landlord,
      turn: over ? null : state.turn,
      lastPlay: state.lastPlay,
      lastMoves: state.lastMoves,
      played: state.played,
      multiplier: multiplierOf(state),
      bombs: state.bombs,
      scores: state.scores,
      ready: state.ready,
      result: state.result,
      revealed: over ? state.hands : null,
      redeals: state.redeals,
      history: state.history
    };
  },
  isOver(state) {
    return state.phase === "matchOver";
  },
  bot: ddzBot,
  aiPrompt: ddzAiPrompt
};

// src/games/chess/board.ts
var PAWN = 1;
var KNIGHT = 2;
var BISHOP = 3;
var ROOK = 4;
var QUEEN = 5;
var KING = 6;
var F_EP = 1;
var F_CASTLE = 2;
var F_DOUBLE = 4;
var mFrom = (m) => m & 63;
var mTo = (m) => m >> 6 & 63;
var mPromo = (m) => m >> 12 & 7;
var mFlag = (m) => m >> 15 & 7;
var pack = (from, to, promo = 0, flag = 0) => from | to << 6 | promo << 12 | flag << 15;
var fileOf = (sq) => sq & 7;
var rankOf = (sq) => sq >> 3;
function targets(deltas) {
  return Array.from({ length: 64 }, (_, sq) => {
    const out = [];
    for (const [df, dr] of deltas) {
      const f = fileOf(sq) + df;
      const r = rankOf(sq) + dr;
      if (f >= 0 && f < 8 && r >= 0 && r < 8) out.push(r * 8 + f);
    }
    return out;
  });
}
var KNIGHT_T = targets([
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2]
]);
var KING_T = targets([
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1]
]);
var DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
];
var RAYS = DIRS.map(
  ([df, dr]) => Array.from({ length: 64 }, (_, sq) => {
    const out = [];
    let f = fileOf(sq) + df;
    let r = rankOf(sq) + dr;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      out.push(r * 8 + f);
      f += df;
      r += dr;
    }
    return out;
  })
);
var Board = class _Board {
  sq;
  /** 1 = 白方走，-1 = 黑方走 */
  side;
  /** 1 白短、2 白长、4 黑短、8 黑长 */
  castle;
  /** 吃过路兵的目标格，没有为 -1 */
  ep;
  half;
  kingW = -1;
  kingB = -1;
  stack = [];
  constructor(sq, side, castle, ep, half) {
    this.sq = Int8Array.from(sq);
    this.side = side;
    this.castle = castle;
    this.ep = ep;
    this.half = half;
    for (let i = 0; i < 64; i++) {
      if (this.sq[i] === KING) this.kingW = i;
      if (this.sq[i] === -KING) this.kingB = i;
    }
  }
  static start() {
    const back = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];
    const sq = new Array(64).fill(0);
    for (let f = 0; f < 8; f++) {
      sq[f] = back[f];
      sq[8 + f] = PAWN;
      sq[48 + f] = -PAWN;
      sq[56 + f] = -back[f];
    }
    return new _Board(sq, 1, 15, -1, 0);
  }
  /** 某一方是否攻击到这个格子 */
  attacked(sq, by) {
    const b = this.sq;
    const f = fileOf(sq);
    const r = rankOf(sq);
    if (by === 1) {
      if (r > 0) {
        if (f > 0 && b[sq - 9] === PAWN) return true;
        if (f < 7 && b[sq - 7] === PAWN) return true;
      }
    } else if (r < 7) {
      if (f > 0 && b[sq + 7] === -PAWN) return true;
      if (f < 7 && b[sq + 9] === -PAWN) return true;
    }
    for (const t of KNIGHT_T[sq]) if (b[t] === KNIGHT * by) return true;
    for (const t of KING_T[sq]) if (b[t] === KING * by) return true;
    for (let d = 0; d < 8; d++) {
      const straight = d < 4;
      for (const t of RAYS[d][sq]) {
        const p = b[t];
        if (p === 0) continue;
        if (p === QUEEN * by || p === (straight ? ROOK : BISHOP) * by) return true;
        break;
      }
    }
    return false;
  }
  /** 已经走了、还没撤销的步数 */
  get depth() {
    return this.stack.length;
  }
  kingOf(side) {
    return side === 1 ? this.kingW : this.kingB;
  }
  inCheck(side = this.side) {
    return this.attacked(this.kingOf(side), side === 1 ? -1 : 1);
  }
  /** 伪合法走法（不检查走完后自己的王是否被将）；captures 只生成吃子与升变 */
  pseudo(out, captures = false) {
    const b = this.sq;
    const s = this.side;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq] * s;
      if (p <= 0) continue;
      switch (p) {
        case PAWN: {
          const dir = 8 * s;
          const r = rankOf(sq);
          const lastRank = s === 1 ? 6 : 1;
          const startRank = s === 1 ? 1 : 6;
          const one = sq + dir;
          if (b[one] === 0) {
            if (r === lastRank) {
              for (const pr of [QUEEN, KNIGHT, ROOK, BISHOP]) out.push(pack(sq, one, pr));
            } else if (!captures) {
              out.push(pack(sq, one));
              if (r === startRank && b[one + dir] === 0) out.push(pack(sq, one + dir, 0, F_DOUBLE));
            }
          }
          for (const df of [-1, 1]) {
            const f = fileOf(sq) + df;
            if (f < 0 || f > 7) continue;
            const t = one + df;
            if (b[t] * s < 0) {
              if (r === lastRank)
                for (const pr of [QUEEN, KNIGHT, ROOK, BISHOP]) out.push(pack(sq, t, pr));
              else out.push(pack(sq, t));
            } else if (t === this.ep) out.push(pack(sq, t, 0, F_EP));
          }
          break;
        }
        case KNIGHT:
        case KING:
          for (const t of (p === KNIGHT ? KNIGHT_T : KING_T)[sq]) {
            const q = b[t] * s;
            if (q > 0 || captures && q === 0) continue;
            out.push(pack(sq, t));
          }
          if (p === KING && !captures) this.castles(sq, out);
          break;
        default: {
          const from = p === ROOK ? 0 : 4;
          const to = p === BISHOP ? 8 : p === ROOK ? 4 : 8;
          for (let d = p === QUEEN ? 0 : from; d < to; d++) {
            for (const t of RAYS[d][sq]) {
              const q = b[t] * s;
              if (q > 0) break;
              if (q < 0) {
                out.push(pack(sq, t));
                break;
              }
              if (!captures) out.push(pack(sq, t));
            }
          }
        }
      }
    }
    return out;
  }
  castles(sq, out) {
    const b = this.sq;
    const s = this.side;
    const home = s === 1 ? 4 : 60;
    if (sq !== home) return;
    const enemy = s === 1 ? -1 : 1;
    const [kBit, qBit] = s === 1 ? [1, 2] : [4, 8];
    if (this.castle & kBit && b[home + 1] === 0 && b[home + 2] === 0 && b[home + 3] === ROOK * s) {
      if (!this.attacked(home, enemy) && !this.attacked(home + 1, enemy) && !this.attacked(home + 2, enemy))
        out.push(pack(home, home + 2, 0, F_CASTLE));
    }
    if (this.castle & qBit && b[home - 1] === 0 && b[home - 2] === 0 && b[home - 3] === 0 && b[home - 4] === ROOK * s) {
      if (!this.attacked(home, enemy) && !this.attacked(home - 1, enemy) && !this.attacked(home - 2, enemy))
        out.push(pack(home, home - 2, 0, F_CASTLE));
    }
  }
  make(m) {
    const b = this.sq;
    const s = this.side;
    const from = mFrom(m);
    const to = mTo(m);
    const flag = mFlag(m);
    const promo = mPromo(m);
    const p = b[from];
    let captured = b[to];
    this.stack.push({ m, captured: 0, castle: this.castle, ep: this.ep, half: this.half });
    if (flag & F_EP) {
      const cap = to - 8 * s;
      captured = b[cap];
      b[cap] = 0;
    }
    this.stack[this.stack.length - 1].captured = captured;
    b[to] = promo ? promo * s : p;
    b[from] = 0;
    if (flag & F_CASTLE) {
      if (to > from) {
        b[from + 1] = b[from + 3];
        b[from + 3] = 0;
      } else {
        b[from - 1] = b[from - 4];
        b[from - 4] = 0;
      }
    }
    if (p === KING) this.kingW = to;
    else if (p === -KING) this.kingB = to;
    if (p === KING) this.castle &= ~3;
    if (p === -KING) this.castle &= ~12;
    for (const x of [from, to]) {
      if (x === 0) this.castle &= ~2;
      else if (x === 7) this.castle &= ~1;
      else if (x === 56) this.castle &= ~8;
      else if (x === 63) this.castle &= ~4;
    }
    this.ep = flag & F_DOUBLE ? from + to >> 1 : -1;
    this.half = Math.abs(p) === PAWN || captured ? 0 : this.half + 1;
    this.side = s === 1 ? -1 : 1;
  }
  unmake() {
    const u = this.stack.pop();
    const b = this.sq;
    this.side = this.side === 1 ? -1 : 1;
    const s = this.side;
    const from = mFrom(u.m);
    const to = mTo(u.m);
    const flag = mFlag(u.m);
    const moved = mPromo(u.m) ? PAWN * s : b[to];
    b[from] = moved;
    if (flag & F_EP) {
      b[to] = 0;
      b[to - 8 * s] = u.captured;
    } else b[to] = u.captured;
    if (flag & F_CASTLE) {
      if (to > from) {
        b[from + 3] = b[from + 1];
        b[from + 1] = 0;
      } else {
        b[from - 4] = b[from - 1];
        b[from - 1] = 0;
      }
    }
    if (moved === KING) this.kingW = from;
    else if (moved === -KING) this.kingB = from;
    this.castle = u.castle;
    this.ep = u.ep;
    this.half = u.half;
  }
  /** 合法走法 */
  legal(captures = false) {
    const out = [];
    const mover = this.side;
    for (const m of this.pseudo([], captures)) {
      this.make(m);
      if (!this.attacked(this.kingOf(mover), this.side)) out.push(m);
      this.unmake();
    }
    return out;
  }
  /** 局面键（判断重复局面）：吃过路兵只有真的能吃时才计入 */
  key() {
    let ep = "-";
    if (this.ep >= 0 && this.legal(true).some((m) => mFlag(m) & F_EP)) ep = String(this.ep);
    return `${this.sq.join("")}${this.side}${this.castle}${ep}`;
  }
  /** 双方都没有足够子力将死对方 */
  insufficient() {
    const minors = [];
    for (let i = 0; i < 64; i++) {
      const t = Math.abs(this.sq[i]);
      if (t === 0 || t === KING) continue;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      minors.push({ t, color: fileOf(i) + rankOf(i) & 1 });
    }
    if (minors.length <= 1) return true;
    return minors.every((x) => x.t === BISHOP && x.color === minors[0].color);
  }
};
var FILES = "abcdefgh";
var sqName = (sq) => `${FILES[fileOf(sq)]}${rankOf(sq) + 1}`;
var LETTER = ["", "", "N", "B", "R", "Q", "K"];
var PROMO_LETTER = { 2: "N", 3: "B", 4: "R", 5: "Q" };
function san(b, m, legal = b.legal()) {
  const from = mFrom(m);
  const to = mTo(m);
  const t = Math.abs(b.sq[from]);
  let out;
  if (mFlag(m) & F_CASTLE) out = to > from ? "O-O" : "O-O-O";
  else {
    const capture = b.sq[to] !== 0 || (mFlag(m) & F_EP) !== 0;
    if (t === PAWN) {
      out = capture ? `${FILES[fileOf(from)]}x${sqName(to)}` : sqName(to);
      if (mPromo(m)) out += `=${PROMO_LETTER[mPromo(m)]}`;
    } else {
      const twins = legal.filter(
        (x) => x !== m && mTo(x) === to && Math.abs(b.sq[mFrom(x)]) === t && mFrom(x) !== from
      );
      let dis = "";
      if (twins.length) {
        const sameFile = twins.some((x) => fileOf(mFrom(x)) === fileOf(from));
        const sameRank2 = twins.some((x) => rankOf(mFrom(x)) === rankOf(from));
        if (!sameFile) dis = FILES[fileOf(from)];
        else if (!sameRank2) dis = String(rankOf(from) + 1);
        else dis = sqName(from);
      }
      out = `${LETTER[t]}${dis}${capture ? "x" : ""}${sqName(to)}`;
    }
  }
  b.make(m);
  if (b.inCheck()) out += b.legal().length ? "+" : "#";
  b.unmake();
  return out;
}
var FEN_CHAR = ["", "p", "n", "b", "r", "q", "k"];
function toFen(b, fullmove = 1) {
  const rows = [];
  for (let r = 7; r >= 0; r--) {
    let row = "";
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = b.sq[r * 8 + f];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      const ch = FEN_CHAR[Math.abs(p)];
      row += p > 0 ? ch.toUpperCase() : ch;
    }
    rows.push(row + (empty || ""));
  }
  const c = (b.castle & 1 ? "K" : "") + (b.castle & 2 ? "Q" : "") + (b.castle & 4 ? "k" : "") + (b.castle & 8 ? "q" : "") || "-";
  return `${rows.join("/")} ${b.side === 1 ? "w" : "b"} ${c} ${b.ep >= 0 ? sqName(b.ep) : "-"} ${b.half} ${fullmove}`;
}

// src/games/chess/convert.ts
var CODE = {
  p: PAWN,
  n: KNIGHT,
  b: BISHOP,
  r: ROOK,
  q: QUEEN,
  k: KING
};
var TYPE = ["p", "p", "n", "b", "r", "q", "k"];
var PROMO_CODE = { q: QUEEN, r: ROOK, b: BISHOP, n: KNIGHT };
function toBoard(s) {
  const sq = s.pieces.map((p) => p ? CODE[p.t] * (p.c === "w" ? 1 : -1) : 0);
  return new Board(sq, s.side === "w" ? 1 : -1, s.castle, s.ep, s.half);
}
function legalOf(b) {
  return b.legal().map((m) => ({
    from: mFrom(m),
    to: mTo(m),
    promo: mPromo(m) ? TYPE[mPromo(m)] : void 0,
    capture: b.sq[mTo(m)] !== 0 || (mFlag(m) & F_EP) !== 0
  }));
}

// src/games/chess/search.ts
var VALUE = [0, 100, 320, 330, 500, 900, 0];
var MATE = 1e5;
var PST = {
  [PAWN]: [
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    50,
    50,
    50,
    50,
    50,
    50,
    50,
    50,
    10,
    10,
    20,
    30,
    30,
    20,
    10,
    10,
    5,
    5,
    10,
    25,
    25,
    10,
    5,
    5,
    0,
    0,
    0,
    22,
    22,
    0,
    0,
    0,
    5,
    -5,
    -10,
    0,
    0,
    -10,
    -5,
    5,
    5,
    10,
    10,
    -20,
    -20,
    10,
    10,
    5,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0
  ],
  [KNIGHT]: [
    -50,
    -40,
    -30,
    -30,
    -30,
    -30,
    -40,
    -50,
    -40,
    -20,
    0,
    0,
    0,
    0,
    -20,
    -40,
    -30,
    0,
    10,
    15,
    15,
    10,
    0,
    -30,
    -30,
    5,
    15,
    20,
    20,
    15,
    5,
    -30,
    -30,
    0,
    15,
    20,
    20,
    15,
    0,
    -30,
    -30,
    5,
    10,
    15,
    15,
    10,
    5,
    -30,
    -40,
    -20,
    0,
    5,
    5,
    0,
    -20,
    -40,
    -50,
    -40,
    -30,
    -30,
    -30,
    -30,
    -40,
    -50
  ],
  [BISHOP]: [
    -20,
    -10,
    -10,
    -10,
    -10,
    -10,
    -10,
    -20,
    -10,
    0,
    0,
    0,
    0,
    0,
    0,
    -10,
    -10,
    0,
    5,
    10,
    10,
    5,
    0,
    -10,
    -10,
    5,
    5,
    10,
    10,
    5,
    5,
    -10,
    -10,
    0,
    10,
    10,
    10,
    10,
    0,
    -10,
    -10,
    10,
    10,
    10,
    10,
    10,
    10,
    -10,
    -10,
    5,
    0,
    0,
    0,
    0,
    5,
    -10,
    -20,
    -10,
    -10,
    -10,
    -10,
    -10,
    -10,
    -20
  ],
  [ROOK]: [
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    5,
    10,
    10,
    10,
    10,
    10,
    10,
    5,
    -5,
    0,
    0,
    0,
    0,
    0,
    0,
    -5,
    -5,
    0,
    0,
    0,
    0,
    0,
    0,
    -5,
    -5,
    0,
    0,
    0,
    0,
    0,
    0,
    -5,
    -5,
    0,
    0,
    0,
    0,
    0,
    0,
    -5,
    -5,
    0,
    0,
    0,
    0,
    0,
    0,
    -5,
    0,
    0,
    0,
    5,
    5,
    0,
    0,
    0
  ],
  [QUEEN]: [
    -20,
    -10,
    -10,
    -5,
    -5,
    -10,
    -10,
    -20,
    -10,
    0,
    0,
    0,
    0,
    0,
    0,
    -10,
    -10,
    0,
    5,
    5,
    5,
    5,
    0,
    -10,
    -5,
    0,
    5,
    5,
    5,
    5,
    0,
    -5,
    0,
    0,
    5,
    5,
    5,
    5,
    0,
    -5,
    -10,
    5,
    5,
    5,
    5,
    5,
    0,
    -10,
    -10,
    0,
    5,
    0,
    0,
    0,
    0,
    -10,
    -20,
    -10,
    -10,
    -5,
    -5,
    -10,
    -10,
    -20
  ],
  [KING]: [
    -30,
    -40,
    -40,
    -50,
    -50,
    -40,
    -40,
    -30,
    -30,
    -40,
    -40,
    -50,
    -50,
    -40,
    -40,
    -30,
    -30,
    -40,
    -40,
    -50,
    -50,
    -40,
    -40,
    -30,
    -30,
    -40,
    -40,
    -50,
    -50,
    -40,
    -40,
    -30,
    -20,
    -30,
    -30,
    -40,
    -40,
    -30,
    -30,
    -20,
    -10,
    -20,
    -20,
    -20,
    -20,
    -20,
    -20,
    -10,
    20,
    20,
    0,
    0,
    0,
    0,
    20,
    20,
    20,
    30,
    10,
    0,
    0,
    10,
    30,
    20
  ]
};
var KING_END = [
  -50,
  -40,
  -30,
  -20,
  -20,
  -30,
  -40,
  -50,
  -30,
  -20,
  -10,
  0,
  0,
  -10,
  -20,
  -30,
  -30,
  -10,
  20,
  30,
  30,
  20,
  -10,
  -30,
  -30,
  -10,
  30,
  40,
  40,
  30,
  -10,
  -30,
  -30,
  -10,
  30,
  40,
  40,
  30,
  -10,
  -30,
  -30,
  -10,
  20,
  30,
  30,
  20,
  -10,
  -30,
  -30,
  -30,
  0,
  0,
  0,
  0,
  -30,
  -30,
  -50,
  -30,
  -30,
  -30,
  -30,
  -30,
  -30,
  -50
];
function evalWhite(b) {
  const sq = b.sq;
  let score = 0;
  let heavy = 0;
  for (let i = 0; i < 64; i++) {
    const t = Math.abs(sq[i]);
    if (t && t !== KING && t !== PAWN) heavy += VALUE[t];
  }
  const endgame = heavy <= 1300;
  let wBishops = 0;
  let bBishops = 0;
  for (let i = 0; i < 64; i++) {
    const p = sq[i];
    if (!p) continue;
    const t = Math.abs(p);
    const idx = p > 0 ? (7 - (i >> 3)) * 8 + (i & 7) : i;
    const pst = t === KING && endgame ? KING_END[idx] : PST[t][idx];
    const v = VALUE[t] + pst;
    score += p > 0 ? v : -v;
    if (p === BISHOP) wBishops++;
    if (p === -BISHOP) bBishops++;
  }
  if (wBishops >= 2) score += 30;
  if (bBishops >= 2) score -= 30;
  return score;
}
var evaluate = (b) => evalWhite(b) * b.side;
function orderScore(b, m, killers) {
  const victim = mFlag(m) & F_EP ? PAWN : Math.abs(b.sq[mTo(m)]);
  let s = 0;
  if (victim) s += 1e4 + VALUE[victim] * 10 - VALUE[Math.abs(b.sq[mFrom(m)])];
  if (mPromo(m)) s += 9e3 + VALUE[mPromo(m)];
  if (killers && (killers[0] === m || killers[1] === m)) s += 5e3;
  return s;
}
function sortMoves(b, moves, killers) {
  return moves.map((m) => ({ m, s: orderScore(b, m, killers) })).sort((x, y) => y.s - x.s).map((x) => x.m);
}
var Aborted = class extends Error {
};
function search(board, opts) {
  const b = board;
  const base = b.depth;
  let nodes = 0;
  const killers = [];
  const tick = () => {
    if (++nodes > opts.nodes) throw new Aborted();
  };
  const quiesce = (alpha, beta, ply) => {
    tick();
    const stand = evaluate(b);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 24) return stand;
    const mover = b.side;
    for (const m of sortMoves(b, b.pseudo([], true))) {
      b.make(m);
      if (b.attacked(b.kingOf(mover), b.side)) {
        b.unmake();
        continue;
      }
      const s = -quiesce(-beta, -alpha, ply + 1);
      b.unmake();
      if (s >= beta) return s;
      if (s > alpha) alpha = s;
    }
    return alpha;
  };
  const negamax = (depth, alpha, beta, ply) => {
    tick();
    const check = b.inCheck();
    if (check) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply);
    const mover = b.side;
    let legal = 0;
    let best = -MATE;
    for (const m of sortMoves(b, b.pseudo([]), killers[ply])) {
      b.make(m);
      if (b.attacked(b.kingOf(mover), b.side)) {
        b.unmake();
        continue;
      }
      legal++;
      const s = b.half >= 100 ? 0 : -negamax(depth - 1, -beta, -alpha, ply + 1);
      b.unmake();
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) {
        if (!b.sq[mTo(m)] && !mPromo(m)) {
          const k = killers[ply] ??= [];
          if (k[0] !== m) {
            k[1] = k[0];
            k[0] = m;
          }
        }
        break;
      }
    }
    if (!legal) return check ? -MATE + ply : 0;
    return best;
  };
  const root = b.legal();
  const scores = /* @__PURE__ */ new Map();
  let order = sortMoves(b, root);
  let bestMove = order[0];
  let bestScore = -Infinity;
  let reached = 0;
  for (let depth = 1; depth <= opts.maxDepth; depth++) {
    const cur = /* @__PURE__ */ new Map();
    try {
      let alpha = -MATE - 1;
      for (const m of order) {
        let s;
        if (opts.avoid?.(m)) s = 0;
        else {
          b.make(m);
          s = -negamax(depth - 1, -MATE - 1, -alpha + 60, 1);
          b.unmake();
        }
        cur.set(m, s);
        if (s > alpha) alpha = s;
      }
    } catch (e) {
      if (!(e instanceof Aborted)) throw e;
      while (b.depth > base) b.unmake();
      for (const [m, s] of cur)
        if (!scores.has(m) || s > (scores.get(m) ?? -Infinity)) scores.set(m, s);
      break;
    }
    scores.clear();
    for (const [m, s] of cur) scores.set(m, s);
    reached = depth;
    order = [...order].sort((x, y) => (cur.get(y) ?? -MATE) - (cur.get(x) ?? -MATE));
    if (Math.abs(cur.get(order[0]) ?? 0) > MATE - 100) break;
  }
  for (const m of root) {
    const s = (scores.get(m) ?? -MATE) + opts.rng.next() * opts.noise;
    if (s > bestScore) {
      bestScore = s;
      bestMove = m;
    }
  }
  return { move: bestMove, score: scores.get(bestMove) ?? 0, depth: reached, scores };
}

// src/games/chess/bot.ts
var PROMO = ["q", "q", "n", "b", "r", "q"];
var LEVELS = {
  1: { maxDepth: 1, nodes: 4e3, noise: 140 },
  2: { maxDepth: 4, nodes: 3e4, noise: 24 },
  3: { maxDepth: 8, nodes: 11e4, noise: 6 }
};
function repeats(b, keys) {
  return (m) => {
    b.make(m);
    const k = b.key();
    b.unmake();
    return keys.filter((x) => x === k).length >= 2;
  };
}
function thinkChess(view, rng) {
  const b = toBoard(view);
  const lv = LEVELS[view.options.level ?? 2] ?? LEVELS[2];
  return { b, res: search(b, { ...lv, rng, avoid: repeats(b, view.keys) }) };
}
function chBot(view, _seat, rng) {
  const { res } = thinkChess(view, rng);
  const m = res.move;
  const promo = mPromo(m) ? PROMO[mPromo(m)] : void 0;
  return { type: "move", from: mFrom(m), to: mTo(m), ...promo ? { promo } : {} };
}

// src/games/chess/shared.ts
var TYPE_NAME = {
  k: "\u738B",
  q: "\u540E",
  r: "\u8F66",
  b: "\u8C61",
  n: "\u9A6C",
  p: "\u5175"
};
var COLOR_NAME = { w: "\u767D\u65B9", b: "\u9ED1\u65B9" };
var FILES2 = "abcdefgh";
var squareName = (sq) => `${FILES2[sq & 7]}${(sq >> 3) + 1}`;

// src/games/chess/ai.ts
var PROMO2 = ["q", "q", "n", "b", "r", "q"];
function chAiPrompt(view, seat, rng) {
  if (view.phase !== "play" || view.turn !== seat) return null;
  const { b, res } = thinkChess(view, rng);
  const me = view.colors[seat];
  const lines = [
    `\u56FD\u9645\u8C61\u68CB\uFF0C\u4F60\u6267${COLOR_NAME[me]}\u3002\u5F53\u524D\u5C40\u9762\uFF08FEN\uFF09\uFF1A${toFen(b, Math.floor(view.moves.length / 2) + 1)}`,
    `\u6700\u8FD1\u7684\u7740\u6CD5\uFF1A${view.moves.slice(-10).map((m) => m.san).join(" ") || "\uFF08\u5F00\u5C40\uFF09"}`
  ];
  if (view.check !== null) lines.push("\u4F60\u6B63\u88AB\u5C06\u519B\uFF01");
  const legal = b.legal();
  const ranked = [...legal].sort(
    (x, y) => (res.scores.get(y) ?? -1e9) - (res.scores.get(x) ?? -1e9)
  );
  const options = ranked.slice(0, 24).map((m) => {
    const piece = b.sq[mFrom(m)];
    const t = ["", "p", "n", "b", "r", "q", "k"][Math.abs(piece)];
    const promo = mPromo(m) ? PROMO2[mPromo(m)] : void 0;
    return {
      label: `${san(b, m, legal)}\uFF08${TYPE_NAME[t]} ${squareName(mFrom(m))}\u2192${squareName(mTo(m))}\uFF09`,
      action: { type: "move", from: mFrom(m), to: mTo(m), ...promo ? { promo } : {} }
    };
  });
  return { situation: lines.join("\n"), options: withRecommended(chBot(view, seat, rng), options) };
}

// src/games/chess/slim.ts
var MAX_PLIES = 600;
function startPieces() {
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const out = Array(64).fill(null);
  let id = 0;
  for (let f = 0; f < 8; f++) out[f] = { id: id++, t: back[f], c: "w" };
  for (let f = 0; f < 8; f++) out[8 + f] = { id: id++, t: "p", c: "w" };
  for (let f = 0; f < 8; f++) out[48 + f] = { id: id++, t: "p", c: "b" };
  for (let f = 0; f < 8; f++) out[56 + f] = { id: id++, t: back[f], c: "b" };
  return out;
}
var seatOf = (st, c) => st.colors.indexOf(c);
function play2(st, m) {
  const b = toBoard(st);
  const legal = b.legal();
  const from = mFrom(m);
  const to = mTo(m);
  const flag = mFlag(m);
  const s = b.side;
  const mover = st.pieces[from];
  const notation = san(b, m, legal);
  let captured = st.pieces[to];
  if (flag & F_EP) {
    captured = st.pieces[to - 8 * s];
    st.pieces[to - 8 * s] = null;
  }
  const promo = mPromo(m) ? TYPE[mPromo(m)] : void 0;
  st.pieces[to] = promo ? { ...mover, t: promo } : mover;
  st.pieces[from] = null;
  if (flag & F_CASTLE) {
    const [rf, rt] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    st.pieces[rt] = st.pieces[rf];
    st.pieces[rf] = null;
  }
  b.make(m);
  st.side = b.side === 1 ? "w" : "b";
  st.castle = b.castle;
  st.ep = b.ep;
  st.half = b.half;
  const check = b.inCheck();
  st.moves.push({
    from,
    to,
    promo,
    san: notation,
    color: mover.c,
    piece: mover.t,
    captured: captured?.t,
    check,
    castle: (flag & F_CASTLE) !== 0 || void 0
  });
  const key2 = b.key();
  st.keys.push(key2);
  if (!b.legal().length) {
    st.phase = "over";
    st.result = check ? { winner: seatOf(st, mover.c), reason: "checkmate" } : { winner: null, reason: "stalemate" };
  } else if (st.keys.filter((k) => k === key2).length >= 3) {
    st.phase = "over";
    st.result = { winner: null, reason: "repetition" };
  } else if (b.half >= 100) {
    st.phase = "over";
    st.result = { winner: null, reason: "fifty" };
  } else if (b.insufficient()) {
    st.phase = "over";
    st.result = { winner: null, reason: "material" };
  } else if (st.moves.length >= MAX_PLIES) {
    st.phase = "over";
    st.result = { winner: null, reason: "length" };
  }
}
function packOf(b, a) {
  for (const m of b.legal()) {
    if (mFrom(m) !== a.from || mTo(m) !== a.to) continue;
    const pr = mPromo(m);
    if (pr ? PROMO_CODE[a.promo] === pr : !a.promo) return m;
  }
  return null;
}
function reset(st) {
  st.pieces = startPieces();
  st.side = "w";
  st.castle = 15;
  st.ep = -1;
  st.half = 0;
  st.moves = [];
  st.keys = [toBoard(st).key()];
  st.phase = "play";
  st.result = null;
}
function canUndo(st, seat) {
  if (st.phase !== "play" || !st.bots[1 - seat] || st.bots[seat]) return false;
  return st.moves.some((m) => m.color === st.colors[seat]);
}
var chess = {
  meta: {
    id: "chess",
    category: "chess",
    name: "\u56FD\u9645\u8C61\u68CB",
    nameEn: "Chess",
    tagline: "\u9ED1\u767D\u516D\u5175\u79CD\uFF0C\u5C06\u6B7B\u5BF9\u65B9\u7684\u738B",
    minPlayers: 2,
    maxPlayers: 2,
    defaultPlayers: 2,
    rules: [
      "\u767D\u65B9\u5148\u8D70\u3002\u738B\u8D70\u4E00\u683C\uFF1B\u540E\u8D70\u6A2A\u3001\u7AD6\u3001\u659C\u4EFB\u610F\u683C\uFF1B\u8F66\u8D70\u6A2A\u7AD6\uFF1B\u8C61\u8D70\u659C\u7EBF\uFF1B\u9A6C\u8D70\u300C\u65E5\u300D\u5B57\uFF0C\u53EF\u4EE5\u8D8A\u8FC7\u68CB\u5B50\uFF1B\u5175\u5411\u524D\u8D70\u4E00\u683C\uFF0C\u7B2C\u4E00\u6B21\u53EF\u4EE5\u8D70\u4E24\u683C\uFF0C\u659C\u524D\u65B9\u5403\u5B50\u3002",
      "\u738B\u8F66\u6613\u4F4D\uFF1A\u738B\u548C\u8F66\u90FD\u6CA1\u52A8\u8FC7\u3001\u4E2D\u95F4\u6CA1\u6709\u68CB\u5B50\u3001\u738B\u4E0D\u5728\u88AB\u5C06\u519B\u4E2D\u4E14\u4E0D\u7ECF\u8FC7\u88AB\u653B\u51FB\u7684\u683C\u5B50\u65F6\uFF0C\u738B\u5411\u8F66\u7684\u65B9\u5411\u8D70\u4E24\u683C\uFF0C\u8F66\u8DF3\u5230\u738B\u7684\u53E6\u4E00\u4FA7\u3002",
      "\u5403\u8FC7\u8DEF\u5175\uFF1A\u5BF9\u65B9\u7684\u5175\u4E00\u6B21\u8D70\u4E24\u683C\u3001\u505C\u5728\u4F60\u7684\u5175\u65C1\u8FB9\u65F6\uFF0C\u4F60\u53EF\u4EE5\u5728\u4E0B\u4E00\u6B65\u659C\u8D70\u5230\u5B83\u8D8A\u8FC7\u7684\u683C\u5B50\u628A\u5B83\u5403\u6389\u3002",
      "\u5347\u53D8\uFF1A\u5175\u8D70\u5230\u5BF9\u65B9\u5E95\u7EBF\u65F6\u5FC5\u987B\u5347\u53D8\u4E3A\u540E\u3001\u8F66\u3001\u8C61\u6216\u9A6C\u3002",
      "\u5C06\u6B7B\u5BF9\u65B9\u7684\u738B\u83B7\u80DC\u3002\u6CA1\u6709\u5408\u6CD5\u8D70\u6CD5\u53C8\u6CA1\u88AB\u5C06\u519B\u662F\u903C\u548C\uFF08\u548C\u68CB\uFF09\uFF1B\u540C\u4E00\u5C40\u9762\u51FA\u73B0\u4E09\u6B21\u300150 \u56DE\u5408\u5185\u53CC\u65B9\u90FD\u6CA1\u6709\u5403\u5B50\u6216\u52A8\u5175\u3001\u6216\u53CC\u65B9\u90FD\u4E0D\u591F\u5B50\u529B\u5C06\u6B7B\u5BF9\u65B9\uFF0C\u4E5F\u5224\u548C\u3002",
      "\u548C\u7535\u8111\u4E0B\u65F6\u53EF\u4EE5\u6094\u68CB\uFF1B\u968F\u65F6\u53EF\u4EE5\u8BA4\u8F93\u3002"
    ],
    botDelayMs: [500, 900],
    turnTimeoutMs: 18e4
  },
  defaultOptions: { level: 2, side: "w" },
  optionFields: [
    {
      key: "level",
      label: "\u7535\u8111\u5F3A\u5EA6",
      type: "select",
      choices: [
        { value: 1, label: "\u5165\u95E8" },
        { value: 2, label: "\u666E\u901A" },
        { value: 3, label: "\u56F0\u96BE" }
      ]
    },
    {
      key: "side",
      label: "\u6267\u5B50",
      hint: "\u5355\u4EBA\u65F6\u662F\u4F60\u6267\u7684\u989C\u8272\uFF1B\u8054\u673A\u65F6\u6307 1 \u53F7\u4F4D",
      type: "select",
      choices: [
        { value: "w", label: "\u767D\u65B9\uFF08\u5148\u8D70\uFF09" },
        { value: "b", label: "\u9ED1\u65B9" },
        { value: "random", label: "\u968F\u673A" }
      ]
    }
  ],
  setup({ players, options, seed }) {
    const rng = new Rng(seed);
    const side = options.side === "b" ? "b" : options.side === "random" ? rng.next() < 0.5 ? "w" : "b" : "w";
    const st = {
      options: { level: [1, 2, 3].includes(options.level) ? options.level : 2, side: options.side },
      rng: rng.state,
      pieces: [],
      side: "w",
      castle: 15,
      ep: -1,
      half: 0,
      colors: side === "w" ? ["w", "b"] : ["b", "w"],
      bots: players.map((p) => p.isBot),
      moves: [],
      keys: [],
      phase: "play",
      result: null
    };
    reset(st);
    return st;
  },
  activeSeats: (st) => st.phase === "play" ? [seatOf(st, st.side)] : [],
  validate(st, seat, action) {
    if (st.phase !== "play") return "\u5BF9\u5C40\u5DF2\u7ED3\u675F";
    if (seat !== seatOf(st, st.side)) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
    switch (action.type) {
      case "resign":
        return null;
      case "undo":
        return canUndo(st, seat) ? null : "\u73B0\u5728\u4E0D\u80FD\u6094\u68CB";
      case "move": {
        const int = (x) => Number.isInteger(x) && x >= 0 && x < 64;
        if (!int(action.from) || !int(action.to)) return "\u65E0\u6548\u8D70\u6CD5";
        if (action.promo !== void 0 && !["q", "r", "b", "n"].includes(action.promo))
          return "\u65E0\u6548\u7684\u5347\u53D8";
        const b = toBoard(st);
        const ok = packOf(b, action);
        if (ok !== null) return null;
        const needPromo = b.legal().some((m) => mFrom(m) === action.from && mTo(m) === action.to && mPromo(m));
        return needPromo ? "\u8BF7\u9009\u62E9\u5347\u53D8\u7684\u68CB\u5B50" : "\u8FD9\u6837\u8D70\u4E0D\u5408\u6CD5";
      }
      default:
        return "\u672A\u77E5\u64CD\u4F5C";
    }
  },
  apply(prev, seat, action) {
    const st = clone(prev);
    if (action.type === "resign") {
      st.phase = "over";
      st.result = { winner: 1 - seat, reason: "resign" };
      return st;
    }
    if (action.type === "undo") {
      const mine = st.colors[seat];
      const moves = st.moves;
      let cut = moves.length;
      while (cut > 0 && moves[cut - 1].color !== mine) cut--;
      cut--;
      const keep = moves.slice(0, Math.max(0, cut));
      reset(st);
      for (const r of keep) play2(st, packOf(toBoard(st), r));
      return st;
    }
    play2(st, packOf(toBoard(st), action));
    return st;
  },
  view(st, seat) {
    const b = toBoard(st);
    const turn = seatOf(st, st.side);
    return {
      seat,
      options: st.options,
      pieces: st.pieces,
      side: st.side,
      castle: st.castle,
      ep: st.ep,
      half: st.half,
      colors: st.colors,
      turn,
      moves: st.moves,
      keys: st.keys,
      legal: st.phase === "play" ? legalOf(b) : [],
      check: b.inCheck() ? b.kingOf(b.side) : null,
      canUndo: seat !== null && seat === turn && canUndo(st, seat),
      phase: st.phase,
      result: st.result
    };
  },
  isOver: (st) => st.phase === "over",
  bot: chBot,
  aiPrompt: chAiPrompt
};

// src/games/spellstones/shared.ts
var SPELLS = [1, 2, 3, 4, 5, 6, 7, 8];
var SPELL_NAME = {
  1: "\u706B\u9F99",
  2: "\u6697\u9ED1\u5E7D\u7075",
  3: "\u751C\u871C\u7684\u68A6",
  4: "\u732B\u5934\u9E70",
  5: "\u95EA\u7535\u66B4\u98CE\u96E8",
  6: "\u66B4\u98CE\u96EA",
  7: "\u706B\u7403",
  8: "\u9B54\u6CD5\u836F\u6C34"
};
var SPELL_EFFECT = {
  1: "\u63B7\u4E00\u6B21\u9AB0\u5B50\uFF081\u20133\uFF09\uFF0C\u5176\u4ED6\u6240\u6709\u73A9\u5BB6\u5404\u5931\u53BB\u8BE5\u70B9\u6570\u7684\u751F\u547D\u3002\u558A\u9519\u65F6\u300C\u706B\u9F99\u53CD\u566C\u300D\uFF1A\u63B7\u9AB0\u6263\u8840\uFF0C\u518D\u52A0 1 \u70B9\u9B54\u6CD5\u53CD\u566C",
  2: "\u5176\u4ED6\u6240\u6709\u73A9\u5BB6\u5404\u5931\u53BB 1 \u70B9\u751F\u547D\uFF0C\u4F60\u56DE\u590D 1 \u70B9",
  3: "\u63B7\u4E00\u6B21\u9AB0\u5B50\uFF081\u20133\uFF09\uFF0C\u56DE\u590D\u8BE5\u70B9\u6570\u7684\u751F\u547D",
  4: "\u79C1\u4E0B\u67E5\u770B\u57CE\u5821\u91CC\u7684 1 \u5757\u732B\u5934\u9E70\u9B54\u6CD5\u77F3\uFF0C\u76D6\u5728\u81EA\u5DF1\u9762\u524D\uFF1B\u672C\u8F6E\u7ED3\u675F\u65F6\u5B58\u6D3B\uFF0C\u6BCF\u5757\u989D\u5916\u524D\u8FDB 1 \u5C42",
  5: "\u5DE6\u624B\u8FB9\u548C\u53F3\u624B\u8FB9\u7684\u73A9\u5BB6\u5404\u5931\u53BB 1 \u70B9\u751F\u547D\uFF08\u4E24\u4EBA\u5C40\u5BF9\u624B\u5931\u53BB 1 \u70B9\uFF09",
  6: "\u5DE6\u624B\u8FB9\u7684\u73A9\u5BB6\u5931\u53BB 1 \u70B9\u751F\u547D",
  7: "\u53F3\u624B\u8FB9\u7684\u73A9\u5BB6\u5931\u53BB 1 \u70B9\u751F\u547D",
  8: "\u56DE\u590D 1 \u70B9\u751F\u547D"
};
var MAX_LIFE = 6;
var RACK_SIZE = 5;
var SECRET_COUNT = 4;
var MAX_CHAIN = 5;
var TARGET = 8;
var leftOf = (seat, n2) => (seat + 1) % n2;
var rightOf = (seat, n2) => (seat + n2 - 1) % n2;

// src/games/spellstones/odds.ts
var ALL = [1, 2, 3, 4, 5, 6, 7, 8];
function rackOdds(view, seat) {
  const seen = new Map(ALL.map((s) => [s, 0]));
  const add = (s) => seen.set(s, (seen.get(s) ?? 0) + 1);
  view.players.forEach((p, s) => {
    if (s !== seat) p.rack?.forEach((x) => add(x.spell));
  });
  view.players[seat]?.secrets?.forEach((x) => add(x.spell));
  view.board.forEach((x) => add(x.spell));
  view.removed.forEach((x) => add(x.spell));
  const r = view.players[seat]?.rackCount ?? 0;
  const excluded = new Set(view.excluded ?? []);
  const totalUnknown = ALL.reduce((sum, s) => sum + (excluded.has(s) ? 0 : s - (seen.get(s) ?? 0)), 0);
  return ALL.map((spell) => {
    const unknown = Math.max(0, spell - (seen.get(spell) ?? 0));
    let none = 1;
    for (let i = 0; i < r; i++) {
      const denom = totalUnknown - i;
      none *= denom > 0 ? Math.max(0, totalUnknown - unknown - i) / denom : 0;
    }
    const chance = r === 0 || unknown === 0 || excluded.has(spell) ? 0 : 1 - none;
    return { spell, total: spell, seen: seen.get(spell) ?? 0, unknown, chance };
  });
}

// src/games/spellstones/bot.ts
var KILL = 6;
var DEATH = 6;
var atLeast = (k) => k <= 1 ? 1 : k === 2 ? 2 / 3 : k === 3 ? 1 / 3 : 0;
function evaluateSpells(view, seat) {
  const n2 = view.players.length;
  const me = view.players[seat];
  const life = me.life;
  const opp = view.players.map((_, s) => s).filter((s) => s !== seat);
  const hit = (s, dmg) => dmg + (view.players[s].life <= dmg ? KILL : 0);
  const heal = (h) => Math.min(h, MAX_LIFE - life);
  const odds = rackOdds(view, seat);
  const lastStone = me.rackCount === 1;
  const finalStretch = view.poolCount === 0;
  return odds.map(({ spell, chance }) => {
    let gain = 0;
    switch (spell) {
      case 1:
        gain = opp.reduce((sum, s) => sum + 2 + atLeast(view.players[s].life) * KILL, 0);
        break;
      case 2:
        gain = opp.reduce((sum, s) => sum + hit(s, 1), 0) + heal(1);
        break;
      case 3:
        gain = (heal(1) + heal(2) + heal(3)) / 3 + 0.1;
        break;
      case 4:
        gain = view.secretCount > 0 ? 1.3 : 0.1;
        break;
      case 5:
        gain = n2 === 2 ? hit(leftOf(seat, n2), 1) : hit(leftOf(seat, n2), 1) + hit(rightOf(seat, n2), 1);
        break;
      case 6:
        gain = hit(leftOf(seat, n2), 1);
        break;
      case 7:
        gain = hit(rightOf(seat, n2), 1);
        break;
      case 8:
        gain = heal(1) > 0 ? 1 : 0.1;
        break;
    }
    gain += finalStretch ? lastStone ? KILL : 0.6 : 0.15;
    const cost = spell === 1 ? (Math.min(2, life) + Math.min(3, life) + Math.min(4, life)) / 3 + atLeast(life - 1) * DEATH : 1 + (life <= 1 ? DEATH : 0);
    return { spell, chance, gain, cost, ev: chance * gain - (1 - chance) * cost };
  });
}
function ssBot(view, seat, rng) {
  if (view.phase === "roundOver") return { type: "ready" };
  const options = evaluateSpells(view, seat).filter((o) => view.chainMin === null || o.spell >= view.chainMin).filter((o) => o.chance > 0).map((o) => ({ ...o, ev: o.ev + (rng.next() - 0.5) * 0.3 })).sort((a, b) => b.ev - a.ev);
  const best = options[0];
  const threshold = view.players[seat].life <= 2 ? 1.2 : 0.25;
  if (view.castThisTurn > 0 && (!best || best.ev < threshold)) return { type: "stop" };
  if (!best) {
    return { type: "cast", spell: view.chainMin ?? 8 };
  }
  return { type: "cast", spell: best.spell };
}

// src/games/spellstones/ai.ts
var stonesText = (spells) => spells.length ? spells.map((s) => `${s}\u53F7${SPELL_NAME[s]}`).join("\u3001") : "\uFF08\u65E0\uFF09";
function ssAiPrompt(view, seat, rng) {
  if (view.phase !== "play" || view.turn !== seat) return null;
  const n2 = view.players.length;
  const me = view.players[seat];
  const lines = [
    `\u9B54\u6CD5\u51FA\u5305\uFF1A\u4F60\u770B\u5F97\u89C1\u6240\u6709\u5BF9\u624B\u9762\u524D\u7684\u9B54\u6CD5\u77F3\uFF0C\u5374\u770B\u4E0D\u5230\u81EA\u5DF1\u9762\u524D\u7684 ${me.rackCount} \u5757\u3002\u558A\u51FA\u4E00\u4E2A\u5492\u8BED\uFF0C\u9762\u524D\u6709\u5C31\u65BD\u653E\u6210\u529F\uFF0C\u6CA1\u6709\u5C31\u300C\u51FA\u5305\u300D\u6263 1 \u70B9\u8840\u5E76\u7ED3\u675F\u56DE\u5408\uFF08\u558A\u706B\u9F99\u51FA\u5305\u8FD8\u8981\u63B7\u9AB0\u6263\u8840\uFF09\u3002\u6210\u529F\u540E\u53EF\u4EE5\u7EE7\u7EED\u558A\u540C\u53F7\u6216\u66F4\u5927\u7684\u5492\u8BED\uFF0C\u6BCF\u56DE\u5408\u6700\u591A ${MAX_CHAIN} \u6B21\u3002`,
    "\u5492\u8BED\u4E00\u89C8\uFF1A" + SPELLS.map((s) => `${s}\u53F7${SPELL_NAME[s]}\uFF08\u5171 ${s} \u5757\uFF09\uFF1A${SPELL_EFFECT[s]}`).join("\uFF1B"),
    `\u4F60\uFF1A\u751F\u547D ${me.life}/6\uFF0C\u5728\u7B2C ${me.score} \u5C42${me.secrets?.length ? `\uFF0C\u732B\u5934\u9E70\u9B54\u6CD5\u77F3 ${me.secrets.length} \u5757` : ""}\u3002\u6700\u5148\u5230\u7B2C ${TARGET} \u5C42\u7684\u4EBA\u83B7\u80DC\u3002\u51FB\u5012\u522B\u4EBA\u4E0A 3 \u5C42\u3001\u5176\u4ED6\u5E78\u5B58\u8005\u4E0A 1 \u5C42\uFF1B\u724C\u5E93\u7528\u5B8C\u540E\u6253\u7A7A\u9762\u524D\u7684\u77F3\u5934\u4E0A 3 \u5C42\u3002`
  ];
  for (let d = 1; d < n2; d++) {
    const s = (seat + d) % n2;
    const p = view.players[s];
    const where = n2 === 2 ? "\u5BF9\u624B" : d === 1 ? "\u5DE6\u624B\u8FB9\uFF08\u4E0B\u4E00\u4F4D\u884C\u52A8\uFF09" : d === n2 - 1 ? "\u53F3\u624B\u8FB9\uFF08\u4E0A\u4E00\u4F4D\u884C\u52A8\uFF09" : seatName(seat, s, n2);
    lines.push(
      `${where}\uFF1A\u751F\u547D ${p.life}/6\uFF0C\u7B2C ${p.score} \u5C42\uFF0C\u9762\u524D\u7684\u77F3\u5934\uFF1A${stonesText((p.rack ?? []).map((x) => x.spell))}`
    );
  }
  lines.push(`\u56FE\u7248\u4E0A\u5DF2\u65BD\u653E\uFF1A${stonesText(view.board.map((x) => x.spell).sort((a, b) => a - b))}`);
  if (view.removed.length) lines.push(`\u5F00\u5C40\u516C\u5F00\uFF1A${stonesText(view.removed.map((x) => x.spell))}`);
  lines.push(`\u724C\u5E93\u5269 ${view.poolCount} \u5757\uFF0C\u57CE\u5821\u91CC\u8FD8\u6709 ${view.secretCount} \u5757\u732B\u5934\u9E70\u9B54\u6CD5\u77F3\u3002`);
  if (view.chainMin !== null) {
    lines.push(
      `\u672C\u56DE\u5408\u4F60\u5DF2\u6210\u529F\u65BD\u653E ${view.castThisTurn} \u6B21\uFF0C\u63A5\u4E0B\u6765\u53EA\u80FD\u558A ${view.chainMin} \u53F7\u6216\u66F4\u5927\u7684\u5492\u8BED\uFF0C\u4E5F\u53EF\u4EE5\u7ED3\u675F\u56DE\u5408\u3002`
    );
  }
  const odds = rackOdds(view, seat);
  const options = [];
  for (const o of odds) {
    if (view.chainMin !== null && o.spell < view.chainMin) continue;
    if (o.unknown === 0) continue;
    options.push({
      label: `\u558A ${o.spell} \u53F7${SPELL_NAME[o.spell]}\uFF08\u63A8\u7B97\u4F60\u9762\u524D\u6709\u7684\u6982\u7387\u7EA6 ${Math.round(o.chance * 100)}%\uFF09`,
      action: { type: "cast", spell: o.spell }
    });
  }
  if (view.castThisTurn > 0)
    options.push({ label: "\u7ED3\u675F\u56DE\u5408\uFF08\u8865\u6EE1\u77F3\u5934\uFF09", action: { type: "stop" } });
  if (!options.length) return null;
  return { situation: lines.join("\n"), options: withRecommended(ssBot(view, seat, rng), options) };
}

// src/games/spellstones/index.ts
var isSpell = (x) => typeof x === "number" && SPELLS.includes(x);
function removedCount(players) {
  return players === 2 ? 12 : players === 3 ? 6 : 0;
}
function createStones() {
  const out = [];
  for (const s of SPELLS) for (let i = 0; i < s; i++) out.push({ id: out.length, spell: s });
  return out;
}
var byId = (a, b) => a.id - b.id;
function deal3(state) {
  const rng = new Rng(state.rng);
  const stones = rng.shuffle(createStones()).map((x, i) => ({ ...x, id: i }));
  state.rng = rng.state;
  const n2 = state.players.length;
  state.removed = stones.splice(0, removedCount(n2)).sort(byId);
  for (const p of state.players) {
    p.life = MAX_LIFE;
    p.rack = stones.splice(0, RACK_SIZE);
    p.secrets = [];
    p.excluded = [];
  }
  state.secret = stones.splice(0, SECRET_COUNT);
  state.pool = stones;
  state.board = [];
  state.events = [];
  state.phase = "play";
  state.turn = state.starter;
  state.chainMin = null;
  state.castThisTurn = 0;
  state.result = null;
  state.ready = state.players.map(() => false);
}
function pushEvent2(state, e) {
  state.events.push({ ...e, seq: ++state.eventSeq });
  if (state.events.length > 12) state.events.shift();
}
function roll(state) {
  const rng = new Rng(state.rng);
  const r = 1 + rng.int(3);
  state.rng = rng.state;
  return r;
}
function changeLife(state, seat, delta, out) {
  const p = state.players[seat];
  const next2 = Math.max(0, Math.min(MAX_LIFE, p.life + delta));
  const real = next2 - p.life;
  if (real === 0) return;
  p.life = next2;
  const hit = out.find((d) => d.seat === seat);
  if (hit) hit.delta += real;
  else out.push({ seat, delta: real });
}
function others2(state, seat) {
  return state.players.map((_, s) => s).filter((s) => s !== seat);
}
function applySpell(state, seat, spell) {
  const n2 = state.players.length;
  const deltas = [];
  let r;
  let secret;
  switch (spell) {
    case 1:
      r = roll(state);
      for (const s of others2(state, seat)) changeLife(state, s, -r, deltas);
      break;
    case 2:
      for (const s of others2(state, seat)) changeLife(state, s, -1, deltas);
      changeLife(state, seat, 1, deltas);
      break;
    case 3:
      r = roll(state);
      changeLife(state, seat, r, deltas);
      break;
    case 4: {
      const stone = state.secret.shift();
      secret = !!stone;
      if (stone) state.players[seat].secrets.push(stone);
      break;
    }
    case 5:
      if (n2 === 2) changeLife(state, leftOf(seat, n2), -1, deltas);
      else {
        changeLife(state, leftOf(seat, n2), -1, deltas);
        changeLife(state, rightOf(seat, n2), -1, deltas);
      }
      break;
    case 6:
      changeLife(state, leftOf(seat, n2), -1, deltas);
      break;
    case 7:
      changeLife(state, rightOf(seat, n2), -1, deltas);
      break;
    case 8:
      changeLife(state, seat, 1, deltas);
      break;
  }
  return { type: "cast", seat, spell, roll: r, deltas, secret };
}
function endRound2(state, reason, winner) {
  const n2 = state.players.length;
  const knocked = state.players.map((p, s) => p.life <= 0 ? s : -1).filter((s) => s >= 0);
  const points = state.players.map(() => 0);
  const secretPoints = state.players.map(() => 0);
  state.players.forEach((p, s) => {
    if (p.life <= 0) return;
    if (s === winner) points[s] += 3;
    else if (reason !== "empty") points[s] += 1;
    secretPoints[s] = p.secrets.length;
    points[s] += p.secrets.length;
  });
  state.players.forEach((p, s) => p.score += points[s]);
  const result = {
    round: state.round,
    reason,
    winner,
    knocked,
    points,
    secretPoints
  };
  state.result = result;
  state.history.push(result);
  state.starter = (state.turn + 1) % n2;
  state.chainMin = null;
  state.castThisTurn = 0;
  const reached = state.players.map((p) => p.score >= TARGET);
  if (reached.some(Boolean)) {
    state.phase = "matchOver";
    const best = Math.max(...points.filter((_, s) => reached[s]));
    state.winners = state.players.map((_, s) => s).filter((s) => reached[s] && points[s] === best);
    const rank = (s) => (reached[s] ? 2 : 0) + (state.winners.includes(s) ? 1 : 0);
    state.ranking = state.players.map((_, s) => s).sort(
      (a, b) => rank(b) - rank(a) || (reached[a] ? points[b] - points[a] : 0) || state.players[b].score - state.players[a].score || points[b] - points[a] || state.players[b].life - state.players[a].life
    );
  } else {
    state.phase = "roundOver";
  }
  state.ready = state.players.map(() => false);
}
function endTurn(state) {
  const seat = state.turn;
  const p = state.players[seat];
  if (p.rack.length === 0 && state.pool.length === 0) {
    endRound2(state, "empty", seat);
    return;
  }
  const drew = Math.min(RACK_SIZE - p.rack.length, state.pool.length);
  if (drew > 0) p.excluded = [];
  p.rack.push(...state.pool.splice(0, drew));
  pushEvent2(state, { type: "end", seat, drew });
  state.turn = (seat + 1) % state.players.length;
  state.chainMin = null;
  state.castThisTurn = 0;
}
var spellstones = {
  meta: {
    id: "spellstones",
    category: "board",
    name: "\u9B54\u6CD5\u51FA\u5305",
    nameEn: "Spell Slip",
    tagline: "\u770B\u5F97\u89C1\u522B\u4EBA\u7684\u9B54\u6CD5\u77F3\uFF0C\u731C\u4E0D\u5230\u81EA\u5DF1\u7684",
    minPlayers: 2,
    maxPlayers: 5,
    defaultPlayers: 4,
    rules: [
      "\u5171 36 \u5757\u9B54\u6CD5\u77F3\uFF1A1 \u53F7\u5492\u8BED 1 \u5757\u30012 \u53F7 2 \u5757\u2026\u20268 \u53F7 8 \u5757\u3002\u53F7\u7801\u8D8A\u5C0F\u8D8A\u7A00\u6709\u3001\u5A01\u529B\u8D8A\u5927\u3002\u6BCF\u4EBA 6 \u70B9\u751F\u547D\u3002",
      "\u6BCF\u4EBA\u9762\u524D 5 \u5757\u77F3\u5934\u6B63\u9762\u671D\u5916\u7ACB\u7740\uFF1A\u4F60\u80FD\u770B\u5230\u6240\u6709\u5BF9\u624B\u7684\u77F3\u5934\uFF0C\u5374\u770B\u4E0D\u5230\u81EA\u5DF1\u7684\u3002\u57CE\u5821\u91CC\u653E\u7740 4 \u5757\u5907\u7528\u7684\u732B\u5934\u9E70\u9B54\u6CD5\u77F3\u3002",
      "\u8F6E\u5230\u4F60\u65F6\u558A\u51FA\u4E00\u4E2A\u5492\u8BED\uFF1A\u9762\u524D\u6709\u8FD9\u5757\u77F3\u5934\u5C31\u65BD\u653E\u6210\u529F\uFF0C\u77F3\u5934\u6446\u5230\u56FE\u7248\u4E0A\u5BF9\u5E94\u7684\u4E00\u884C\uFF1B\u6CA1\u6709\u5C31\u300C\u51FA\u5305\u300D\u2014\u2014\u5931\u53BB 1 \u70B9\u751F\u547D\uFF0C\u56DE\u5408\u7ED3\u675F\u3002\u558A\u706B\u9F99\u51FA\u5305\u4F1A\u906D\u5230\u706B\u9F99\u53CD\u566C\uFF1A\u63B7\u9AB0\u6263\u8840\uFF0C\u518D\u52A0 1 \u70B9\u3002",
      "\u65BD\u653E\u6210\u529F\u540E\u53EF\u4EE5\u7ED3\u675F\u56DE\u5408\uFF0C\u4E5F\u53EF\u4EE5\u7EE7\u7EED\u558A\uFF1B\u7EE7\u7EED\u65F6\u53F7\u7801\u5FC5\u987B\u5927\u4E8E\u6216\u7B49\u4E8E\u521A\u624D\u7684\u5492\u8BED\uFF0C\u6BCF\u56DE\u5408\u6700\u591A\u8FDE\u7EED\u65BD\u653E 5 \u6B21\u3002\u56DE\u5408\u7ED3\u675F\u65F6\u4ECE\u724C\u5E93\u8865\u6EE1 5 \u5757\uFF0C\u724C\u5E93\u7528\u5B8C\u5C31\u4E0D\u518D\u8865\u3002",
      "\u5492\u8BED\uFF1A\u2460\u706B\u9F99 \u63B7\u9AB0\uFF0C\u5176\u4ED6\u4EBA\u5404\u6263\u70B9\u6570 \u2461\u6697\u9ED1\u5E7D\u7075 \u5176\u4ED6\u4EBA\u5404\u6263 1\u3001\u81EA\u5DF1\u56DE 1 \u2462\u751C\u871C\u7684\u68A6 \u63B7\u9AB0\u56DE\u8840 \u2463\u732B\u5934\u9E70 \u62FF 1 \u5757\u732B\u5934\u9E70\u9B54\u6CD5\u77F3 \u2464\u95EA\u7535\u66B4\u98CE\u96E8 \u5DE6\u53F3\u624B\u8FB9\u5404\u6263 1 \u2465\u66B4\u98CE\u96EA \u5DE6\u624B\u8FB9\u6263 1 \u2466\u706B\u7403 \u53F3\u624B\u8FB9\u6263 1 \u2467\u9B54\u6CD5\u836F\u6C34 \u56DE 1\u3002\u751F\u547D\u4E0A\u9650 6\uFF0C\u9AB0\u5B50\u4E3A 1\u20133 \u70B9\u3002",
      "\u672C\u8F6E\u7ED3\u675F\uFF1A\u6709\u4EBA\u751F\u547D\u5F52\u96F6\u65F6\uFF0C\u51FB\u6740\u8005\u4E0A 3 \u5C42\uFF0C\u5176\u4ED6\u5E78\u5B58\u8005\u5404\u4E0A 1 \u5C42\uFF1B\u558A\u9519\u628A\u81EA\u5DF1\u53CD\u566C\u5012\u4E0B\u65F6\uFF0C\u5176\u4F59\u6240\u6709\u4EBA\u5404\u4E0A 1 \u5C42\uFF1B\u724C\u5E93\u7528\u5B8C\u540E\u6700\u5148\u6253\u7A7A\u9762\u524D\u77F3\u5934\u7684\u73A9\u5BB6\u4E0A 3 \u5C42\uFF0C\u5176\u4ED6\u4EBA\u4E0D\u52A8\u3002\u5E78\u5B58\u8005\u6BCF\u5757\u732B\u5934\u9E70\u9B54\u6CD5\u77F3\u518D\u4E0A 1 \u5C42\u3002",
      "2 \u4EBA\u5C40\u5F00\u5C40\u516C\u5F00 12 \u5757\u30013 \u4EBA\u5C40\u516C\u5F00 6 \u5757\u653E\u5230\u56FE\u7248\u4E0A\u3002\u6700\u5148\u5230\u8FBE\u7B2C 8 \u5C42\u7684\u73A9\u5BB6\u83B7\u80DC\uFF1B\u591A\u4EBA\u540C\u65F6\u5230\u8FBE\u65F6\uFF0C\u672C\u8F6E\u524D\u8FDB\u5C42\u6570\u591A\u7684\u83B7\u80DC\uFF0C\u4ECD\u7136\u76F8\u540C\u5219\u5171\u540C\u83B7\u80DC\u3002"
    ],
    botDelayMs: [800, 1400]
  },
  defaultOptions: {},
  optionFields: [],
  setup({ players, seed }) {
    const n2 = players.length;
    const state = {
      options: {},
      rng: seed,
      round: 1,
      phase: "play",
      players: players.map(() => ({ life: MAX_LIFE, rack: [], secrets: [], score: 0 })),
      pool: [],
      secret: [],
      board: [],
      removed: [],
      turn: 0,
      chainMin: null,
      castThisTurn: 0,
      starter: new Rng(seed ^ 24301).int(n2),
      events: [],
      eventSeq: 0,
      result: null,
      history: [],
      ready: players.map(() => false),
      ranking: null,
      winners: null
    };
    deal3(state);
    return state;
  },
  activeSeats(state) {
    if (state.phase === "play") return [state.turn];
    if (state.phase === "roundOver")
      return state.players.map((_, s) => s).filter((s) => !state.ready[s]);
    return [];
  },
  validate(state, seat, action) {
    switch (action.type) {
      case "cast":
        if (state.phase !== "play") return "\u73B0\u5728\u4E0D\u80FD\u65BD\u6CD5";
        if (!isSpell(action.spell)) return "\u8BF7\u9009\u62E9\u4E00\u4E2A\u5492\u8BED";
        if (state.castThisTurn >= MAX_CHAIN) return `\u6BCF\u56DE\u5408\u6700\u591A\u8FDE\u7EED\u65BD\u653E ${MAX_CHAIN} \u6B21`;
        if (state.chainMin !== null && action.spell < state.chainMin)
          return `\u63A5\u4E0B\u6765\u53EA\u80FD\u558A ${state.chainMin} \u53F7\uFF08${SPELL_NAME[state.chainMin]}\uFF09\u6216\u66F4\u5927\u7684\u5492\u8BED`;
        return null;
      case "stop":
        if (state.phase !== "play") return "\u73B0\u5728\u4E0D\u80FD\u64CD\u4F5C";
        return state.castThisTurn > 0 ? null : "\u81F3\u5C11\u8981\u558A\u4E00\u4E2A\u5492\u8BED";
      case "ready":
        return state.phase === "roundOver" ? null : "\u672C\u8F6E\u5C1A\u672A\u7ED3\u675F";
      default:
        return "\u672A\u77E5\u64CD\u4F5C";
    }
  },
  apply(prev, seat, action) {
    const state = clone(prev);
    if (action.type === "ready") {
      state.ready[seat] = true;
      if (state.ready.every(Boolean)) {
        state.round++;
        deal3(state);
      }
      return state;
    }
    if (action.type === "stop") {
      endTurn(state);
      return state;
    }
    const spell = action.spell;
    const p = state.players[seat];
    const idx = p.rack.findIndex((s) => s.spell === spell);
    if (idx < 0) {
      if (!p.excluded.includes(spell)) p.excluded.push(spell);
      const r = spell === 1 ? roll(state) : void 0;
      const loss = Math.min(p.life, (r ?? 0) + 1);
      p.life -= loss;
      pushEvent2(state, { type: "fail", seat, spell, roll: r, loss });
      if (p.life <= 0) endRound2(state, "self", null);
      else endTurn(state);
      return state;
    }
    const [stone] = p.rack.splice(idx, 1);
    state.board.push(stone);
    state.chainMin = spell;
    state.castThisTurn++;
    pushEvent2(state, applySpell(state, seat, spell));
    if (state.players.some((x) => x.life <= 0)) {
      endRound2(state, "knockout", seat);
      return state;
    }
    if (p.rack.length === 0 || state.castThisTurn >= MAX_CHAIN) endTurn(state);
    return state;
  },
  view(state, seat) {
    const me = seat !== null ? state.players[seat] : null;
    const over = state.phase !== "play";
    return {
      seat,
      phase: state.phase,
      round: state.round,
      options: state.options,
      players: state.players.map((p, s) => ({
        life: p.life,
        score: p.score,
        rackCount: p.rack.length,
        // 看得到别人的石头；观战者什么都看不到（防止替玩家「报牌」），本轮结束后全部公开
        rack: over || seat !== null && s !== seat ? p.rack : null,
        secretCount: p.secrets.length,
        secrets: s === seat || over ? p.secrets : null
      })),
      myRack: me && !over ? me.rack.map((s) => s.id) : [],
      excluded: me && !over ? me.excluded : [],
      board: state.board,
      removed: state.removed,
      poolCount: state.pool.length,
      secretCount: state.secret.length,
      turn: state.phase === "play" ? state.turn : null,
      chainMin: state.chainMin,
      castThisTurn: state.castThisTurn,
      events: state.events,
      result: state.result,
      history: state.history,
      ready: state.ready,
      ranking: state.ranking,
      winners: state.winners
    };
  },
  isOver: (state) => state.phase === "matchOver",
  bot: ssBot,
  aiPrompt: ssAiPrompt
};

// src/core/types.ts
var SYSTEM_SEAT = -1;

// src/games/hexisle/geometry.ts
var HEX_AXIAL = (() => {
  const out = [];
  for (let r = -2; r <= 2; r++)
    for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) out.push({ q, r });
  return out;
})();
var SQ3 = Math.sqrt(3);
var HEX_CENTER = HEX_AXIAL.map(({ q, r }) => ({
  x: SQ3 * (q + r / 2),
  y: 1.5 * r
}));
var CORNER_ANGLES = [-30, 30, 90, 150, 210, 270].map((d) => d * Math.PI / 180);
var key = (p) => `${Math.round(p.x * 1e3)},${Math.round(p.y * 1e3)}`;
var built = (() => {
  const vertices = [];
  const index = /* @__PURE__ */ new Map();
  const hexVerts = HEX_CENTER.map(
    (c) => CORNER_ANGLES.map((a) => {
      const p = { x: c.x + Math.cos(a), y: c.y + Math.sin(a) };
      const k = key(p);
      let i = index.get(k);
      if (i === void 0) {
        i = vertices.length;
        index.set(k, i);
        vertices.push({ x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 });
      }
      return i;
    })
  );
  const edges = [];
  const edgeIndex = /* @__PURE__ */ new Map();
  const hexEdges = hexVerts.map(
    (vs) => vs.map((a, i) => {
      const b = vs[(i + 1) % 6];
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      let e = edgeIndex.get(k);
      if (e === void 0) {
        e = edges.length;
        edgeIndex.set(k, e);
        edges.push(a < b ? [a, b] : [b, a]);
      }
      return e;
    })
  );
  return { vertices, hexVerts, edges, hexEdges };
})();
var VERTICES = built.vertices;
var EDGES = built.edges;
var HEX_VERTS = built.hexVerts;
var HEX_EDGES = built.hexEdges;
var VERT_HEXES = VERTICES.map(
  (_, v) => HEX_VERTS.map((vs, h) => vs.includes(v) ? h : -1).filter((h) => h >= 0)
);
var VERT_EDGES = VERTICES.map(
  (_, v) => EDGES.map(([a, b], e) => a === v || b === v ? e : -1).filter((e) => e >= 0)
);
var VERT_NEIGHBORS = VERTICES.map(
  (_, v) => VERT_EDGES[v].map((e) => EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0])
);
var HEX_NEIGHBORS = HEX_EDGES.map(
  (es, h) => HEX_EDGES.map((other, j) => j !== h && other.some((e) => es.includes(e)) ? j : -1).filter(
    (j) => j >= 0
  )
);
var COAST_EDGES = (() => {
  const count = /* @__PURE__ */ new Map();
  for (const es of HEX_EDGES) for (const e of es) count.set(e, (count.get(e) ?? 0) + 1);
  const coast = [...count].filter(([, c]) => c === 1).map(([e]) => e);
  const angle = (e) => {
    const [a, b] = EDGES[e];
    const mx = (VERTICES[a].x + VERTICES[b].x) / 2;
    const my = (VERTICES[a].y + VERTICES[b].y) / 2;
    return Math.atan2(my, mx);
  };
  return coast.sort((a, b) => angle(a) - angle(b));
})();
var PORT_EDGES = [0, 3, 6, 10, 13, 16, 20, 23, 26].map(
  (i) => COAST_EDGES[i]
);

// src/games/hexisle/shared.ts
var RESOURCES = ["wood", "brick", "sheep", "wheat", "ore"];
var RES_NAME = {
  wood: "\u6728\u6750",
  brick: "\u7816\u5757",
  sheep: "\u7F8A\u6BDB",
  wheat: "\u5C0F\u9EA6",
  ore: "\u77FF\u77F3"
};
var TERRAIN_NAME = {
  wood: "\u68EE\u6797",
  brick: "\u4E18\u9675",
  sheep: "\u7267\u573A",
  wheat: "\u9EA6\u7530",
  ore: "\u5C71\u8109",
  desert: "\u6C99\u6F20"
};
var emptyRes = () => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
var resTotal = (m) => RESOURCES.reduce((a, r) => a + m[r], 0);
var COST = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  dev: { sheep: 1, wheat: 1, ore: 1 }
};
var PIECES = { road: 15, settlement: 5, city: 4 };
var BANK_SIZE = 19;
var MAX_HAND_SAFE = 7;
var DEV_DECK = {
  knight: 14,
  vp: 5,
  road: 2,
  plenty: 2,
  monopoly: 2
};
var DEV_NAME = {
  knight: "\u9A91\u58EB",
  vp: "\u5206\u6570\u5361",
  road: "\u9053\u8DEF\u5EFA\u8BBE",
  plenty: "\u4E30\u6536\u4E4B\u5E74",
  monopoly: "\u5784\u65AD"
};
var PIPS = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1
};
var MAX_OFFERS = 3;

// src/games/hexisle/rules.ts
var TERRAINS = [
  ...Array(4).fill("wood"),
  ...Array(4).fill("sheep"),
  ...Array(4).fill("wheat"),
  ...Array(3).fill("brick"),
  ...Array(3).fill("ore"),
  "desert"
];
var NUMBERS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
var PORT_KINDS = [
  "any",
  "any",
  "any",
  "any",
  "wood",
  "brick",
  "sheep",
  "wheat",
  "ore"
];
function makeBoard(rng) {
  const terrains = rng.shuffle([...TERRAINS]);
  let hexes = [];
  for (let tries = 0; tries < 500; tries++) {
    const nums = rng.shuffle([...NUMBERS]);
    let i = 0;
    hexes = terrains.map((t) => ({ terrain: t, num: t === "desert" ? null : nums[i++] }));
    const hot = (h) => hexes[h].num === 6 || hexes[h].num === 8;
    const ok = hexes.every((_, h) => !hot(h) || HEX_NEIGHBORS[h].every((j) => !hot(j)));
    if (ok) break;
  }
  const kinds = rng.shuffle([...PORT_KINDS]);
  const ports = PORT_EDGES.map((edge, i) => ({ edge, kind: kinds[i] }));
  return { hexes, ports, robber: hexes.findIndex((h) => h.terrain === "desert") };
}
var canPay = (hand, cost) => RESOURCES.every((r) => hand[r] >= (cost[r] ?? 0));
function pay(hand, bank, cost) {
  for (const r of RESOURCES) {
    const n2 = cost[r] ?? 0;
    hand[r] -= n2;
    bank[r] += n2;
  }
}
function isResMap(x) {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const m = x;
  return RESOURCES.every(
    (r) => Number.isInteger(m[r]) && m[r] >= 0 && m[r] <= 19
  );
}
var vertexFree = (st, v) => !st.buildings[v] && VERT_NEIGHBORS[v].every((n2) => !st.buildings[n2]);
var touchesOwnRoad = (st, v, seat) => VERT_EDGES[v].some((e) => st.roads[e] === seat);
function roadOk(st, e, seat) {
  if (st.roads[e] !== null) return false;
  return EDGES[e].some((v) => {
    const b = st.buildings[v];
    if (b) return b.owner === seat;
    return VERT_EDGES[v].some((x) => x !== e && st.roads[x] === seat);
  });
}
function settlementSpots(st, seat, setup) {
  return VERTICES.map((_, v) => v).filter(
    (v) => vertexFree(st, v) && (setup || touchesOwnRoad(st, v, seat))
  );
}
function roadSpots(st, seat) {
  if (st.phase === "setup") {
    const v = st.setupVertex;
    return v === null ? [] : VERT_EDGES[v].filter((e) => st.roads[e] === null);
  }
  return EDGES.map((_, e) => e).filter((e) => roadOk(st, e, seat));
}
function citySpots(st, seat) {
  return st.buildings.map((b, v) => b && b.owner === seat && !b.city ? v : -1).filter((v) => v >= 0);
}
function canAfford(st, seat, what) {
  const p = st.players[seat];
  if (what === "road" && p.roads >= PIECES.road) return false;
  if (what === "settlement" && p.settlements >= PIECES.settlement) return false;
  if (what === "city" && p.cities >= PIECES.city) return false;
  if (what === "dev" && st.devDeck.length === 0) return false;
  return canPay(p.hand, COST[what]);
}
function longestRoadOf(st, seat) {
  const mine = EDGES.map((_, e) => e).filter((e) => st.roads[e] === seat);
  if (!mine.length) return 0;
  let best = 0;
  const used = /* @__PURE__ */ new Set();
  const blocked = (v) => {
    const b = st.buildings[v];
    return !!b && b.owner !== seat;
  };
  const walk = (v, len) => {
    best = Math.max(best, len);
    if (blocked(v)) return;
    for (const e of VERT_EDGES[v]) {
      if (st.roads[e] !== seat || used.has(e)) continue;
      used.add(e);
      const [a, b] = EDGES[e];
      walk(a === v ? b : a, len + 1);
      used.delete(e);
    }
  };
  for (const e of mine) {
    for (const start of EDGES[e]) {
      used.clear();
      used.add(e);
      const [a, b] = EDGES[e];
      walk(a === start ? b : a, 1);
    }
  }
  return best;
}
function publicVp(st, seat) {
  const p = st.players[seat];
  return p.settlements + p.cities * 2 + (st.longestRoad === seat ? 2 : 0) + (st.largestArmy === seat ? 2 : 0);
}
function totalVp(st, seat) {
  return publicVp(st, seat) + st.players[seat].devs.filter((d) => d.kind === "vp").length;
}
function tradeRates(st, seat) {
  const rates = { wood: 4, brick: 4, sheep: 4, wheat: 4, ore: 4 };
  for (const port of st.ports) {
    const owned = EDGES[port.edge].some((v) => st.buildings[v]?.owner === seat);
    if (!owned) continue;
    if (port.kind === "any") for (const r of RESOURCES) rates[r] = Math.min(rates[r], 3);
    else rates[port.kind] = 2;
  }
  return rates;
}
function robberVictims(st, hex, seat) {
  const out = /* @__PURE__ */ new Set();
  for (const v of HEX_VERTS[hex]) {
    const b = st.buildings[v];
    if (b && b.owner !== seat && RESOURCES.some((r) => st.players[b.owner].hand[r] > 0))
      out.add(b.owner);
  }
  return [...out];
}
function production(st, roll3) {
  const want = st.players.map(() => emptyRes());
  st.hexes.forEach((h, i) => {
    if (h.num !== roll3 || i === st.robber || h.terrain === "desert") return;
    for (const v of HEX_VERTS[i]) {
      const b = st.buildings[v];
      if (b) want[b.owner][h.terrain] += b.city ? 2 : 1;
    }
  });
  const blocked = [];
  for (const r of RESOURCES) {
    const total2 = want.reduce((a, m) => a + m[r], 0);
    if (total2 <= st.bank[r]) continue;
    const takers = want.filter((m) => m[r] > 0);
    if (takers.length === 1) takers[0][r] = st.bank[r];
    else {
      for (const m of want) m[r] = 0;
      blocked.push(r);
    }
  }
  return { gains: want, blocked };
}
function startingGains(st, v) {
  const m = emptyRes();
  for (const h of VERT_HEXES[v]) {
    const t = st.hexes[h].terrain;
    if (t !== "desert") m[t]++;
  }
  return m;
}
function randomCard(hand, rng) {
  const pool = RESOURCES.flatMap((r) => Array(hand[r]).fill(r));
  return pool.length ? rng.pick(pool) : null;
}

// src/games/hexisle/bot.ts
var WEIGHT = { wood: 1.1, brick: 1.1, sheep: 0.85, wheat: 1.05, ore: 1 };
function production2(view, seat) {
  const m = emptyRes();
  view.buildings.forEach((b, v) => {
    if (!b || b.owner !== seat) return;
    for (const h of VERT_HEXES[v]) {
      const hex = view.hexes[h];
      if (hex.terrain !== "desert" && hex.num) m[hex.terrain] += PIPS[hex.num] * (b.city ? 2 : 1);
    }
  });
  return m;
}
function vertexScore(view, v, seat) {
  const have = production2(view, seat);
  let s = 0;
  const kinds = /* @__PURE__ */ new Set();
  for (const h of VERT_HEXES[v]) {
    const hex = view.hexes[h];
    if (hex.terrain === "desert" || !hex.num) continue;
    s += PIPS[hex.num] * WEIGHT[hex.terrain];
    kinds.add(hex.terrain);
    if (have[hex.terrain] === 0) s += 2;
  }
  s += kinds.size * 0.8;
  for (const port of view.ports) {
    if (!EDGES[port.edge].includes(v)) continue;
    if (port.kind === "any") s += 1.2;
    else s += have[port.kind] + (kinds.has(port.kind) ? 4 : 0) >= 6 ? 2.5 : 0.6;
  }
  return s;
}
var deficit = (hand, cost) => RESOURCES.reduce((a, r) => a + Math.max(0, (cost[r] ?? 0) - hand[r]), 0);
function edgeProspect(view, e, from, seat) {
  const far = EDGES[e][0] === from ? EDGES[e][1] : EDGES[e][0];
  let best = vertexFree(view, far) ? vertexScore(view, far, seat) : 0;
  for (const w of VERT_NEIGHBORS[far]) {
    if (w === from) continue;
    if (vertexFree(view, w)) best = Math.max(best, vertexScore(view, w, seat) * 0.85);
  }
  return best;
}
function bestRoad(view, seat, rng) {
  const spots = roadSpots(view, seat);
  if (!spots.length) return null;
  let best = spots[0];
  let bestScore = -Infinity;
  for (const e of spots) {
    const [a, b] = EDGES[e];
    const from = view.buildings[a]?.owner === seat || VERT_EDGES[a].some((x) => x !== e && view.roads[x] === seat) ? a : b;
    const sc = edgeProspect(view, e, from, seat) + rng.next() * 0.5;
    if (sc > bestScore) {
      bestScore = sc;
      best = e;
    }
  }
  return best;
}
function bestOf(spots, score) {
  let best = null;
  let bestScore = -Infinity;
  for (const v of spots) {
    const s = score(v);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  return best;
}
function goal(view, seat) {
  const me = view.players[seat];
  const hand = me.hand;
  const prod = production2(view, seat);
  const options = [];
  if (me.cities < PIECES.city && citySpots(view, seat).length)
    options.push({
      b: "city",
      score: 3 + (prod.ore + prod.wheat >= 6 ? 1 : 0) - deficit(hand, COST.city)
    });
  const spots = me.settlements < PIECES.settlement ? settlementSpots(view, seat, false) : [];
  if (spots.length) options.push({ b: "settlement", score: 3.6 - deficit(hand, COST.settlement) });
  else if (me.roads < PIECES.road && me.settlements < PIECES.settlement && roadSpots(view, seat).length)
    options.push({ b: "road", score: 3.2 - deficit(hand, COST.road) });
  if (view.devLeft > 0) options.push({ b: "dev", score: 1.6 - deficit(hand, COST.dev) });
  if (!options.length) return "dev";
  return options.sort((x, y) => y.score - x.score)[0].b;
}
function surplus(hand, cost) {
  const m = emptyRes();
  for (const r of RESOURCES) m[r] = Math.max(0, hand[r] - (cost[r] ?? 0));
  return m;
}
function friendlyOk(view, hex) {
  if (!view.options.friendly) return true;
  for (const v of HEX_VERTS[hex]) {
    const b = view.buildings[v];
    if (b && b.owner !== view.turn && view.players[b.owner].vp <= 2) return false;
  }
  return true;
}
function robberAction(view, seat, rng) {
  const leader = (s) => 1 + view.players[s].vp / 3;
  let best = -1;
  let bestScore = -Infinity;
  view.hexes.forEach((hex, h) => {
    if (h === view.robber) return;
    let sc = rng.next() * 0.2;
    const pips = hex.num ? PIPS[hex.num] : 0;
    for (const v of HEX_VERTS[h]) {
      const b = view.buildings[v];
      if (!b) continue;
      if (b.owner === seat) sc -= 8 + pips * 2;
      else
        sc += pips * (b.city ? 2 : 1) * leader(b.owner) + (view.players[b.owner].cards > 0 ? 1 : 0);
    }
    if (sc > bestScore && friendlyOk(view, h)) {
      bestScore = sc;
      best = h;
    }
  });
  if (best < 0) best = view.hexes.findIndex((_, h) => h !== view.robber);
  const victims = /* @__PURE__ */ new Set();
  for (const v of HEX_VERTS[best]) {
    const b = view.buildings[v];
    if (b && b.owner !== seat && view.players[b.owner].cards > 0) victims.add(b.owner);
  }
  const list = [...victims].sort(
    (a, b) => view.players[b].vp - view.players[a].vp || view.players[b].cards - view.players[a].cards
  );
  return list.length ? { type: "robber", hex: best, victim: list[0] } : { type: "robber", hex: best };
}
function discardAction(view, seat) {
  const hand = { ...view.players[seat].hand };
  const keep = COST[goal(view, seat)];
  const out = emptyRes();
  for (let i = 0; i < view.discard[seat]; i++) {
    const r = [...RESOURCES].filter((x) => hand[x] > 0).sort(
      (a, b) => hand[b] - (keep[b] ?? 0) - (hand[a] - (keep[a] ?? 0)) || hand[b] - hand[a]
    )[0];
    hand[r]--;
    out[r]++;
  }
  return { type: "discard", cards: out };
}
function respondTrade(view, seat) {
  const t = view.trade;
  const hand = view.players[seat].hand;
  if (!canPay(hand, t.want)) return { type: "reject" };
  if (view.players[t.from].vp >= view.options.target - 2) return { type: "reject" };
  const cost = COST[goal(view, seat)];
  const after = { ...hand };
  for (const r of RESOURCES) after[r] += t.give[r] - t.want[r];
  const better = deficit(after, cost) < deficit(hand, cost);
  const fair = resTotal(t.give) >= resTotal(t.want);
  return better && fair ? { type: "accept" } : { type: "reject" };
}
function devAction(view, seat, beforeRoll) {
  if (view.devPlayed) return null;
  const me = view.players[seat];
  const ready = (k) => me.devs.some((d) => d.kind === k && d.bought < view.turnNo);
  const blocked = HEX_VERTS[view.robber].some((v) => view.buildings[v]?.owner === seat);
  if (ready("knight")) {
    const holder = view.largestArmy;
    const army = me.knights + 1 >= 3 && (holder === null || holder !== seat && me.knights + 1 > view.players[holder].knights);
    if (blocked || army) return { type: "dev", kind: "knight" };
  }
  if (beforeRoll) return null;
  const hand = me.hand;
  const cost = COST[goal(view, seat)];
  if (ready("plenty")) {
    const need = [];
    for (const r of RESOURCES) for (let i = hand[r]; i < (cost[r] ?? 0); i++) need.push(r);
    if (need.length >= 1 && need.length <= 2) {
      const res = [need[0], need[1] ?? need[0]];
      const m = emptyRes();
      for (const r of res) m[r]++;
      if (canPay(view.bank, m)) return { type: "dev", kind: "plenty", res };
    }
  }
  if (ready("monopoly")) {
    const others3 = view.players.reduce((a, p, s) => s === seat ? a : a + p.cards, 0);
    const want = RESOURCES.find((r) => (cost[r] ?? 0) > hand[r]);
    if (want && others3 >= 8) return { type: "dev", kind: "monopoly", res: [want] };
  }
  if (ready("road") && me.roads <= PIECES.road - 2 && settlementSpots(view, seat, false).length === 0)
    return { type: "dev", kind: "road" };
  return null;
}
function hiBot(view, seat, rng) {
  const me = view.players[seat];
  switch (view.phase) {
    case "setup": {
      if (view.setupVertex === null) {
        const spots = settlementSpots(view, seat, true);
        const v = bestOf(spots, (x) => vertexScore(view, x, seat) + rng.next() * 0.4);
        return { type: "settle", at: v };
      }
      const from = view.setupVertex;
      const e = bestOf(
        VERT_EDGES[from].filter((x) => view.roads[x] === null),
        (x) => edgeProspect(view, x, from, seat) + rng.next() * 0.3
      );
      return { type: "road", at: e };
    }
    case "discard":
      return discardAction(view, seat);
    case "robber":
      return robberAction(view, seat, rng);
    case "roll":
      return devAction(view, seat, true) ?? { type: "roll" };
    case "roadBuilding": {
      const e = bestRoad(view, seat, rng);
      return e === null ? { type: "end" } : { type: "road", at: e };
    }
    case "main": {
      if (view.trade) return respondTrade(view, seat);
      const hand = me.hand;
      const dev = devAction(view, seat, false);
      if (dev) return dev;
      if (me.cities < PIECES.city && canPay(hand, COST.city)) {
        const v = bestOf(citySpots(view, seat), (x) => vertexScore(view, x, seat));
        if (v !== null) return { type: "city", at: v };
      }
      const spots = me.settlements < PIECES.settlement ? settlementSpots(view, seat, false) : [];
      if (spots.length && canPay(hand, COST.settlement)) {
        return { type: "settle", at: bestOf(spots, (x) => vertexScore(view, x, seat)) };
      }
      const g = goal(view, seat);
      const roadUseful = !spots.length || view.longestRoad !== seat && me.roadLength >= 4;
      if (me.roads < PIECES.road && canPay(hand, COST.road) && roadUseful && g !== "city") {
        const e = bestRoad(view, seat, rng);
        if (e !== null) return { type: "road", at: e };
      }
      if (view.devLeft > 0 && canPay(hand, COST.dev) && (g === "dev" || resTotal(hand) >= 7))
        return { type: "buy" };
      const cost = COST[g];
      const missing = RESOURCES.filter((r) => (cost[r] ?? 0) > hand[r]);
      if (missing.length) {
        const rates = tradeRates(view, seat);
        const extra = surplus(hand, cost);
        const give = RESOURCES.filter((r) => extra[r] >= rates[r]).sort(
          (a, b) => extra[b] - extra[a]
        )[0];
        if (give && view.bank[missing[0]] > 0) return { type: "bank", give, get: missing[0] };
        if (view.offersThisTurn < 1 && deficit(hand, cost) <= 2) {
          const spare = RESOURCES.filter((r) => extra[r] > 0).sort(
            (a, b) => extra[b] - extra[a]
          )[0];
          if (spare) {
            const give2 = emptyRes();
            const want2 = emptyRes();
            give2[spare] = 1;
            want2[missing[0]] = 1;
            return { type: "offer", give: give2, want: want2 };
          }
        }
      }
      if (resTotal(hand) > 7 && me.roads < PIECES.road && canPay(hand, COST.road)) {
        const e = bestRoad(view, seat, rng);
        if (e !== null && roadOk(view, e, seat)) return { type: "road", at: e };
      }
      return { type: "end" };
    }
    default:
      return { type: "end" };
  }
}

// src/games/hexisle/ai.ts
var resText = (m) => m ? RESOURCES.filter((r) => m[r]).map((r) => `${RES_NAME[r]}\xD7${m[r]}`).join("\u3001") || "\uFF08\u65E0\uFF09" : "?";
function spotText(view, v) {
  return VERT_HEXES[v].map((h) => view.hexes[h]).map((h) => h.num ? `${TERRAIN_NAME[h.terrain]}${h.num}` : TERRAIN_NAME[h.terrain]).join("\u3001") || "\u6D77\u8FB9";
}
function hiAiPrompt(view, seat, rng) {
  if (view.phase === "discard" || view.phase === "over" || view.trade) return null;
  if (view.turn !== seat) return null;
  const me = view.players[seat];
  const lines = [
    `\u5361\u65E6\u5C9B\uFF08\u516D\u8FB9\u5F62\u62D3\u8352\uFF09\uFF1A\u7528\u8D44\u6E90\u4FEE\u8DEF\u3001\u5EFA\u6751\u5E84\uFF081 \u5206\uFF09\u3001\u5347\u7EA7\u57CE\u5E02\uFF082 \u5206\uFF09\u3001\u4E70\u53D1\u5C55\u5361\uFF1B\u6700\u957F\u9053\u8DEF\u4E0E\u6700\u5927\u519B\u961F\u5404 2 \u5206\uFF0C\u5148\u5230 ${view.options.target} \u5206\u83B7\u80DC\u3002\u6751\u5E84\u4E4B\u95F4\u81F3\u5C11\u9694\u4E24\u6BB5\u8DEF\u3002`,
    `\u4F60\uFF1A${me.vpTotal ?? me.vp} \u5206\uFF0C\u624B\u724C ${resText(me.hand)}\uFF0C\u53D1\u5C55\u5361 ${me.devs?.map((d) => DEV_NAME[d.kind]).join("\u3001") || "\u65E0"}\uFF0C\u9A91\u58EB ${me.knights}\uFF0C\u6700\u957F\u9053\u8DEF ${me.roadLength}\u3002`
  ];
  view.players.forEach((p, s) => {
    if (s !== seat)
      lines.push(
        `${s + 1} \u53F7\u73A9\u5BB6\uFF1A${p.vp} \u5206\uFF0C\u624B\u724C ${p.cards} \u5F20\uFF0C\u53D1\u5C55\u5361 ${p.devCount} \u5F20\uFF0C\u9A91\u58EB ${p.knights}\uFF0C\u6700\u957F\u9053\u8DEF ${p.roadLength}`
      );
  });
  const rates = tradeRates(view, seat);
  lines.push(`\u4F60\u7684\u5151\u6362\u6BD4\u4F8B\uFF1A${RESOURCES.map((r) => `${RES_NAME[r]} ${rates[r]}:1`).join("\uFF0C")}`);
  const options = [];
  const top = (spots, k) => [...spots].sort((a, b) => vertexScore(view, b, seat) - vertexScore(view, a, seat)).slice(0, k);
  switch (view.phase) {
    case "setup":
      if (view.setupVertex === null) {
        for (const v of top(settlementSpots(view, seat, true), 6))
          options.push({
            label: `\u628A\u6751\u5E84\u653E\u5728 ${spotText(view, v)} \u7684\u8DEF\u53E3`,
            action: { type: "settle", at: v }
          });
      } else {
        for (const e of roadSpots(view, seat)) {
          const far = EDGES[e][0] === view.setupVertex ? EDGES[e][1] : EDGES[e][0];
          options.push({
            label: `\u4FEE\u8DEF\u901A\u5F80 ${spotText(view, far)}`,
            action: { type: "road", at: e }
          });
        }
      }
      break;
    case "roll":
      options.push({ label: "\u63B7\u9AB0\u5B50", action: { type: "roll" } });
      if (!view.devPlayed && me.devs?.some((d) => d.kind === "knight" && d.bought < view.turnNo))
        options.push({ label: "\u5148\u6253\u51FA\u9A91\u58EB\uFF08\u79FB\u52A8\u5F3A\u76D7\uFF09", action: { type: "dev", kind: "knight" } });
      break;
    case "robber":
    case "roadBuilding":
      break;
    case "main": {
      const hand = me.hand;
      if (me.cities < PIECES.city && canPay(hand, COST.city))
        for (const v of top(citySpots(view, seat), 3))
          options.push({
            label: `\u628A ${spotText(view, v)} \u7684\u6751\u5E84\u5347\u7EA7\u4E3A\u57CE\u5E02`,
            action: { type: "city", at: v }
          });
      if (me.settlements < PIECES.settlement && canPay(hand, COST.settlement))
        for (const v of top(settlementSpots(view, seat, false), 3))
          options.push({
            label: `\u5728 ${spotText(view, v)} \u5EFA\u6751\u5E84`,
            action: { type: "settle", at: v }
          });
      if (view.devLeft > 0 && canPay(hand, COST.dev))
        options.push({ label: "\u4E70\u4E00\u5F20\u53D1\u5C55\u5361", action: { type: "buy" } });
      for (const give of RESOURCES) {
        if (hand[give] < rates[give]) continue;
        for (const get of RESOURCES)
          if (get !== give && view.bank[get] > 0)
            options.push({
              label: `\u7528 ${rates[give]} \u5F20${RES_NAME[give]}\u5411\u94F6\u884C\u6362 1 \u5F20${RES_NAME[get]}`,
              action: { type: "bank", give, get }
            });
      }
      options.push({ label: "\u7ED3\u675F\u56DE\u5408", action: { type: "end" } });
      break;
    }
  }
  if (!options.length) return null;
  const rec = hiBot(view, seat, rng);
  return { situation: lines.join("\n"), options: withRecommended(rec, options) };
}

// src/games/hexisle/index.ts
function pushEvent3(st, e) {
  st.events.push({ ...e, seq: ++st.eventSeq });
  if (st.events.length > 24) st.events.shift();
}
var n = (st) => st.players.length;
var TRADE_MS = 12e3;
var PLAYABLE = ["knight", "road", "plenty", "monopoly"];
function updateLongestRoad(st) {
  st.players.forEach((p, s) => p.roadLength = longestRoadOf(st, s));
  const lengths = st.players.map((p) => p.roadLength);
  const max = Math.max(...lengths);
  const prev = st.longestRoad;
  let next2;
  if (max < 5) next2 = null;
  else if (prev !== null && lengths[prev] === max) next2 = prev;
  else {
    const top = lengths.map((l, s) => l === max ? s : -1).filter((s) => s >= 0);
    next2 = top.length === 1 ? top[0] : null;
  }
  if (next2 !== prev) {
    st.longestRoad = next2;
    pushEvent3(st, { type: "award", seat: next2, what: "road" });
  }
}
function updateArmy(st, seat) {
  const k = st.players[seat].knights;
  const holder = st.largestArmy;
  if (holder === seat || k < 3) return;
  if (holder === null || k > st.players[holder].knights) {
    st.largestArmy = seat;
    pushEvent3(st, { type: "award", seat, what: "army" });
  }
}
function checkWin(st) {
  if (st.phase === "over" || st.phase === "setup") return;
  if (totalVp(st, st.turn) < st.options.target) return;
  st.phase = "over";
  st.winner = st.turn;
  st.trade = null;
  st.ranking = st.players.map((_, s) => s).sort(
    (a, b) => (b === st.turn ? 1 : 0) - (a === st.turn ? 1 : 0) || totalVp(st, b) - totalVp(st, a)
  );
}
function roll2(st) {
  const rng = new Rng(st.rng);
  const d = [1 + rng.int(6), 1 + rng.int(6)];
  st.rng = rng.state;
  return d;
}
function playableDev(st, seat, kind) {
  return st.players[seat].devs.findIndex((d) => d.kind === kind && d.bought < st.turnNo);
}
function validateDev(st, seat, action) {
  if (!PLAYABLE.includes(action.kind)) return "\u6CA1\u6709\u8FD9\u79CD\u53D1\u5C55\u5361";
  if (st.devPlayed) return "\u6BCF\u56DE\u5408\u53EA\u80FD\u6253\u51FA\u4E00\u5F20\u53D1\u5C55\u5361";
  if (playableDev(st, seat, action.kind) < 0) return "\u6CA1\u6709\u53EF\u4EE5\u6253\u51FA\u7684\u8FD9\u5F20\u724C\uFF08\u521A\u4E70\u7684\u724C\u4E0B\u56DE\u5408\u624D\u80FD\u7528\uFF09";
  const res = action.res;
  if (action.kind === "plenty") {
    if (!Array.isArray(res) || res.length !== 2 || !res.every((r) => RESOURCES.includes(r)))
      return "\u8BF7\u9009\u62E9\u4E24\u5F20\u8D44\u6E90";
    const need = emptyRes();
    for (const r of res) need[r]++;
    if (!canPay(st.bank, need)) return "\u94F6\u884C\u91CC\u6CA1\u6709\u8FD9\u4E48\u591A";
  }
  if (action.kind === "monopoly") {
    if (!Array.isArray(res) || res.length !== 1 || !RESOURCES.includes(res[0]))
      return "\u8BF7\u9009\u62E9\u4E00\u79CD\u8D44\u6E90";
  }
  return null;
}
function applyDev(st, seat, action) {
  const p = st.players[seat];
  p.devs.splice(playableDev(st, seat, action.kind), 1);
  st.devPlayed = true;
  const back = st.phase === "roll" ? "roll" : "main";
  switch (action.kind) {
    case "knight":
      p.knights++;
      pushEvent3(st, { type: "dev", seat, kind: "knight" });
      updateArmy(st, seat);
      st.afterRobber = back;
      st.phase = "robber";
      break;
    case "road":
      pushEvent3(st, { type: "dev", seat, kind: "road" });
      st.freeRoads = Math.min(2, PIECES.road - p.roads);
      st.afterRoads = back;
      if (st.freeRoads > 0 && roadSpots(st, seat).length) st.phase = "roadBuilding";
      else st.freeRoads = 0;
      break;
    case "plenty":
      for (const r of action.res) {
        st.bank[r]--;
        p.hand[r]++;
      }
      pushEvent3(st, { type: "dev", seat, kind: "plenty", res: [...action.res] });
      break;
    case "monopoly": {
      const r = action.res[0];
      let taken = 0;
      st.players.forEach((q, s) => {
        if (s === seat) return;
        taken += q.hand[r];
        q.hand[r] = 0;
      });
      p.hand[r] += taken;
      pushEvent3(st, { type: "dev", seat, kind: "monopoly", res: [r], taken });
      break;
    }
  }
}
function startTurn(st, seat) {
  st.turn = seat;
  st.turnNo++;
  st.phase = "roll";
  st.dice = null;
  st.devPlayed = false;
  st.offersThisTurn = 0;
  st.trade = null;
  st.freeRoads = 0;
}
var hexisle = {
  meta: {
    id: "hexisle",
    category: "board",
    name: "\u5361\u65E6\u5C9B",
    nameEn: "Kadan Isle",
    tagline: "\u5F00\u57A6\u8352\u5C9B\uFF0C\u4FEE\u8DEF\u5EFA\u57CE\uFF0C\u5148\u5230 10 \u5206",
    minPlayers: 2,
    maxPlayers: 4,
    defaultPlayers: 4,
    rules: [
      "19 \u5757\u5730\u5F62\uFF1A\u68EE\u6797\u4EA7\u6728\u6750\u3001\u4E18\u9675\u4EA7\u7816\u5757\u3001\u7267\u573A\u4EA7\u7F8A\u6BDB\u3001\u9EA6\u7530\u4EA7\u5C0F\u9EA6\u3001\u5C71\u8109\u4EA7\u77FF\u77F3\uFF0C\u53E6\u6709\u4E00\u5757\u6C99\u6F20\uFF08\u5F3A\u76D7\u8D77\u70B9\uFF09\u3002\u5730\u5F62\u4E0A\u7684\u6570\u5B57\u662F\u63B7\u9AB0\u70B9\u6570\uFF0C6 \u548C 8 \u6700\u5E38\u51FA\u73B0\u3002",
      "\u5F00\u5C40\u6309\u86C7\u5F62\u987A\u5E8F\uFF081\u21924\uFF0C\u518D 4\u21921\uFF09\u5404\u653E 2 \u4E2A\u6751\u5E84\u548C 2 \u6761\u76F8\u8FDE\u7684\u9053\u8DEF\uFF1B\u7B2C\u4E8C\u4E2A\u6751\u5E84\u65C1\u7684\u5730\u5F62\u5404\u7ED9 1 \u5F20\u8D44\u6E90\u3002\u6751\u5E84\u4E4B\u95F4\u81F3\u5C11\u9694\u4E24\u6BB5\u8DEF\u3002",
      "\u8F6E\u5230\u4F60\u65F6\u5148\u63B7\u4E24\u9897\u9AB0\u5B50\uFF1A\u70B9\u6570\u5BF9\u5E94\u7684\u5730\u5F62\u7ED9\u65C1\u8FB9\u7684\u6751\u5E84 1 \u5F20\u3001\u57CE\u5E02 2 \u5F20\u8D44\u6E90\uFF0C\u5F3A\u76D7\u6240\u5728\u7684\u5730\u5757\u4E0D\u4EA7\u51FA\u3002",
      "\u63B7\u51FA 7\uFF1A\u624B\u724C\u8D85\u8FC7 7 \u5F20\u7684\u4EBA\u5F03\u6389\u4E00\u534A\uFF08\u5411\u4E0B\u53D6\u6574\uFF09\uFF0C\u63B7\u9AB0\u8005\u628A\u5F3A\u76D7\u79FB\u5230\u522B\u7684\u5730\u5757\uFF0C\u5E76\u4ECE\u90A3\u5757\u5730\u65C1\u7684\u4E00\u4F4D\u73A9\u5BB6\u624B\u91CC\u968F\u673A\u62BD\u4E00\u5F20\u724C\u3002",
      "\u5EFA\u9020\uFF1A\u9053\u8DEF = \u6728\u6750 + \u7816\u5757\uFF1B\u6751\u5E84 = \u6728\u6750 + \u7816\u5757 + \u7F8A\u6BDB + \u5C0F\u9EA6\uFF08\u8981\u8FDE\u7740\u81EA\u5DF1\u7684\u9053\u8DEF\uFF09\uFF1B\u57CE\u5E02 = 2 \u5C0F\u9EA6 + 3 \u77FF\u77F3\uFF08\u5347\u7EA7\u81EA\u5DF1\u7684\u6751\u5E84\uFF09\uFF1B\u53D1\u5C55\u5361 = \u7F8A\u6BDB + \u5C0F\u9EA6 + \u77FF\u77F3\u3002",
      "\u4EA4\u6613\uFF1A\u4EFB\u610F 4 \u5F20\u540C\u79CD\u8D44\u6E90\u6362\u94F6\u884C 1 \u5F20\uFF1B\u5728 3:1 \u6E2F\u53E3\u6216\u5BF9\u5E94\u8D44\u6E90\u7684 2:1 \u6E2F\u53E3\u6709\u6751\u5E84 / \u57CE\u5E02\uFF0C\u5151\u6362\u66F4\u4FBF\u5B9C\u3002\u4E5F\u53EF\u4EE5\u5411\u5176\u4ED6\u73A9\u5BB6\u53D1\u8D77\u4EA4\u6613\uFF0C\u6700\u5148\u63A5\u53D7\u7684\u4EBA\u6210\u4EA4\u3002",
      "\u53D1\u5C55\u5361\uFF1A\u9A91\u58EB\uFF08\u79FB\u52A8\u5F3A\u76D7\u5E76\u62BD\u724C\uFF09\u3001\u9053\u8DEF\u5EFA\u8BBE\uFF08\u514D\u8D39 2 \u6761\u8DEF\uFF09\u3001\u4E30\u6536\u4E4B\u5E74\uFF08\u62FF 2 \u5F20\u8D44\u6E90\uFF09\u3001\u5784\u65AD\uFF08\u62FF\u8D70\u6240\u6709\u4EBA\u7684\u67D0\u79CD\u8D44\u6E90\uFF09\u3001\u5206\u6570\u5361\uFF081 \u5206\uFF09\u3002\u6BCF\u56DE\u5408\u6700\u591A\u6253\u51FA\u4E00\u5F20\uFF0C\u521A\u4E70\u7684\u724C\u4E0B\u56DE\u5408\u624D\u80FD\u7528\u3002",
      "\u8BA1\u5206\uFF1A\u6751\u5E84 1 \u5206\u3001\u57CE\u5E02 2 \u5206\uFF1B\u6700\u957F\u8FDE\u7EED\u9053\u8DEF\uFF08\u81F3\u5C11 5 \u6BB5\uFF092 \u5206\uFF1B\u6700\u5927\u519B\u961F\uFF08\u81F3\u5C11 3 \u5F20\u9A91\u58EB\uFF092 \u5206\uFF1B\u5206\u6570\u5361\u5404 1 \u5206\u3002\u8F6E\u5230\u81EA\u5DF1\u65F6\u8FBE\u5230 10 \u5206\u5373\u83B7\u80DC\u3002"
    ],
    botDelayMs: [700, 1300]
  },
  defaultOptions: { target: 10, friendly: false },
  optionFields: [
    {
      key: "target",
      label: "\u83B7\u80DC\u5206\u6570",
      hint: "\u8F6E\u5230\u81EA\u5DF1\u65F6\u8FBE\u5230\u5373\u83B7\u80DC",
      type: "select",
      choices: [
        { value: 8, label: "8 \u5206" },
        { value: 10, label: "10 \u5206" },
        { value: 12, label: "12 \u5206" }
      ]
    },
    {
      key: "friendly",
      label: "\u53CB\u597D\u5F3A\u76D7",
      hint: "\u5F3A\u76D7\u4E0D\u80FD\u653E\u5230\u53EA\u6709 2 \u5206\u7684\u73A9\u5BB6\u65C1\u8FB9\uFF0C\u65B0\u624B\u66F4\u53CB\u597D",
      type: "toggle"
    }
  ],
  setup({ players, options, seed }) {
    const count = players.length;
    const rng = new Rng(seed);
    const board = makeBoard(rng);
    const devDeck = rng.shuffle(
      Object.keys(DEV_DECK).flatMap((k) => Array(DEV_DECK[k]).fill(k))
    );
    const first = rng.int(count);
    const order = Array.from({ length: count }, (_, i) => (first + i) % count);
    return {
      options: {
        target: [8, 10, 12].includes(options.target) ? options.target : 10,
        friendly: options.friendly === true
      },
      rng: rng.state,
      hexes: board.hexes,
      ports: board.ports,
      robber: board.robber,
      buildings: Array(54).fill(null),
      roads: Array(72).fill(null),
      players: players.map(() => ({
        hand: emptyRes(),
        devs: [],
        knights: 0,
        roads: 0,
        settlements: 0,
        cities: 0,
        roadLength: 0
      })),
      bank: {
        wood: BANK_SIZE,
        brick: BANK_SIZE,
        sheep: BANK_SIZE,
        wheat: BANK_SIZE,
        ore: BANK_SIZE
      },
      devDeck,
      phase: "setup",
      setupOrder: [...order, ...[...order].reverse()],
      setupStep: 0,
      setupVertex: null,
      turn: first,
      turnNo: 0,
      dice: null,
      discard: players.map(() => 0),
      afterRobber: "main",
      devPlayed: false,
      freeRoads: 0,
      afterRoads: "main",
      longestRoad: null,
      largestArmy: null,
      trade: null,
      offersThisTurn: 0,
      events: [],
      eventSeq: 0,
      winner: null,
      ranking: null
    };
  },
  activeSeats(st) {
    switch (st.phase) {
      case "setup":
        return [st.setupOrder[st.setupStep]];
      case "discard":
        return st.discard.map((d, s) => d > 0 ? s : -1).filter((s) => s >= 0);
      case "over":
        return [];
      case "main":
        return st.trade ? [...st.trade.waiting] : [st.turn];
      default:
        return [st.turn];
    }
  },
  autoAdvance(st) {
    return st.phase === "main" && st.trade ? { delayMs: TRADE_MS, action: { type: "cancel" } } : null;
  },
  validate(st, seat, action) {
    if (st.phase === "over") return "\u672C\u5C40\u5DF2\u7ED3\u675F";
    if (seat === SYSTEM_SEAT) return action.type === "cancel" && st.trade ? null : "\u65E0\u6548\u64CD\u4F5C";
    const p = st.players[seat];
    if (!p) return "\u65E0\u6548\u5EA7\u4F4D";
    const int = (x, max) => Number.isInteger(x) && x >= 0 && x < max;
    switch (st.phase) {
      case "setup":
        if (st.setupVertex === null) {
          if (action.type !== "settle") return "\u8BF7\u5148\u653E\u4E00\u4E2A\u6751\u5E84";
          return int(action.at, 54) && vertexFree(st, action.at) ? null : "\u8FD9\u91CC\u4E0D\u80FD\u5EFA\u6751\u5E84\uFF08\u6751\u5E84\u4E4B\u95F4\u81F3\u5C11\u9694\u4E24\u6BB5\u8DEF\uFF09";
        }
        if (action.type !== "road") return "\u8BF7\u5728\u6751\u5E84\u65C1\u4FEE\u4E00\u6761\u8DEF";
        return int(action.at, 72) && VERT_EDGES[st.setupVertex].includes(action.at) && st.roads[action.at] === null ? null : "\u9053\u8DEF\u8981\u8FDE\u7740\u521A\u653E\u7684\u6751\u5E84";
      case "discard": {
        if (action.type !== "discard") return "\u8BF7\u5148\u5F03\u724C";
        if (!isResMap(action.cards)) return "\u65E0\u6548\u64CD\u4F5C";
        if (resTotal(action.cards) !== st.discard[seat]) return `\u9700\u8981\u5F03\u6389 ${st.discard[seat]} \u5F20`;
        return canPay(p.hand, action.cards) ? null : "\u624B\u91CC\u6CA1\u6709\u8FD9\u4E9B\u724C";
      }
      case "robber": {
        if (seat !== st.turn) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
        if (action.type !== "robber") return "\u8BF7\u5148\u79FB\u52A8\u5F3A\u76D7";
        if (!int(action.hex, 19) || action.hex === st.robber) return "\u5F3A\u76D7\u8981\u79FB\u5230\u53E6\u4E00\u5757\u5730\u4E0A";
        if (st.options.friendly) {
          const weak = robberVictimsAll(st, action.hex).some((s) => publicVp(st, s) <= 2);
          if (weak && hasStrongSpot(st)) return "\u53CB\u597D\u5F3A\u76D7\uFF1A\u4E0D\u80FD\u653E\u5230\u53EA\u6709 2 \u5206\u7684\u73A9\u5BB6\u65C1\u8FB9";
        }
        const victims = robberVictims(st, action.hex, seat);
        if (victims.length) {
          if (!victims.includes(action.victim)) return "\u8BF7\u9009\u62E9\u8981\u62BD\u724C\u7684\u73A9\u5BB6";
        } else if (action.victim !== void 0) return "\u8FD9\u91CC\u6CA1\u6709\u53EF\u4EE5\u62BD\u724C\u7684\u4EBA";
        return null;
      }
      case "roll":
        if (seat !== st.turn) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
        if (action.type === "roll") return null;
        if (action.type === "dev") return validateDev(st, seat, action);
        return "\u8BF7\u5148\u63B7\u9AB0\u5B50";
      case "roadBuilding":
        if (seat !== st.turn) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
        if (action.type === "end") return null;
        if (action.type !== "road") return "\u8BF7\u5148\u4FEE\u5B8C\u514D\u8D39\u7684\u9053\u8DEF";
        return int(action.at, 72) && roadOk(st, action.at, seat) ? null : "\u8FD9\u91CC\u4E0D\u80FD\u4FEE\u8DEF";
      case "main": {
        const t = st.trade;
        if (t) {
          if (!t.waiting.includes(seat)) return "\u7B49\u5F85\u5176\u4ED6\u4EBA\u56DE\u5E94\u4EA4\u6613";
          if (action.type === "reject") return null;
          if (action.type === "accept") return canPay(p.hand, t.want) ? null : "\u4F60\u7684\u8D44\u6E90\u4E0D\u591F";
          return "\u8BF7\u56DE\u5E94\u4EA4\u6613";
        }
        if (seat !== st.turn) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
        switch (action.type) {
          case "settle":
            if (!canAfford(st, seat, "settlement")) return "\u8D44\u6E90\u4E0D\u591F\u6216\u6751\u5E84\u5DF2\u7ECF\u7528\u5B8C";
            return int(action.at, 54) && vertexFree(st, action.at) && touchesOwnRoad(st, action.at, seat) ? null : "\u8FD9\u91CC\u4E0D\u80FD\u5EFA\u6751\u5E84";
          case "road":
            if (!canAfford(st, seat, "road")) return "\u8D44\u6E90\u4E0D\u591F\u6216\u9053\u8DEF\u5DF2\u7ECF\u7528\u5B8C";
            return int(action.at, 72) && roadOk(st, action.at, seat) ? null : "\u8FD9\u91CC\u4E0D\u80FD\u4FEE\u8DEF";
          case "city":
            if (!canAfford(st, seat, "city")) return "\u8D44\u6E90\u4E0D\u591F\u6216\u57CE\u5E02\u5DF2\u7ECF\u7528\u5B8C";
            return int(action.at, 54) && citySpots(st, seat).includes(action.at) ? null : "\u53EA\u80FD\u5347\u7EA7\u81EA\u5DF1\u7684\u6751\u5E84";
          case "buy":
            return canAfford(st, seat, "dev") ? null : "\u8D44\u6E90\u4E0D\u591F\u6216\u53D1\u5C55\u5361\u5DF2\u7ECF\u5356\u5B8C";
          case "dev":
            return validateDev(st, seat, action);
          case "bank": {
            if (!RESOURCES.includes(action.give) || !RESOURCES.includes(action.get))
              return "\u65E0\u6548\u64CD\u4F5C";
            if (action.give === action.get) return "\u4E0D\u80FD\u6362\u540C\u4E00\u79CD\u8D44\u6E90";
            const rate = tradeRates(st, seat)[action.give];
            if (p.hand[action.give] < rate) return `\u9700\u8981 ${rate} \u5F20\u624D\u80FD\u6362`;
            return st.bank[action.get] > 0 ? null : "\u94F6\u884C\u6CA1\u6709\u8FD9\u79CD\u8D44\u6E90\u4E86";
          }
          case "offer": {
            if (!isResMap(action.give) || !isResMap(action.want)) return "\u65E0\u6548\u64CD\u4F5C";
            if (!resTotal(action.give) || !resTotal(action.want)) return "\u8981\u5199\u6E05\u695A\u7ED9\u4EC0\u4E48\u3001\u6362\u4EC0\u4E48";
            if (RESOURCES.some((r) => action.give[r] && action.want[r]))
              return "\u4E0D\u80FD\u7528\u540C\u4E00\u79CD\u8D44\u6E90\u6362\u81EA\u5DF1";
            if (st.offersThisTurn >= MAX_OFFERS) return `\u6BCF\u56DE\u5408\u6700\u591A\u53D1\u8D77 ${MAX_OFFERS} \u6B21\u4EA4\u6613`;
            return canPay(p.hand, action.give) ? null : "\u4F60\u7684\u8D44\u6E90\u4E0D\u591F";
          }
          case "end":
            return null;
          default:
            return "\u73B0\u5728\u4E0D\u80FD\u8FD9\u6837\u505A";
        }
      }
      default:
        return "\u73B0\u5728\u4E0D\u80FD\u8FD9\u6837\u505A";
    }
  },
  apply(prev, seat, action) {
    const st = clone(prev);
    const p = st.players[seat];
    switch (action.type) {
      case "settle": {
        st.buildings[action.at] = { owner: seat, city: false };
        p.settlements++;
        pushEvent3(st, { type: "place", seat, what: "settlement", at: action.at });
        if (st.phase === "setup") {
          st.setupVertex = action.at;
          if (st.setupStep >= n(st)) {
            const gains = startingGains(st, action.at);
            for (const r of RESOURCES) {
              p.hand[r] += gains[r];
              st.bank[r] -= gains[r];
            }
          }
        } else {
          pay(p.hand, st.bank, COST.settlement);
        }
        updateLongestRoad(st);
        break;
      }
      case "road": {
        st.roads[action.at] = seat;
        p.roads++;
        pushEvent3(st, { type: "place", seat, what: "road", at: action.at });
        if (st.phase === "setup") {
          st.setupVertex = null;
          st.setupStep++;
          if (st.setupStep >= st.setupOrder.length) startTurn(st, st.setupOrder[0]);
          else st.turn = st.setupOrder[st.setupStep];
        } else if (st.phase === "roadBuilding") {
          st.freeRoads--;
          if (st.freeRoads <= 0 || !roadSpots(st, seat).length) {
            st.freeRoads = 0;
            st.phase = st.afterRoads;
          }
        } else {
          pay(p.hand, st.bank, COST.road);
        }
        updateLongestRoad(st);
        break;
      }
      case "city":
        pay(p.hand, st.bank, COST.city);
        st.buildings[action.at] = { owner: seat, city: true };
        p.settlements--;
        p.cities++;
        pushEvent3(st, { type: "place", seat, what: "city", at: action.at });
        break;
      case "roll": {
        const dice = roll2(st);
        st.dice = dice;
        pushEvent3(st, { type: "roll", seat, dice });
        const sum = dice[0] + dice[1];
        if (sum === 7) {
          st.discard = st.players.map((q) => {
            const c = resTotal(q.hand);
            return c > MAX_HAND_SAFE ? Math.floor(c / 2) : 0;
          });
          st.afterRobber = "main";
          st.phase = st.discard.some((d) => d > 0) ? "discard" : "robber";
        } else {
          const { gains, blocked } = production(st, sum);
          gains.forEach((g, s) => {
            for (const r of RESOURCES) {
              st.players[s].hand[r] += g[r];
              st.bank[r] -= g[r];
            }
          });
          pushEvent3(st, { type: "produce", gains, blocked });
          st.phase = "main";
        }
        break;
      }
      case "discard":
        pay(p.hand, st.bank, action.cards);
        st.discard[seat] = 0;
        pushEvent3(st, { type: "discard", seat, cards: { ...action.cards } });
        if (st.discard.every((d) => d === 0)) st.phase = "robber";
        break;
      case "robber": {
        st.robber = action.hex;
        pushEvent3(st, { type: "robber", seat, hex: action.hex });
        if (action.victim !== void 0) {
          const victim = st.players[action.victim];
          const rng = new Rng(st.rng);
          const r = randomCard(victim.hand, rng);
          st.rng = rng.state;
          if (r) {
            victim.hand[r]--;
            p.hand[r]++;
          }
          pushEvent3(st, { type: "steal", seat, victim: action.victim, res: r ?? void 0 });
        }
        st.phase = st.afterRobber;
        break;
      }
      case "dev":
        applyDev(st, seat, action);
        break;
      case "buy": {
        pay(p.hand, st.bank, COST.dev);
        const kind = st.devDeck.pop();
        p.devs.push({ kind, bought: st.turnNo });
        pushEvent3(st, { type: "buy", seat, kind });
        break;
      }
      case "bank": {
        const rate = tradeRates(st, seat)[action.give];
        p.hand[action.give] -= rate;
        st.bank[action.give] += rate;
        st.bank[action.get]--;
        p.hand[action.get]++;
        pushEvent3(st, { type: "bank", seat, give: action.give, count: rate, get: action.get });
        break;
      }
      case "offer": {
        st.offersThisTurn++;
        pushEvent3(st, { type: "offer", seat, give: { ...action.give }, want: { ...action.want } });
        const waiting = st.players.map((q, s) => s !== seat && canPay(q.hand, action.want) ? s : -1).filter((s) => s >= 0);
        if (waiting.length) {
          st.trade = {
            from: seat,
            give: { ...action.give },
            want: { ...action.want },
            waiting,
            rejected: []
          };
        } else {
          pushEvent3(st, {
            type: "trade",
            seat,
            partner: null,
            give: action.give,
            want: action.want
          });
        }
        break;
      }
      case "accept": {
        const t = st.trade;
        const from = st.players[t.from];
        for (const r of RESOURCES) {
          from.hand[r] += t.want[r] - t.give[r];
          p.hand[r] += t.give[r] - t.want[r];
        }
        pushEvent3(st, { type: "trade", seat: t.from, partner: seat, give: t.give, want: t.want });
        st.trade = null;
        break;
      }
      case "reject": {
        const t = st.trade;
        t.waiting = t.waiting.filter((s) => s !== seat);
        t.rejected.push(seat);
        if (!t.waiting.length) {
          pushEvent3(st, { type: "trade", seat: t.from, partner: null, give: t.give, want: t.want });
          st.trade = null;
        }
        break;
      }
      case "cancel": {
        const t = st.trade;
        pushEvent3(st, { type: "trade", seat: t.from, partner: null, give: t.give, want: t.want });
        st.trade = null;
        break;
      }
      case "end":
        if (st.phase === "roadBuilding") {
          st.freeRoads = 0;
          st.phase = st.afterRoads;
          return st;
        }
        pushEvent3(st, { type: "end", seat });
        startTurn(st, (st.turn + 1) % n(st));
        return st;
    }
    checkWin(st);
    return st;
  },
  view(st, seat) {
    const over = st.phase === "over";
    return {
      seat,
      options: st.options,
      hexes: st.hexes,
      ports: st.ports,
      robber: st.robber,
      buildings: st.buildings,
      roads: st.roads,
      players: st.players.map((p, s) => {
        const mine = s === seat || over;
        return {
          hand: mine ? p.hand : null,
          cards: resTotal(p.hand),
          devs: mine ? p.devs : null,
          devCount: p.devs.length,
          knights: p.knights,
          roads: p.roads,
          settlements: p.settlements,
          cities: p.cities,
          roadLength: p.roadLength,
          vp: publicVp(st, s),
          vpTotal: mine ? totalVp(st, s) : null
        };
      }),
      bank: st.bank,
      devLeft: st.devDeck.length,
      phase: st.phase,
      setupVertex: st.setupVertex,
      setupRound: st.setupStep < n(st) ? 1 : 2,
      turn: st.turn,
      turnNo: st.turnNo,
      dice: st.dice,
      discard: st.discard,
      devPlayed: st.devPlayed,
      freeRoads: st.freeRoads,
      longestRoad: st.longestRoad,
      largestArmy: st.largestArmy,
      trade: st.trade,
      offersThisTurn: st.offersThisTurn,
      // 抽到哪张、买到什么只告诉当事人
      events: st.events.map((e) => {
        if (over) return e;
        if (e.type === "steal" && seat !== e.seat && seat !== e.victim)
          return { ...e, res: void 0 };
        if (e.type === "buy" && seat !== e.seat) return { ...e, kind: void 0 };
        return e;
      }),
      winner: st.winner,
      ranking: st.ranking
    };
  },
  isOver: (st) => st.phase === "over",
  bot: hiBot,
  aiPrompt: hiAiPrompt
};
function robberVictimsAll(st, hex) {
  const out = /* @__PURE__ */ new Set();
  for (const v of HEX_VERTS[hex]) {
    const b = st.buildings[v];
    if (b && b.owner !== st.turn) out.add(b.owner);
  }
  return [...out];
}
function hasStrongSpot(st) {
  return st.hexes.some(
    (_, h) => h !== st.robber && robberVictimsAll(st, h).every((s) => publicVp(st, s) > 2)
  );
}

// src/games/gemguild/shared.ts
var GEMS = ["white", "blue", "green", "red", "black"];
var TOKENS = [...GEMS, "gold"];
var GEM_NAME = {
  white: "\u94BB\u77F3",
  blue: "\u84DD\u5B9D\u77F3",
  green: "\u7956\u6BCD\u7EFF",
  red: "\u7EA2\u5B9D\u77F3",
  black: "\u9ED1\u66DC\u77F3",
  gold: "\u9EC4\u91D1"
};
var emptyGems = () => ({ white: 0, blue: 0, green: 0, red: 0, black: 0 });
var emptyTokens = () => ({ ...emptyGems(), gold: 0 });
var tokenTotal = (m) => TOKENS.reduce((a, t) => a + m[t], 0);
var LEVELS2 = [1, 2, 3];
var MAX_TOKENS = 10;
var MAX_RESERVED = 3;
var GOLD = 5;
var GEM_SUPPLY = { 2: 4, 3: 5, 4: 7 };
var COST_ORDER = GEMS;
function costText(cost) {
  return COST_ORDER.filter((g) => cost[g]).map((g) => `${GEM_NAME[g]}${cost[g]}`).join(" ");
}
function cardLabel2(c) {
  return `${["", "\u2160", "\u2161", "\u2162"][c.level]}\u7EA7 ${GEM_NAME[c.bonus]}${c.points ? ` ${c.points} \u58F0\u671B` : ""}\uFF08${costText(c.cost)}\uFF09`;
}

// src/games/gemguild/rules.ts
function bonusesOf(cards) {
  const m = emptyGems();
  for (const c of cards) m[c.bonus]++;
  return m;
}
function pointsOf(p) {
  return p.cards.reduce((a, c) => a + c.points, 0) + p.nobles.reduce((a, n2) => a + n2.points, 0);
}
function payment(p, card) {
  const bonus = bonusesOf(p.cards);
  const pay2 = emptyTokens();
  let gold = 0;
  for (const g of GEMS) {
    const need = Math.max(0, card.cost[g] - bonus[g]);
    const use = Math.min(need, p.tokens[g]);
    pay2[g] = use;
    gold += need - use;
  }
  if (gold > p.tokens.gold) return null;
  pay2.gold = gold;
  return pay2;
}
function shortfall(p, card) {
  const bonus = bonusesOf(p.cards);
  const missing = emptyGems();
  let total2 = 0;
  for (const g of GEMS) {
    missing[g] = Math.max(0, card.cost[g] - bonus[g] - p.tokens[g]);
    total2 += missing[g];
  }
  return { missing, total: Math.max(0, total2 - p.tokens.gold) };
}
function takeError(bank, gems) {
  if (!Array.isArray(gems) || gems.length < 1 || gems.length > 3) return "\u8BF7\u9009\u62E9\u8981\u62FF\u7684\u5B9D\u77F3";
  if (!gems.every((g) => GEMS.includes(g))) return "\u9EC4\u91D1\u53EA\u80FD\u901A\u8FC7\u9884\u7559\u83B7\u5F97";
  const list = gems;
  if (list.length === 2 && list[0] === list[1]) {
    return bank[list[0]] >= 4 ? null : "\u540C\u8272\u62FF 2 \u9897\u65F6\uFF0C\u90A3\u79CD\u5B9D\u77F3\u81F3\u5C11\u8981\u5269 4 \u9897";
  }
  if (new Set(list).size !== list.length) return "\u540C\u8272\u53EA\u80FD\u4E00\u6B21\u62FF 2 \u9897\uFF0C\u6216\u8005\u62FF 3 \u79CD\u4E0D\u540C\u989C\u8272";
  if (list.some((g) => bank[g] < 1)) return "\u8FD9\u79CD\u5B9D\u77F3\u5DF2\u7ECF\u62FF\u5149\u4E86";
  const available = GEMS.filter((g) => bank[g] > 0).length;
  if (list.length < Math.min(3, available)) return "\u8981\u62FF 3 \u79CD\u4E0D\u540C\u989C\u8272\uFF08\u5269\u4E0B\u7684\u989C\u8272\u4E0D\u591F\u65F6\u624D\u80FD\u5C11\u62FF\uFF09";
  return null;
}
var nobleOk = (bonus, n2) => GEMS.every((g) => bonus[g] >= n2.need[g]);
function canReserve(p, market, deckCounts) {
  if (p.reserved.length >= MAX_RESERVED) return false;
  return market.some((row) => row.some(Boolean)) || deckCounts.some((c) => c > 0);
}
function anyTake(bank) {
  return GEMS.some((g) => bank[g] > 0);
}
function findInMarket(market, id) {
  for (let l = 0; l < 3; l++) {
    const slot = market[l].findIndex((c) => c?.id === id);
    if (slot >= 0) return { level: l + 1, slot, card: market[l][slot] };
  }
  return null;
}
function addTokens(to, from, sign = 1) {
  for (const t of TOKENS) to[t] += from[t] * sign;
}

// src/games/gemguild/bot.ts
function bonusUtility(view, me, g) {
  let u = 0;
  for (const n2 of view.nobles) {
    const gap = GEMS.reduce((a, c) => a + Math.max(0, n2.need[c] - me.bonuses[c]), 0);
    if (n2.need[g] > me.bonuses[g]) u += 2.2 / Math.max(1, gap);
  }
  for (const row of view.market)
    for (const c of row) if (c && c.cost[g] > me.bonuses[g]) u += 0.12 * c.level;
  return u;
}
function rateCards(view, seat) {
  const p = view.players[seat];
  const me = { tokens: p.tokens, cards: p.cards, bonuses: p.bonuses };
  const late = p.points >= view.options.target - 6;
  const list = [
    ...view.market.flat().filter((c) => !!c).map((card) => ({ card, reserved: false })),
    ...p.reserved.filter((c) => !!c).map((card) => ({ card, reserved: true }))
  ];
  return list.map(({ card, reserved }) => {
    const { missing, total: total2 } = shortfall(me, card);
    const value = card.points * (late ? 3.2 : 2.2) + bonusUtility(view, me, card.bonus) * (late ? 0.6 : 1.4) + (p.cards.length < 6 && card.level === 1 ? 0.8 : 0);
    const turns = Math.ceil(total2 / 2.6);
    return { card, reserved, value, missing, short: total2, score: value / (turns + 1) };
  });
}
function pickTake(view, seat, ranked, rng) {
  const bank = view.bank;
  const need = new Map(GEMS.map((g) => [g, 0]));
  ranked.slice(0, 3).forEach((c, i) => {
    for (const g of GEMS) need.set(g, need.get(g) + c.missing[g] * (i === 0 ? 3 : 1));
  });
  const available = GEMS.filter((g) => bank[g] > 0);
  if (!available.length) return null;
  const order = [...available].sort((a, b) => need.get(b) - need.get(a) || rng.next() - 0.5);
  const top = ranked[0];
  if (top) {
    const lacking = GEMS.filter((g) => top.missing[g] > 0);
    if (lacking.length === 1 && top.missing[lacking[0]] >= 2 && bank[lacking[0]] >= 4)
      return [lacking[0], lacking[0]];
  }
  const room = MAX_TOKENS - tokenTotal(view.players[seat].tokens);
  const take = order.slice(0, Math.min(3, available.length));
  if (room < take.length && room >= 2) {
    const g = order.find((x) => bank[x] >= 4);
    if (g) return [g, g];
  }
  return takeError(bank, take) ? null : take;
}
function discardAction2(view, seat, ranked) {
  const tokens = { ...view.players[seat].tokens };
  const keep = new Map(GEMS.map((g) => [g, 0]));
  for (const c of ranked.slice(0, 2))
    for (const g of GEMS) keep.set(g, keep.get(g) + c.card.cost[g]);
  const out = emptyTokens();
  for (let i = 0; i < view.discard; i++) {
    const g = [...GEMS].filter((x) => tokens[x] > 0).sort((a, b) => tokens[b] - keep.get(b) - (tokens[a] - keep.get(a)))[0];
    const t = g ?? "gold";
    tokens[t]--;
    out[t]++;
  }
  return { type: "discard", gems: out };
}
function ggBot(view, seat, rng) {
  const p = view.players[seat];
  if (view.phase === "noble") return { type: "noble", id: view.nobleChoices[0] };
  const ranked = rateCards(view, seat).map((c) => ({ ...c, score: c.score + rng.next() * 0.15 })).sort((a, b) => b.score - a.score);
  if (view.phase === "discard") return discardAction2(view, seat, ranked);
  const me = { tokens: p.tokens, cards: p.cards };
  const buyable = ranked.filter((c) => payment(me, c.card)).sort((a, b) => b.value - a.value);
  const target = ranked.find((c) => c.short > 0);
  if (buyable.length && view.lastRound) {
    const best = [...buyable].sort((a, b) => b.card.points - a.card.points)[0];
    if (best.card.points > 0) return { type: "buy", card: best.card.id };
  }
  if (buyable.length && (!target || buyable[0].value >= target.value * 0.55 || tokenTotal(p.tokens) >= 8))
    return { type: "buy", card: buyable[0].card.id };
  const canReserve2 = p.reserved.length < MAX_RESERVED;
  if (canReserve2 && target && !target.reserved && target.card.points >= 3 && target.short <= 4 && view.bank.gold > 0 && tokenTotal(p.tokens) <= MAX_TOKENS - 1 && rng.next() < 0.35)
    return { type: "reserve", card: target.card.id };
  const take = pickTake(
    view,
    seat,
    ranked.filter((c) => c.short > 0),
    rng
  );
  if (take) return { type: "take", gems: take };
  if (buyable.length) return { type: "buy", card: buyable[0].card.id };
  if (canReserve2) {
    const card = target && !target.reserved ? target.card : view.market.flat().find(Boolean);
    if (card) return { type: "reserve", card: card.id };
    const level = [3, 2, 1].find((l) => view.deckCounts[l - 1] > 0);
    if (level) return { type: "reserve", level };
  }
  return { type: "pass" };
}

// src/games/gemguild/ai.ts
var tokText = (m) => TOKENS.filter((t) => m[t]).map((t) => `${GEM_NAME[t]}${m[t]}`).join(" ") || "\u65E0";
function ggAiPrompt(view, seat, rng) {
  if (view.phase !== "play" || view.turn !== seat) return null;
  const me = view.players[seat];
  const lines = [
    `\u5B9D\u77F3\u5546\u4F1A\uFF1A\u6BCF\u56DE\u5408\u56DB\u9009\u4E00\u2014\u2014\u62FF 3 \u9897\u4E0D\u540C\u989C\u8272\u7684\u5B9D\u77F3\u3001\u62FF 2 \u9897\u540C\u8272\u5B9D\u77F3\uFF08\u90A3\u79CD\u81F3\u5C11\u5269 4 \u9897\uFF09\u3001\u9884\u7559\u4E00\u5F20\u724C\u5E76\u62FF 1 \u9897\u9EC4\u91D1\u3001\u6216\u4E70\u4E00\u5F20\u724C\u3002\u4E70\u4E0B\u7684\u724C\u6C38\u4E45\u63D0\u4F9B\u5BF9\u5E94\u989C\u8272\u7684\u6298\u6263\uFF1B\u51D1\u591F\u6298\u6263\u4F1A\u6709\u8D35\u65CF\u6765\u62DC\u8BBF\uFF08+3\uFF09\u3002\u5148\u5230 ${view.options.target} \u58F0\u671B\u540E\u6253\u5B8C\u8FD9\u4E00\u8F6E\uFF0C\u58F0\u671B\u6700\u9AD8\u8005\u80DC\u3002\u5B9D\u77F3\u6700\u591A\u6301\u6709 10 \u9897\u3002`,
    `\u4F60\uFF1A${me.points} \u58F0\u671B\uFF1B\u5B9D\u77F3 ${tokText(me.tokens)}\uFF1B\u6298\u6263 ${GEMS.filter((g) => me.bonuses[g]).map((g) => `${GEM_NAME[g]}${me.bonuses[g]}`).join(" ") || "\u65E0"}\uFF1B\u9884\u7559 ${me.reserved.length} \u5F20\u3002`
  ];
  view.players.forEach((p, s) => {
    if (s !== seat)
      lines.push(
        `${s + 1} \u53F7\u73A9\u5BB6\uFF1A${p.points} \u58F0\u671B\uFF0C\u5B9D\u77F3 ${tokText(p.tokens)}\uFF0C\u6298\u6263 ${GEMS.filter((g) => p.bonuses[g]).map((g) => `${GEM_NAME[g]}${p.bonuses[g]}`).join(" ") || "\u65E0"}\uFF0C\u9884\u7559 ${p.reserved.length} \u5F20`
      );
  });
  lines.push(
    `\u8D35\u65CF\uFF1A${view.nobles.map((n2) => `${n2.name}\uFF08${costText(n2.need)}\uFF09`).join("\uFF1B")}`,
    `\u4F9B\u5E94\u533A\uFF1A${tokText(view.bank)}`
  );
  if (view.lastRound) lines.push("\u8FD9\u662F\u6700\u540E\u4E00\u8F6E\uFF01");
  const options = [];
  const ranked = rateCards(view, seat).sort((a, b) => b.score - a.score);
  const holder = { tokens: me.tokens, cards: me.cards };
  for (const c of ranked)
    if (payment(holder, c.card))
      options.push({
        label: `\u4E70\u4E0B${c.reserved ? "\u9884\u7559\u7684" : ""} ${cardLabel2(c.card)}`,
        action: { type: "buy", card: c.card.id }
      });
  const avail = GEMS.filter((g) => view.bank[g] > 0);
  const combos = [];
  const top = ranked.filter((c) => c.short > 0).slice(0, 3);
  for (const c of top) {
    const lack = [...avail].sort((a, b) => c.missing[b] - c.missing[a]);
    combos.push(lack.slice(0, Math.min(3, avail.length)));
    const g = lack[0];
    if (g && view.bank[g] >= 4) combos.push([g, g]);
  }
  for (const gems of combos)
    if (!takeError(view.bank, gems))
      options.push({
        label: `\u62FF\u5B9D\u77F3\uFF1A${gems.map((g) => GEM_NAME[g]).join("\u3001")}`,
        action: { type: "take", gems }
      });
  if (me.reserved.length < MAX_RESERVED)
    for (const c of ranked.filter((x) => !x.reserved).slice(0, 3))
      options.push({
        label: `\u9884\u7559 ${cardLabel2(c.card)}${view.bank.gold ? "\uFF0C\u5E76\u62FF 1 \u9897\u9EC4\u91D1" : ""}`,
        action: { type: "reserve", card: c.card.id }
      });
  const rec = ggBot(view, seat, rng);
  if (!options.length) return null;
  return { situation: lines.join("\n"), options: withRecommended(rec, options) };
}

// src/games/gemguild/cards.ts
var TEMPLATES = {
  1: [
    [{ 1: 1, 2: 1, 3: 1, 4: 1 }, 0],
    [{ 1: 1, 2: 2, 3: 1, 4: 1 }, 0],
    [{ 1: 2, 3: 2, 4: 1 }, 0],
    [{ 0: 1, 1: 3, 4: 1 }, 0],
    [{ 2: 2, 4: 1 }, 0],
    [{ 1: 2, 3: 2 }, 0],
    [{ 2: 3 }, 0],
    [{ 3: 4 }, 1]
  ],
  2: [
    [{ 0: 2, 1: 2, 4: 3 }, 1],
    [{ 0: 2, 2: 3, 3: 3 }, 1],
    [{ 1: 4, 2: 2, 4: 1 }, 2],
    [{ 2: 5, 3: 3 }, 2],
    [{ 4: 5 }, 2],
    [{ 0: 6 }, 3]
  ],
  3: [
    [{ 1: 3, 2: 3, 3: 5, 4: 3 }, 3],
    [{ 4: 7 }, 4],
    [{ 0: 3, 3: 6, 4: 3 }, 4],
    [{ 0: 3, 4: 7 }, 5]
  ]
};
var rel = (bonus, k) => GEMS[(GEMS.indexOf(bonus) + k) % 5];
function buildDeck() {
  const out = [];
  for (const level of [1, 2, 3]) {
    for (const bonus of GEMS) {
      for (const [tpl, points] of TEMPLATES[level]) {
        const cost = emptyGems();
        for (const [k, n2] of Object.entries(tpl)) cost[rel(bonus, Number(k))] += n2;
        out.push({ id: out.length, level, bonus, points, cost });
      }
    }
  }
  return out;
}
var NOBLE_NAMES = [
  "\u82CF\u592B\u4EBA",
  "\u6797\u516C\u7235",
  "\u987E\u4F2F\u7235",
  "\u6C88\u4FAF\u7235",
  "\u6E29\u5973\u7235",
  "\u9646\u5B50\u7235",
  "\u8C22\u592B\u4EBA",
  "\u97E9\u4EB2\u738B",
  "\u53F6\u4F2F\u7235",
  "\u79E6\u5973\u516C"
];
function buildNobles() {
  const out = [];
  GEMS.forEach((g, i) => {
    const need = emptyGems();
    need[g] = 4;
    need[GEMS[(i + 1) % 5]] = 4;
    out.push({ id: out.length, name: NOBLE_NAMES[out.length], points: 3, need });
  });
  GEMS.forEach((g, i) => {
    const need = emptyGems();
    need[g] = 3;
    need[GEMS[(i + 2) % 5]] = 3;
    need[GEMS[(i + 3) % 5]] = 3;
    out.push({ id: out.length, name: NOBLE_NAMES[out.length], points: 3, need });
  });
  return out;
}

// src/games/gemguild/index.ts
function pushEvent4(st, e) {
  st.events.push({ ...e, seq: ++st.eventSeq });
  if (st.events.length > 20) st.events.shift();
}
var refill = (st, level, slot) => {
  st.market[level - 1][slot] = st.decks[level - 1].pop() ?? null;
};
function canAct(st, seat) {
  const p = st.players[seat];
  if (anyTake(st.bank)) return true;
  if (canReserve(
    p,
    st.market,
    st.decks.map((d) => d.length)
  ))
    return true;
  const cards = [...st.market.flat().filter(Boolean), ...p.reserved.map((r) => r.card)];
  return cards.some((c) => payment(p, c) !== null);
}
function finishGame(st) {
  st.phase = "over";
  const score = (s) => pointsOf(st.players[s]);
  const order = st.players.map((_, s) => s).sort((a, b) => score(b) - score(a) || st.players[a].cards.length - st.players[b].cards.length);
  st.ranking = order;
  const best = order[0];
  st.winners = order.filter(
    (s) => score(s) === score(best) && st.players[s].cards.length === st.players[best].cards.length
  );
}
function endTurn2(st) {
  const seat = st.turn;
  if (!st.lastRound && pointsOf(st.players[seat]) >= st.options.target) {
    st.lastRound = true;
    pushEvent4(st, { type: "final", seat });
  }
  const next2 = (seat + 1) % st.players.length;
  if (st.lastRound && next2 === st.starter) {
    finishGame(st);
    return;
  }
  st.turn = next2;
  st.turnNo++;
  st.phase = "play";
  st.discard = 0;
  st.nobleChoices = [];
}
function afterAction(st) {
  const p = st.players[st.turn];
  const over = tokenTotal(p.tokens) - MAX_TOKENS;
  if (over > 0) {
    st.phase = "discard";
    st.discard = over;
    return;
  }
  visitNobles(st);
}
function visitNobles(st) {
  const p = st.players[st.turn];
  const bonus = bonusesOf(p.cards);
  const ok = st.nobles.filter((n2) => nobleOk(bonus, n2));
  if (ok.length > 1) {
    st.phase = "noble";
    st.nobleChoices = ok.map((n2) => n2.id);
    return;
  }
  if (ok.length === 1) takeNoble(st, ok[0].id);
  endTurn2(st);
}
function takeNoble(st, id) {
  const i = st.nobles.findIndex((n2) => n2.id === id);
  const [noble] = st.nobles.splice(i, 1);
  st.players[st.turn].nobles.push(noble);
  pushEvent4(st, { type: "noble", seat: st.turn, noble });
}
var gemguild = {
  meta: {
    id: "gemguild",
    category: "board",
    name: "\u5B9D\u77F3\u5546\u4F1A",
    nameEn: "Gem Guild",
    tagline: "\u6536\u96C6\u5B9D\u77F3\uFF0C\u4E70\u4E0B\u77FF\u8109\u4E0E\u73E0\u5B9D\uFF0C\u8FCE\u6765\u8D35\u65CF\u62DC\u8BBF",
    minPlayers: 2,
    maxPlayers: 4,
    defaultPlayers: 4,
    rules: [
      "\u5B9D\u77F3\u6709\u4E94\u79CD\uFF1A\u94BB\u77F3\u3001\u84DD\u5B9D\u77F3\u3001\u7956\u6BCD\u7EFF\u3001\u7EA2\u5B9D\u77F3\u3001\u9ED1\u66DC\u77F3\uFF1B\u9EC4\u91D1\u662F\u4E07\u80FD\u5B9D\u77F3\u3002\u53D1\u5C55\u5361\u5206\u4E09\u7EA7\uFF08\u2160 \u77FF\u8109\u3001\u2161 \u5DE5\u574A\u3001\u2162 \u738B\u51A0\uFF09\uFF0C\u6BCF\u7EA7\u516C\u5F00 4 \u5F20\u3002",
      "\u6BCF\u56DE\u5408\u4ECE\u56DB\u4E2A\u52A8\u4F5C\u4E2D\u9009\u4E00\u4E2A\uFF1A\u2460 \u62FF 3 \u9897\u4E0D\u540C\u989C\u8272\u7684\u5B9D\u77F3\uFF1B\u2461 \u62FF 2 \u9897\u540C\u8272\u5B9D\u77F3\uFF08\u90A3\u79CD\u5B9D\u77F3\u81F3\u5C11\u5269 4 \u9897\u65F6\u624D\u884C\uFF09\uFF1B\u2462 \u9884\u7559\u4E00\u5F20\u516C\u5F00\u7684\u53D1\u5C55\u5361\u6216\u724C\u5806\u9876\u7684\u4E00\u5F20\uFF0C\u5E76\u62FF 1 \u9897\u9EC4\u91D1\uFF1B\u2463 \u4E70\u4E0B\u4E00\u5F20\u516C\u5F00\u7684\u6216\u81EA\u5DF1\u9884\u7559\u7684\u53D1\u5C55\u5361\u3002",
      "\u4E70\u4E0B\u7684\u53D1\u5C55\u5361\u6C38\u4E45\u63D0\u4F9B\u4E00\u9897\u5BF9\u5E94\u989C\u8272\u7684\u6298\u6263\uFF1A\u4EE5\u540E\u4E70\u724C\u65F6\u6BCF\u5F20\u8BE5\u8272\u53D1\u5C55\u5361\u5C11\u4ED8\u4E00\u9897\u8BE5\u8272\u5B9D\u77F3\u3002\u9EC4\u91D1\u53EF\u4EE5\u5F53\u4EFB\u610F\u989C\u8272\u7528\u3002",
      "\u6700\u591A\u540C\u65F6\u9884\u7559 3 \u5F20\u724C\uFF0C\u9884\u7559\u7684\u724C\u53EA\u80FD\u81EA\u5DF1\u4E70\u3002\u4ECE\u724C\u5806\u9876\u76F2\u62BD\u9884\u7559\u7684\u724C\uFF0C\u5176\u4ED6\u4EBA\u770B\u4E0D\u5230\u662F\u54EA\u5F20\u3002",
      "\u56DE\u5408\u7ED3\u675F\u65F6\u624B\u91CC\u7684\u5B9D\u77F3\uFF08\u542B\u9EC4\u91D1\uFF09\u4E0D\u80FD\u8D85\u8FC7 10 \u9897\uFF0C\u591A\u7684\u8981\u9000\u56DE\u3002",
      "\u8D35\u65CF\uFF1A\u56DE\u5408\u7ED3\u675F\u65F6\uFF0C\u5982\u679C\u4F60\u7684\u53D1\u5C55\u5361\u6298\u6263\u6EE1\u8DB3\u67D0\u4F4D\u8D35\u65CF\u7684\u8981\u6C42\uFF0C\u4ED6\u4F1A\u6765\u62DC\u8BBF\u4F60\uFF08+3 \u58F0\u671B\uFF09\uFF0C\u6BCF\u56DE\u5408\u6700\u591A\u4E00\u4F4D\u3002",
      "\u6709\u4EBA\u8FBE\u5230 15 \u58F0\u671B\u540E\uFF0C\u6253\u5B8C\u8FD9\u4E00\u8F6E\uFF08\u6BCF\u4EBA\u56DE\u5408\u6570\u76F8\u540C\uFF09\u5C31\u7ED3\u675F\u3002\u58F0\u671B\u6700\u9AD8\u7684\u83B7\u80DC\uFF1B\u540C\u5206\u65F6\u4E70\u7684\u53D1\u5C55\u5361\u5C11\u7684\u83B7\u80DC\u3002",
      "\u4EBA\u6570\u4E0D\u540C\u65F6\u5B9D\u77F3\u6570\u91CF\u4E0D\u540C\uFF1A2 \u4EBA\u5C40\u6BCF\u79CD 4 \u9897\uFF0C3 \u4EBA\u5C40 5 \u9897\uFF0C4 \u4EBA\u5C40 7 \u9897\uFF0C\u9EC4\u91D1\u90FD\u662F 5 \u9897\uFF1B\u8D35\u65CF\u6570\u91CF\u4E3A\u4EBA\u6570 + 1\u3002"
    ],
    botDelayMs: [700, 1200]
  },
  defaultOptions: { target: 15 },
  optionFields: [
    {
      key: "target",
      label: "\u76EE\u6807\u58F0\u671B",
      hint: "\u6709\u4EBA\u8FBE\u5230\u540E\u6253\u5B8C\u8FD9\u4E00\u8F6E\u7ED3\u675F",
      type: "select",
      choices: [
        { value: 15, label: "15\uFF08\u6807\u51C6\uFF09" },
        { value: 18, label: "18" },
        { value: 21, label: "21\uFF08\u957F\u5C40\uFF09" }
      ]
    }
  ],
  setup({ players, options, seed }) {
    const n2 = players.length;
    const rng = new Rng(seed);
    const all = rng.shuffle(buildDeck()).map((c, i) => ({ ...c, id: i }));
    const decks = LEVELS2.map((l) => all.filter((c) => c.level === l));
    const market = decks.map(
      (d) => Array.from({ length: 4 }, () => d.pop() ?? null)
    );
    const nobles = rng.shuffle(buildNobles()).slice(0, n2 + 1);
    const supply = GEM_SUPPLY[n2] ?? 7;
    const bank = { ...emptyTokens(), gold: GOLD };
    for (const g of GEMS) bank[g] = supply;
    const starter = rng.int(n2);
    return {
      options: { target: [15, 18, 21].includes(options.target) ? options.target : 15 },
      rng: rng.state,
      decks,
      market,
      nobles,
      bank,
      players: players.map(() => ({
        tokens: emptyTokens(),
        cards: [],
        reserved: [],
        nobles: []
      })),
      starter,
      turn: starter,
      turnNo: 1,
      phase: "play",
      discard: 0,
      nobleChoices: [],
      lastRound: false,
      events: [],
      eventSeq: 0,
      winners: null,
      ranking: null
    };
  },
  activeSeats: (st) => st.phase === "over" ? [] : [st.turn],
  validate(st, seat, action) {
    if (st.phase === "over") return "\u672C\u5C40\u5DF2\u7ED3\u675F";
    if (seat !== st.turn) return "\u8FD8\u6CA1\u8F6E\u5230\u4F60";
    const p = st.players[seat];
    if (st.phase === "discard") {
      if (action.type !== "discard") return `\u8BF7\u5148\u9000\u56DE ${st.discard} \u9897\u5B9D\u77F3`;
      const m = action.gems;
      if (!m || typeof m !== "object") return "\u65E0\u6548\u64CD\u4F5C";
      const g = m;
      if (!TOKENS.every((t) => Number.isInteger(g[t]) && g[t] >= 0)) return "\u65E0\u6548\u64CD\u4F5C";
      if (tokenTotal(action.gems) !== st.discard) return `\u9700\u8981\u9000\u56DE ${st.discard} \u9897`;
      return TOKENS.every((t) => p.tokens[t] >= action.gems[t]) ? null : "\u624B\u91CC\u6CA1\u6709\u8FD9\u4E9B\u5B9D\u77F3";
    }
    if (st.phase === "noble") {
      if (action.type !== "noble") return "\u8BF7\u9009\u62E9\u6765\u62DC\u8BBF\u7684\u8D35\u65CF";
      return st.nobleChoices.includes(action.id) ? null : "\u8FD9\u4F4D\u8D35\u65CF\u4E0D\u4F1A\u6765";
    }
    switch (action.type) {
      case "take":
        return takeError(st.bank, action.gems);
      case "reserve": {
        if (p.reserved.length >= 3) return "\u6700\u591A\u540C\u65F6\u9884\u7559 3 \u5F20";
        if (action.card !== void 0) {
          if (action.level !== void 0) return "\u65E0\u6548\u64CD\u4F5C";
          return Number.isInteger(action.card) && findInMarket(st.market, action.card) ? null : "\u8FD9\u5F20\u724C\u4E0D\u5728\u684C\u4E0A";
        }
        if (!LEVELS2.includes(action.level)) return "\u8BF7\u9009\u62E9\u8981\u9884\u7559\u7684\u724C";
        return st.decks[action.level - 1].length ? null : "\u8FD9\u4E00\u7EA7\u7684\u724C\u5806\u5DF2\u7ECF\u7A7A\u4E86";
      }
      case "buy": {
        if (!Number.isInteger(action.card)) return "\u65E0\u6548\u64CD\u4F5C";
        const card = findInMarket(st.market, action.card)?.card ?? p.reserved.find((r) => r.card.id === action.card)?.card;
        if (!card) return "\u53EA\u80FD\u4E70\u684C\u4E0A\u7684\u724C\u6216\u81EA\u5DF1\u9884\u7559\u7684\u724C";
        return payment(p, card) ? null : "\u5B9D\u77F3\u4E0D\u591F";
      }
      case "pass":
        return canAct(st, seat) ? "\u8FD8\u6709\u53EF\u4EE5\u505A\u7684\u4E8B\uFF0C\u4E0D\u80FD\u8DF3\u8FC7" : null;
      default:
        return "\u73B0\u5728\u4E0D\u80FD\u8FD9\u6837\u505A";
    }
  },
  apply(prev, seat, action) {
    const st = clone(prev);
    const p = st.players[seat];
    switch (action.type) {
      case "take": {
        const gems = emptyTokens();
        for (const g of action.gems) gems[g]++;
        addTokens(st.bank, gems, -1);
        addTokens(p.tokens, gems);
        pushEvent4(st, { type: "take", seat, gems });
        afterAction(st);
        break;
      }
      case "reserve": {
        let card;
        let level;
        const blind = action.card === void 0;
        if (blind) {
          level = action.level;
          card = st.decks[level - 1].pop();
        } else {
          const at = findInMarket(st.market, action.card);
          level = at.level;
          card = at.card;
          refill(st, level, at.slot);
        }
        p.reserved.push({ card, blind });
        const gold = st.bank.gold > 0;
        if (gold) {
          st.bank.gold--;
          p.tokens.gold++;
        }
        pushEvent4(st, { type: "reserve", seat, level, card, blind, gold });
        afterAction(st);
        break;
      }
      case "buy": {
        const at = findInMarket(st.market, action.card);
        const ri = p.reserved.findIndex((r) => r.card.id === action.card);
        const card = at ? at.card : p.reserved[ri].card;
        const paid = payment(p, card);
        addTokens(p.tokens, paid, -1);
        addTokens(st.bank, paid);
        p.cards.push(card);
        if (at) refill(st, at.level, at.slot);
        else p.reserved.splice(ri, 1);
        pushEvent4(st, { type: "buy", seat, card, paid, reserved: !at });
        afterAction(st);
        break;
      }
      case "discard":
        addTokens(p.tokens, action.gems, -1);
        addTokens(st.bank, action.gems);
        pushEvent4(st, { type: "discard", seat, gems: { ...action.gems } });
        st.discard = 0;
        st.phase = "play";
        visitNobles(st);
        break;
      case "noble":
        takeNoble(st, action.id);
        endTurn2(st);
        break;
      case "pass":
        pushEvent4(st, { type: "pass", seat });
        endTurn2(st);
        break;
    }
    return st;
  },
  view(st, seat) {
    const over = st.phase === "over";
    return {
      seat,
      options: st.options,
      phase: st.phase,
      market: st.market,
      deckCounts: st.decks.map((d) => d.length),
      nobles: st.nobles,
      bank: st.bank,
      players: st.players.map((p, s) => ({
        tokens: p.tokens,
        cards: p.cards,
        bonuses: bonusesOf(p.cards),
        points: pointsOf(p),
        reserved: p.reserved.map((r) => r.blind && s !== seat && !over ? null : r.card),
        nobles: p.nobles
      })),
      starter: st.starter,
      turn: st.turn,
      turnNo: st.turnNo,
      discard: st.discard,
      nobleChoices: st.nobleChoices,
      lastRound: st.lastRound,
      events: st.events.map(
        (e) => e.type === "reserve" && e.blind && e.seat !== seat && !over ? { ...e, card: void 0 } : e
      ),
      winners: st.winners,
      ranking: st.ranking
    };
  },
  isOver: (st) => st.phase === "over",
  bot: ggBot,
  aiPrompt: ggAiPrompt
};

// src/games/texas/evaluator.ts
var B = 16;
function pack2(cat, ranks) {
  let s = cat;
  for (let i = 0; i < 5; i++) s = s * B + (ranks[i] ?? 0);
  return s;
}
function straightTop(mask) {
  for (let top = 14; top >= 5; top--) {
    let ok = true;
    for (let r = top; r > top - 5; r--) {
      const rr = r === 1 ? 14 : r;
      if (!(mask & 1 << rr)) {
        ok = false;
        break;
      }
    }
    if (ok) return top;
  }
  return 0;
}
function scoreHand(cards) {
  const rankCount = new Array(15).fill(0);
  const suitCards = { S: [], H: [], C: [], D: [] };
  let mask = 0;
  for (const c of cards) {
    rankCount[c.rank]++;
    suitCards[c.suit].push(c.rank);
    mask |= 1 << c.rank;
  }
  for (const s of ["S", "H", "C", "D"]) {
    const rs = suitCards[s];
    if (rs.length >= 5) {
      let m = 0;
      for (const r of rs) m |= 1 << r;
      const sf = straightTop(m);
      if (sf) return pack2(8, [sf]);
      const top5 = [...rs].sort((a, b) => b - a).slice(0, 5);
      const flush = pack2(5, top5);
      const better = nonFlush(rankCount, mask);
      return better > flush ? better : flush;
    }
  }
  return nonFlush(rankCount, mask);
}
function nonFlush(rankCount, mask) {
  const quads = [];
  const trips = [];
  const pairs = [];
  const singles = [];
  for (let r = 14; r >= 2; r--) {
    const c = rankCount[r];
    if (c === 4) quads.push(r);
    else if (c === 3) trips.push(r);
    else if (c === 2) pairs.push(r);
    else if (c === 1) singles.push(r);
  }
  if (quads.length) {
    const kicker = Math.max(...[...trips, ...pairs, ...singles, ...quads.slice(1)], 0);
    return pack2(7, [quads[0], kicker]);
  }
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const pair = Math.max(trips[1] ?? 0, pairs[0] ?? 0);
    return pack2(6, [trips[0], pair]);
  }
  const st = straightTop(mask);
  if (st) return pack2(4, [st]);
  if (trips.length) {
    const k = [...pairs, ...singles].sort((a, b) => b - a);
    return pack2(3, [trips[0], k[0], k[1]]);
  }
  if (pairs.length >= 2) {
    const k = [...pairs.slice(2), ...singles].sort((a, b) => b - a);
    return pack2(2, [pairs[0], pairs[1], k[0] ?? 0]);
  }
  if (pairs.length === 1) return pack2(1, [pairs[0], ...singles.slice(0, 3)]);
  return pack2(0, singles.slice(0, 5));
}

// src/games/texas/bot.ts
function chenScore(hole) {
  const [a, b] = [...hole].sort((x, y) => y.rank - x.rank);
  const base = (r) => r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2;
  let s = base(a.rank);
  if (a.rank === b.rank) s = Math.max(5, s * 2);
  if (a.suit === b.suit) s += 2;
  const gap = a.rank - b.rank - 1;
  if (a.rank !== b.rank) {
    s -= gap <= 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
    if (gap <= 1 && a.rank < 12) s += 1;
  }
  return Math.ceil(s);
}
function estimateEquity(hole, board, opponents, iterations, rng) {
  const known = new Set([...hole, ...board].map((c) => `${c.suit}${c.rank}`));
  const deck = createDeck(1, false).filter((c) => !known.has(`${c.suit}${c.rank}`));
  let win = 0;
  const need = 5 - board.length;
  for (let it = 0; it < iterations; it++) {
    const draw2 = opponents * 2 + need;
    for (let i = 0; i < draw2; i++) {
      const j = i + rng.int(deck.length - i);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const fullBoard = [...board, ...deck.slice(opponents * 2, opponents * 2 + need)];
    const mine = scoreHand([...hole, ...fullBoard]);
    let best = true;
    let ties = 0;
    for (let o = 0; o < opponents; o++) {
      const s = scoreHand([deck[o * 2], deck[o * 2 + 1], ...fullBoard]);
      if (s > mine) {
        best = false;
        break;
      }
      if (s === mine) ties++;
    }
    if (best) win += 1 / (ties + 1);
  }
  return win / iterations;
}
function txBot(view, seat, rng) {
  if (view.phase === "handOver") return { type: "ready" };
  const me = view.players[seat];
  const opts = view.me;
  if (!opts || !me.hole) return { type: "fold" };
  const opponents = view.players.filter((p, s) => s !== seat && p.inHand).length;
  const pot = view.totalPot;
  const { toCall, canCheck, canRaise, minRaiseTo, maxRaiseTo } = opts;
  const stack = me.stack;
  const bb = view.bb;
  const roll3 = rng.next();
  const raise = (to) => {
    if (!canRaise) return call();
    const t = Math.round(Math.max(minRaiseTo, Math.min(maxRaiseTo, to)) / Math.max(1, view.sb)) * Math.max(1, view.sb);
    const clamped = Math.max(minRaiseTo, Math.min(maxRaiseTo, t));
    if (clamped >= maxRaiseTo) return { type: "allin" };
    return { type: "raise", to: clamped };
  };
  const passive = () => canCheck ? { type: "check" } : { type: "fold" };
  const call = () => canCheck ? { type: "check" } : { type: "call" };
  if (view.street === "preflop") {
    const chen = chenScore(me.hole) - Math.max(0, opponents - 3) * 0.5;
    const cost = toCall / bb;
    if (chen >= 11) {
      if (cost > 8 && roll3 < 0.5) return raise(maxRaiseTo);
      return raise(view.currentBet + Math.max(bb * 3, view.currentBet * 2));
    }
    if (chen >= 9) {
      if (cost <= 6) return roll3 < 0.55 ? raise(view.currentBet + bb * 2.5) : call();
      return toCall <= stack * 0.25 ? call() : passive();
    }
    if (chen >= 7) {
      if (canCheck) return roll3 < 0.2 ? raise(bb * 3) : { type: "check" };
      return cost <= 3 || toCall <= stack * 0.06 ? call() : passive();
    }
    if (chen >= 5) {
      if (canCheck) return { type: "check" };
      return cost <= 1.01 && roll3 < 0.7 ? call() : passive();
    }
    if (canCheck) return { type: "check" };
    return roll3 < 0.04 && cost <= 1 ? call() : { type: "fold" };
  }
  const equity = estimateEquity(me.hole, view.board, Math.max(1, opponents), 220, rng);
  const potOdds = toCall / Math.max(1, pot + toCall);
  if (equity > 0.78) {
    if (roll3 < 0.15 && canCheck) return { type: "check" };
    return raise(view.currentBet + pot * (0.6 + roll3 * 0.5));
  }
  if (equity > 0.58) {
    if (canCheck) return roll3 < 0.65 ? raise(pot * 0.5) : { type: "check" };
    if (roll3 < 0.25 && toCall < pot * 0.5) return raise(view.currentBet + pot * 0.6);
    return call();
  }
  if (equity > potOdds + 0.06) {
    if (canCheck) return roll3 < 0.12 ? raise(pot * 0.4) : { type: "check" };
    return call();
  }
  if (canCheck) return roll3 < 0.07 ? raise(pot * 0.5) : { type: "check" };
  return { type: "fold" };
}

// entry.ts
function readyTiles(view) {
  const me = view.players[view.seat], after = {};
  if (me.won || view.phase !== "play") return after;
  const hand = view.hand;
  const counts2 = countKinds(hand);
  function waits() {
    if (counts2.some((n2, k) => n2 && kindSuit(k) === me.que)) return [];
    return waitingKinds(counts2, me.melds.length, (k) => kindSuit(k) !== me.que).filter((k) => view.visible[k] < 4);
  }
  if (hand.length % 3 === 1) after.now = waits();
  for (const tile of hand) {
    if (!view.legal?.discard.includes(tile.id)) continue;
    const k = kindOf(tile);
    if (k in after) continue;
    counts2[k]--;
    after[k] = waits();
    counts2[k]++;
  }
  return after;
}
function recommend(game, state, seat, view) {
  const action = game.bot(view, seat, new Rng(state.rng + (state.round ?? state.turnNo ?? state.keys?.length ?? 0) * 2617 + seat));
  if (!game.validate(state, seat, action)) return action;
  if (game === doudizhu) {
    if (view.phase === "bidding") return { type: "bid", score: 0 };
    return view.lastPlay ? { type: "pass" } : { type: "play", cards: [view.hand.at(-1).id] };
  }
  if (game === hexisle) {
    if (view.trade) return { type: "reject" };
    if (view.phase === "main" || view.phase === "roadBuilding") return { type: "end" };
    if (view.phase === "roll") return { type: "roll" };
    if (view.phase === "robber") {
      for (let hex = 0; hex < 19; hex++) {
        const a = { type: "robber", hex, victim: robberVictims(state, hex, seat)[0] };
        if (!game.validate(state, seat, a)) return a;
      }
    }
  }
  if (game === guandan) {
    if (view.phase === "tribute") {
      const card = view.hand.find((c) => !game.validate(state, seat, { type: "return", card: c.id }));
      return { type: "return", card: card.id };
    }
    return view.lastPlay ? { type: "pass" } : { type: "play", cards: [view.hand.at(-1).id] };
  }
  if (game !== sichuan) throw Error("Invalid recommendation for " + game.meta.id);
  const L = view.legal;
  if (L.hu) return { type: "hu" };
  if (L.pass) return { type: "pass" };
  return { type: "discard", tile: L.discard[0] };
}
function islandSpots(state, i) {
  const check = (type, len) => Array.from({ length: len }, (_, at) => at).filter((at) => !hexisle.validate(state, i, { type, at }));
  const out = { settle: [], road: [], city: [], robber: [], buy: false };
  if (state.phase === "robber") {
    for (let hex = 0; hex < 19; hex++) {
      const victims = robberVictims(state, hex, i);
      if (!hexisle.validate(state, i, { type: "robber", hex, victim: victims[0] }))
        out.robber.push({ hex, victims });
    }
  } else if (["main", "setup", "roadBuilding"].includes(state.phase) && !state.trade) {
    out.settle = check("settle", 54);
    out.road = check("road", 72);
    out.city = check("city", 54);
    out.buy = !hexisle.validate(state, i, { type: "buy" });
  }
  return out;
}
function dispatch({ id, seed, options, previous, seat, action, humans, count }) {
  if (id === "pokerBot") return txBot(options, seat, new Rng(seed));
  const mj = id === "mahjong";
  const game = { mahjong: sichuan, guandan, doudizhu, chess, magic: spellstones, gems: gemguild, island: hexisle }[id];
  const players = Array.from({ length: count }, (_, i) => ({ name: String(i + 1), isBot: !humans.includes(i) }));
  let state = previous;
  let lines = [];
  if (!state) {
    state = game.setup({ options, seed, players });
  } else if (state.phase === "roundOver") {
    for (const i of players.keys()) state = game.apply(state, i, { type: "ready" });
  } else {
    if (seat !== -1 && !game.activeSeats(state).includes(seat)) return { error: "\u5F53\u524D\u65E0\u9700\u4F60\u64CD\u4F5C" };
    if (!action) action = recommend(game, state, seat, game.view(state, seat));
    const error = game.validate(state, seat, action);
    if (error) return { error };
    const before = state;
    state = game.apply(state, seat, action);
    if (mj) {
      lines = game.describe(before, state, seat, action);
    } else if (id === "guandan") {
      let text = action.type === "pass" ? "\u4E0D\u51FA" : action.type === "return" ? "\u5DF2\u8FD8\u8D21" : GD_KIND_NAME[state.lastPlay.pattern.kind];
      if (state.jiefeng != null && before.jiefeng == null) lines.push({ seat: state.jiefeng, text: "\u63A5\u98CE\uFF0C\u83B7\u5F97\u51FA\u724C\u6743" });
      else lines.push({ seat, text });
    }
  }
  const over = ["roundOver", "matchOver", "over"].includes(state.phase);
  const active = over ? [] : game.activeSeats(state);
  const views = {};
  for (const i of humans) {
    const v = game.view(state, i);
    v.active = active.includes(i);
    delete v.ready;
    if (mj) {
      v.waits = readyTiles(v);
      if (over) {
        v.ledger = v.result.ledger.map((e) => ({ ...e, label: CLAUSE_NAME[e.clause] }));
        v.fan = v.players.map((p) => p.won?.score.items.map((item) => FAN_NAME[item.id]).join(" \xB7 ") || "");
      }
    }
    if (id === "island") {
      v.rates = tradeRates(state, i);
      if (v.active) v.spots = islandSpots(state, i);
      if (state.trade) v.tradeMs = TRADE_MS;
    }
    if (id === "magic" && !over) v.odds = rackOdds(v, i);
    if (id === "gems" && v.active) {
      const own = v.players[i];
      const cards = [...v.market.flat(), ...own.reserved].filter(Boolean);
      v.buys = cards.filter((c) => !game.validate(state, i, { type: "buy", card: c.id })).map((c) => c.id);
      v.canPass = !game.validate(state, i, { type: "pass" });
    }
    if (id === "doudizhu" && v.active && v.phase === "playing") {
      const possible = beatingCombos(countValues(v.hand), v.lastPlay?.pattern ?? null);
      v.moves = possible.map((g) => valuesToCards(v.hand, g.values).map((c) => c.id)).filter((cards) => !game.validate(state, i, { type: "play", cards }));
    }
    if (v.active && id !== "chess") {
      v.advice = recommend(game, state, i, v);
      if (id === "guandan" && v.phase === "playing") {
        const candidates = gdCandidates(v.hand, v.level, v.lastPlay?.pattern ?? null);
        candidates.sort((a, b) => a.wilds - b.wilds || a.pattern.main - b.pattern.main);
        v.moves = candidates.slice(0, 80).map((c) => c.cards.map((t) => t.id));
      }
    }
    views[i] = v;
  }
  return { state, active, views, lines, over };
}
var stream = (0, import_node_readline.createInterface)({ input: process.stdin, crlfDelay: Infinity, terminal: false });
stream.on("line", (row) => {
  try {
    process.stdout.write(JSON.stringify(dispatch(JSON.parse(row))) + "\n");
  } catch (err) {
    console.error(err);
    process.stdout.write('{"fatal":true}\n');
  }
});
