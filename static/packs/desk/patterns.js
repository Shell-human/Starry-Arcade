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

// src/core/cards.ts
var SMALL_JOKER = 16;
var BIG_JOKER = 17;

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
  const n = cards.length;
  if (n === 0) return [];
  const out = [];
  const push = (kind, main) => out.push({ kind, main, size: n });
  const wildCards = cards.filter((c) => isWild(c, level));
  const w = wildCards.length;
  const normals = cards.filter((c) => !isWild(c, level));
  const jokers = normals.filter((c) => c.suit === "J");
  const plain = normals.filter((c) => c.suit !== "J");
  const small = jokers.filter((c) => c.rank === SMALL_JOKER).length;
  const big = jokers.length - small;
  const plainRanks = [...new Set(plain.map((c) => c.rank))];
  if (n === 4 && small === 2 && big === 2) {
    push("jokerbomb", 100);
    return out;
  }
  if (n === 1) {
    push("single", gdValue(cards[0], level));
    return out;
  }
  if (jokers.length === 0 && plainRanks.length <= 1) {
    const rank = plainRanks[0] ?? level;
    const v = gdRankValue(rank, level);
    if (n === 2) push("pair", v);
    if (n === 3) push("trio", v);
    if (n >= 4 && n <= 10) push("bomb", v);
  }
  if (n === 2 && jokers.length === 2 && (small === 2 || big === 2)) {
    push("pair", small === 2 ? 16 : 17);
  }
  if (n === 5) {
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
    if (n === 5) {
      const suits = new Set(plain.map((c) => c.suit));
      for (let top = 14; top >= 5; top--) {
        if (fitsChain(plain, w, top, 5, 1)) {
          push("straight", top);
          if (suits.size <= 1) push("straightflush", top);
          break;
        }
      }
    }
    if (n === 6) {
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
export {
  GD_KIND_NAME,
  bombPower,
  classify,
  gdBeats,
  gdRankValue,
  gdValue,
  isBombPattern,
  isWild,
  resolveGd
};
