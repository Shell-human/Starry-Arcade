/* Independent counting oracle. Physical stones are distinct, but every
 * subset with the right size is equally likely. Only the visible totals go to the kit. */
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../static/js/spell_kit.js');
const { pair, impact } = window.SpellKit;
let seed = 101;
function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed >>> 8) % n;
}
let examples = 0,
  sets = 0,
  hits = 0;
for (let i = 0; i < 450; i++) {
  const odds = Array.from({ length: 8 }, (_, j) => ({ spell: j + 1, unknown: random(Math.min(4, j + 2)) }));
  const excluded = [random(8) + 1];
  if (i % 3 === 0) excluded.push(random(8) + 1);
  const possible = odds.flatMap(({ spell, unknown }) =>
    Array(excluded.includes(spell) ? 0 : unknown).fill(spell),
  );
  if (possible.length < 5 || possible.length > 17) continue;
  for (let r = 2; r <= 5; r++) {
    const v = {
      seat: 1,
      players: [{}, { rackCount: r }],
      castThisTurn: 5 - r,
      chainMin: i % 4 === 0 ? random(6) + 2 : null,
      odds,
      excluded,
    };
    const tallies = Array.from({ length: 9 }, () => Array(9).fill(0));
    const first = Array(9).fill(0),
      chosen = Array(9).fill(0);
    let total = 0;
    function visit(k, left) {
      if (left) {
        for (let j = k; j <= possible.length - left; j++) {
          chosen[possible[j]]++;
          visit(j + 1, left - 1);
          chosen[possible[j]]--;
        }
        return;
      }
      total++;
      for (let a = 1; a <= 8; a++)
        if (chosen[a]) {
          first[a]++;
          for (let b = a; b <= 8; b++) if (chosen[b] > (a === b ? 1 : 0)) tallies[a][b]++;
        }
    }
    visit(0, r);
    sets += total;
    for (let a = 1; a <= 8; a++)
      for (let b = 1; b <= 8; b++) {
        examples++;
        const both = tallies[a][b];
        const q = pair(v, a, b);
        if (!first[a] || !first[b] || a > b || a < v.chainMin) assert.equal(q, null);
        else assert.deepEqual(q, { both, total, chance: both / total, next: both / first[a] });
      }
    assert.equal(pair({ ...v, castThisTurn: 4 }, 7, 8), null);
    assert.equal(pair({ ...v, players: [{}, { rackCount: 1 }] }, 7, 8), null);
  }
}
for (let n = 2; n <= 5; n++)
  for (let seat = 0; seat < n; seat++)
    for (const life of [3, 6])
      for (const secretCount of [0, 4]) {
        const v = { seat, secretCount, players: Array.from({ length: n }, () => ({ life })) };
        const all = v.players.map((_, i) => i).filter((i) => i !== seat);
        const next = (seat + 1) % n,
          prev = seat === 0 ? n - 1 : seat - 1;
        const harm = [[], all, all, [], [], [next, prev], [next], [prev], []];
        for (let spell = 1; spell <= 8; spell++) {
          for (let i = 0; i < n; i++) {
            const self = i === seat;
            const expected = harm[spell].includes(i)
              ? 'hurt'
              : self && life !== 6 && [2, 3, 8].includes(spell)
                ? 'heal'
                : self && secretCount && spell === 4
                  ? 'gain'
                  : undefined;
            assert.equal(impact(v, { type: 'cast', spell }, i)?.kind, expected);
            hits++;
          }
        }
        assert.equal(impact(v, { type: 'stop' }, seat), null);
      }
assert(examples > 20000 && sets > 80000);
console.log('eligible and rejected pairs', examples, 'physical subsets', sets, 'target cases', hits);
