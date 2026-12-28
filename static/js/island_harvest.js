/* The exact same production as the public island board: adjacent towns,
 * city multipliers, robber, and per-resource bank limits. Reading this panel
 * never consumes a die, asks the server for a turn or reveals a private hand. */
window.IslandHarvest = (() => {
  'use strict';
  const resources = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
  const row = () => Object.fromEntries(resources.map((k) => [k, 0]));
  const total = (m) => Object.values(m).reduce((a, b) => a + b, 0);
  const weight = (pips) => 6 - Math.abs(pips - 7);
  function place(v, choice) {
    if (!choice || !['settle', 'city'].includes(choice.type)) return v.buildings;
    const buildings = v.buildings.slice();
    buildings[choice.at] = { owner: v.seat, city: choice.type === 'city' };
    return buildings;
  }
  function project(v, vertices, choice) {
    const buildings = place(v, choice);
    const dice = Array.from({ length: 11 }, (_, i) => ({
      num: i + 2,
      weight: weight(i + 2),
      seen: v.rolls?.[i] || 0,
      gains: v.players.map(row),
      tiles: [],
      robber: null,
      scarce: [],
      blocked: [],
    }));
    for (const [i, h] of v.hexes.entries()) {
      if (!h.num || h.terrain === 'desert') continue;
      const roll = dice[h.num - 2];
      if (v.robber === i) {
        roll.robber = h.terrain;
        continue;
      }
      roll.tiles.push(i);
      for (const key of vertices[i]) {
        const house = buildings[key];
        if (house) roll.gains[house.owner][h.terrain] += house.city ? 2 : 1;
      }
    }
    let coverage = 0,
      gross = 0;
    for (const roll of dice) {
      for (const k of resources) {
        const want = roll.gains.reduce((n, m) => n + m[k], 0);
        if (want <= v.bank[k]) continue;
        const affected = roll.gains.filter((m) => m[k]);
        if (affected.length === 1) {
          affected[0][k] = v.bank[k];
          roll.scarce.push(k);
        } else {
          affected.forEach((m) => (m[k] = 0));
          roll.blocked.push(k);
        }
      }
      roll.mine = total(roll.gains[v.seat]);
      if (roll.mine) coverage += roll.weight;
      gross += roll.mine * roll.weight;
    }
    return { dice, coverage, gross, buildings, count: dice.reduce((s, d) => s + d.seen, 0) };
  }
  return { project };
})();
