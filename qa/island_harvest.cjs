/* Deterministic production cases the real dice won't reliably cover. */
const assert = require('node:assert/strict');
global.window = {};
require('../static/js/island_harvest.js');
const { project } = window.IslandHarvest;
const board = {
  players: [{}, {}, {}],
  seat: 0,
  robber: 4,
  bank: { ore: 19, brick: 19, sheep: 19, wood: 19, wheat: 19 },
  buildings: [{ owner: 0, city: true }, null, { owner: 1 }, { owner: 0 }, { owner: 2 }],
  hexes: [
    { terrain: 'ore', num: 6 },
    { terrain: 'ore', num: 6 },
    { terrain: 'wheat', num: 8 },
    { terrain: 'sheep', num: 3 },
    { terrain: 'desert', num: 0 },
  ],
  rolls: [0, 1, 0, 0, 4, 0, 2, 0, 0, 0, 0],
};
const vertices = [[0, 2], [3], [3], [4], []];
const initial = JSON.stringify(board);
let checked = 0;
for (const robber of [0, 1, 2, 3, 4])
  for (let ore = 0; ore <= 5; ore++)
    for (const wheat of [0, 1, 19]) {
      const p = { ...board, robber, bank: { ...board.bank, ore, wheat } };
      const before = JSON.stringify(p);
      const calc = project(p, vertices);
      assert.equal(calc.count, 7);
      assert.equal(
        calc.dice.reduce((s, x) => s + x.weight, 0),
        36,
      );
      // When multiple players claim scarce ore nobody can take any of it.
      // With one claimant that player receives up to the remaining supply.
      const mine6 = robber === 0 ? Math.min(1, ore) : robber === 1 ? (ore >= 3 ? 2 : 0) : ore >= 4 ? 3 : 0;
      const other6 = robber !== 0 && ore >= (robber === 1 ? 3 : 4) ? 1 : 0;
      const mine8 = robber === 2 || !wheat ? 0 : 1;
      const six = calc.dice[4],
        eight = calc.dice[6];
      assert.equal(six.mine, mine6);
      assert.equal(six.gains[1].ore, other6);
      assert.equal(eight.mine, mine8);
      assert.equal(calc.gross, 5 * (mine6 + mine8));
      assert.equal(calc.coverage, (mine6 ? 5 : 0) + (mine8 ? 5 : 0));
      assert.equal(six.blocked.includes('ore'), robber !== 0 && ore < (robber === 1 ? 3 : 4));
      assert.equal(calc.dice[5].mine, 0);
      const city = project(p, vertices, { type: 'city', at: 3 });
      assert.equal(city.dice[6].mine, robber === 2 ? 0 : Math.min(2, wheat));
      assert.equal(city.buildings[3].city, true);
      assert.equal(JSON.stringify(p), before);
      checked++;
    }
assert.equal(JSON.stringify(board), initial);
console.log('OK', checked, 'boards, previews, blocked by robber or bank, repeated pips');
