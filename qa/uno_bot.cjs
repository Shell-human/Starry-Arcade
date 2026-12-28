// Live self-hosted games against the ordinary and tactical bot. Local tabs only.
'use strict';
const { run, table, wait, assert, out, failure } = require('./play_local.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const results = [];
async function round(browser, device, bot, reload) {
  const { p, start, stop } = await table(browser, 'uno', [device]);
  const style = `[data-k=bot][data-val="${bot}"]`;
  await p.hit(style);
  await p.until((bot) => Hub.getState().game.options.bot === bot, bot);
  assert.equal(await p.locator(style).getAttribute('aria-pressed'), 'true');
  for (const k of ['challenge', 'stack']) {
    await p.hit(`[data-k=${k}][data-val="1"]`);
    await p.until((k) => Hub.getState().game.options[k] === 1, k);
  }
  await p.snap('setup', true);
  await p.hit('button:has-text("添加 AI")');
  await p.until(() => Hub.getState().players.some((t) => t.is_ai));
  await start();
  await wait(720);
  const { you } = await p.state();
  const game = await p.g();
  const id = game.round_id;
  let rejoined = false,
    ordinary = 0,
    draw = 0,
    filtered = 0;
  for (let turn = 0; turn < 240; turn++) {
    await p.until(
      () => {
        const { game: g, you } = Hub.getState();
        return g.phase === 'ended' || g.cur_pid === you;
      },
      undefined,
      50000,
    );
    let g = await p.g();
    if (g.phase === 'ended') break;
    assert.equal(g.round_id, id);
    assert.equal(g.cur_pid, you);
    assert(!g.players.some((t) => t.hand));
    if (reload && !rejoined) {
      await p.reload();
      await p.waitForSelector('.unp-guide,.unp-question');
      const resumed = await p.g();
      assert.equal((await p.state()).you, you);
      assert.equal(resumed.step, g.step);
      assert.equal(resumed.round_id, id);
      assert.equal(await p.locator('.unp-dealing').count(), 0);
      rejoined = true;
      await p.snap('rejoined');
    }
    if (g.can_call_uno && g.hand.length === 2) {
      await p.hit('.unp-actions [data-u=call_uno]');
      await p.until(() => !Hub.getState().game.can_call_uno);
      g = await p.g();
    }
    const step = g.step;
    if (g.challenge) {
      await p.hit('[data-u=accept_four]');
    } else if (g.playable_ids.length) {
      if (await p.locator('.unp-filter').count()) {
        await p.hit('.unp-filter');
        assert.equal(await p.locator('[data-face]').count(), g.playable_ids.length);
        filtered++;
      }
      const card = g.hand.find((t) => g.playable_ids.includes(t.id));
      const [x, y] = await p.pos(`[data-face="${card.id}"]`, 0.27, 0.36);
      const target = await p.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('[data-face]')?.dataset.face,
        [x, y],
      );
      assert.equal(target, card.id);
      await p.at([x, y]);
      if (card.c === 'W') {
        await p.hit('[data-u=pick][data-tone="' + (g.hand.find((t) => t.c !== 'W')?.c || 'R') + '"]');
      }
      ordinary++;
    } else {
      await p.hit('.unp-actions [data-u=draw]');
      draw++;
    }
    await p.until((step) => Hub.getState().game.step > step, step);
  }
  const final = await p.g();
  assert.equal(final.phase, 'ended');
  assert.equal(final.players.length, 2);
  assert.equal(final.options.bot, bot);
  assert.equal(final.players.find((t) => t.id === final.winner.id).count, 0);
  await p.snap('over');
  await stop();
  const row = {
    device,
    bot,
    steps: final.step,
    won: final.winner.id === you,
    rejoined,
    ordinary,
    draw,
    filtered,
  };
  results.push(row);
  console.log(row);
}
run(async (b) => {
  for (const [device, bot] of [
    ['side', 1],
    ['desktop', 0],
    ['phone', 1],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(device)) continue;
    await round(b, device, bot, true);
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(results, null, 2));
}).catch(failure);
