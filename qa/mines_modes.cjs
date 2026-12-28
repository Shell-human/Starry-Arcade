'use strict';
// The QA player only sees the browser's public grid. No server state or
// mine locations. Race and challenge keep the hint UI unavailable.
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const { run, table, wait, assert, out, failure } = require('./play_local.cjs');
const box = { window: { Hub: { esc: String }, GameRenderers: {} } };
const source = fs.readFileSync(path.join(__dirname, '../static/js/g_mines.js'), 'utf8');
vm.runInNewContext(
  source.replace(/function deduction\(g\)\s*\{/, 'window.decide=deduction; function deduction(g){'),
  box,
);
const cell = (r, c) => '.ms-cell[data-r="' + r + '"][data-c="' + c + '"]';
function boundary(g) {
  for (let r = 0; r < g.h; r++)
    for (let c = 0; c < g.w; c++) {
      const v = g.grid[r][c];
      if (v < 1) continue;
      const unknown = [];
      for (let y = r - 1; y <= r + 1; y++)
        for (let x = c - 1; x <= c + 1; x++) if (g.grid[y]?.[x] === -1) unknown.push([y, x]);
      if (unknown.length > v) return { r, c, v, unknown };
    }
}
async function preview(p, q, until) {
  await p.hit(cell(5, 5));
  await until(() => Hub.getState().game.started_at > 0);
  const before = await q.g(),
    b = boundary(before);
  if (!b) return false;
  const target = await q.pos(cell(b.r, b.c));
  await q.touch('Start', target);
  await wait(490);
  assert.equal(await q.locator('[data-ms-brush=need]').count(), b.unknown.length);
  await q.snap('count');
  for (const [y, x] of b.unknown.slice(0, b.v)) await p.click(cell(y, x), { button: 'right' });
  await until((n) => Object.keys(Hub.getState().game.flag_owners).length === n, b.v);
  await q.touch('End');
  await wait(150);
  const changed = await q.g();
  for (const [y, x] of b.unknown.slice(b.v)) assert.equal(changed.grid[y][x], -1);
  await q.touch('Start', target);
  assert.equal(await q.locator('[data-ms-brush=open]').count(), b.unknown.length - b.v);
  await q.snap('scope');
  await q.touch('Cancel');
  await wait(120);
  assert.equal(await q.locator('[data-ms-brush]').count(), 0);
  assert.deepEqual((await q.g()).grid, changed.grid);
  await q.drag(target, await q.pos(cell(0, 0)));
  await wait(120);
  assert.deepEqual((await q.g()).grid, changed.grid);
  return true;
}
async function main(browser) {
  const { p, q, start, until, phase, stop } = await table(browser, 'minesweeper', ['desktop', 'phone']);
  await p.hit('button:has-text("初级 12")');
  await until(() => Hub.getState().game.options.diff === 'easy');
  let seen = false;
  for (let round = 0; !seen && round < 4; round++) {
    await start();
    seen = await preview(p, q, until);
    await p.send('back_to_lobby');
    await phase('lobby');
  }
  assert(seen, 'no numbered boundary in four fields');
  const runs = [];
  for (const [mode, label, layout] of [
    ['race', '竞速抢分', 'side'],
    ['challenge', '限时挑战', 'small'],
  ]) {
    await q.orient(layout);
    await p.hit('button:has-text("' + label + '")');
    await until((m) => Hub.getState().game.options.mode === m, mode);
    await start();
    await phase('playing');
    assert(!(await q.locator('[data-hint]').isVisible()));
    const initial = await p.state();
    await q.hit(cell(5, 5));
    await until(() => Hub.getState().game.started_at > 0);
    let random = 0,
      proof = 0;
    for (let i = 0; i < 180; i++) {
      const g = await p.g();
      if (g.phase === 'ended') break;
      const usable = g.players.map((a) => a.stun_ms === 0);
      if (!usable.some(Boolean)) {
        await wait(Math.min(...g.players.map((a) => a.stun_ms)) + 120);
        continue;
      }
      const t = usable[i % 2] ? [p, q][i % 2] : [q, p][i % 2];
      const deduction = box.window.decide(g);
      if (deduction) proof++;
      else random++;
      const index = deduction?.i ?? g.grid.flat().indexOf(-1);
      assert(index >= 0);
      const r = Math.floor(index / g.w),
        c = index % g.w,
        v = g.grid[r][c];
      const loc = cell(r, c);
      if (deduction?.bomb) {
        if (t.phone) {
          await t.hit('button:has-text("插旗")');
          await t.hit(loc);
          await t.hit('button:has-text("挖掘")');
        } else await t.click(loc, { button: 'right' });
      } else await t.hit(loc);
      await until(([r, c, v]) => Hub.getState().game.grid[r][c] !== v, [r, c, v]);
    }
    await phase('ended');
    const final = await p.state(),
      g = final.game;
    assert(!g.winner.timeout);
    assert.equal(g.grid.flat().filter((v) => v >= 0).length, g.safe_total);
    if (mode === 'challenge') assert(g.elapsed <= 90);
    const best = Math.max(...g.players.map((n) => n.points));
    const winners = g.players.filter((n) => mode !== 'race' || n.points === best).map((n) => n.id);
    assert.deepEqual([...g.winner.ids].sort(), [...winners].sort());
    for (const n of final.players) {
      const prev = initial.players.find((s) => s.id === n.id).score;
      assert.equal(n.score - prev, winners.includes(n.id) ? 10 : 0);
    }
    await p.snap(mode);
    await q.snap(mode, true);
    const result = { mode, winners: winners.length, seconds: g.elapsed, proof, random };
    runs.push(result);
    console.log('PASS', result);
    await p.send('back_to_lobby');
    await phase('lobby');
  }
  fs.writeFileSync(path.join(out, 'modes.json'), JSON.stringify(runs, null, 2));
  await stop();
}
run(main).catch(failure);
