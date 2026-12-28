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
function ddzValueLabel(v) {
  if (v <= 10) return String(v);
  return { 11: "J", 12: "Q", 13: "K", 14: "A", 15: "2", 16: "\u5C0F\u738B", 17: "\u5927\u738B" }[v];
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
  const n = values.length;
  if (n === 0) return [];
  const cnt = counts(values);
  const keys = [...cnt.keys()].sort((a, b) => a - b);
  const out = [];
  const push = (kind, main, len = 1) => out.push({ kind, main, len, size: n });
  if (n === 2 && cnt.get(SMALL_JOKER) === 1 && cnt.get(BIG_JOKER) === 1) {
    push("rocket", BIG_JOKER);
    return out;
  }
  if (n === 1) push("single", values[0]);
  if (n === 2 && keys.length === 1) push("pair", keys[0]);
  if (n === 3 && keys.length === 1) push("trio", keys[0]);
  if (n === 4 && keys.length === 1) push("bomb", keys[0]);
  if (n === 4 && keys.length === 2) {
    const t = keys.find((k) => cnt.get(k) === 3);
    if (t !== void 0) push("trio1", t);
  }
  if (n === 5 && keys.length === 2) {
    const t = keys.find((k) => cnt.get(k) === 3);
    const p = keys.find((k) => cnt.get(k) === 2);
    if (t !== void 0 && p !== void 0) push("trio2", t);
  }
  if (n >= 5 && keys.length === n && isChain(keys)) {
    push("straight", keys[keys.length - 1], n);
  }
  if (n >= 6 && n % 2 === 0 && keys.length === n / 2 && keys.every((k) => cnt.get(k) === 2)) {
    if (isChain(keys)) push("pairs", keys[keys.length - 1], n / 2);
  }
  if (n >= 6 && n % 3 === 0 && keys.length === n / 3 && keys.every((k) => cnt.get(k) === 3)) {
    if (isChain(keys)) push("plane", keys[keys.length - 1], n / 3);
  }
  for (const k of keys) {
    if (cnt.get(k) < 4) continue;
    const rest = new Map(cnt);
    rest.set(k, rest.get(k) - 4);
    if (rest.get(k) === 0) rest.delete(k);
    const restCount = n - 4;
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
    if (n < per * 2 || n % per !== 0) continue;
    const k = n / per;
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
function describePattern(p) {
  const name = DDZ_KIND_NAME[p.kind];
  return name;
}
export {
  DDZ_KIND_NAME,
  analyze,
  analyzeValues,
  beats,
  ddzValue,
  ddzValueLabel,
  describePattern,
  preferredPattern,
  resolvePlay
};
