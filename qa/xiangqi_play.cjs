'use strict';
// Double cannon mates in both orientations and a threefold repetition.
// Each move is physically selected and confirmed in two separate profiles.
const { run, table, wait, assert, out, failure } = require('./play_local.cjs');
const path = require('node:path'),
  fs = require('node:fs');
const lines = [
  '7774 3848 7434 3646 3424 3242 6454 3040 5444 4858 4443 4050 7174',
  '9170 2124 6050 2464 6252 6474 6656 3444 6858 4454 5040 5455 5848 2724',
  '9776 0122 7697 2201 9776 0122 7697 2201',
];
async function main(browser) {
  const { p, q, all, start, turn, phase, until, stop } = await table(browser, 'xiangqi', [
    'desktop',
    'phone',
  ]);
  const report = [];
  for (const [i, line] of lines.entries()) {
    const sequence = line.split(' ');
    await q.orient(['phone', 'side', 'small'][i]);
    await start();
    if (!i)
      await all(async (t) => {
        await t.hit('.board-options');
        await t.hit('.board-settings [name=confirm]');
        await t.hit('.board-settings [data-apply]');
      });
    const seats = (await p.g()).players;
    for (const [index, move] of sequence.entries()) {
      const t = await turn(),
        g = await t.g();
      const [a, b, y, x] = [...move].map(Number),
        flip = g.my_side === 1;
      const square = (r, c) =>
        t.pos('#xq-cv', (46 + (flip ? 8 - c : c) * 46) / 460, (48 + (flip ? 9 - r : r) * 46) / 510);
      const from = await square(a, b),
        to = await square(y, x);
      const j = g.legal_moves.findIndex((m) => m.join('') === move);
      assert(j >= 0, 'fixture must be legal');
      if (index % 3 === 0) await t.drag(from, to);
      else {
        await t.at(from);
        await t.at(to);
      }
      const label = g.legal_labels[j];
      assert.equal(await t.locator('#board-confirm').textContent(), '确认 ' + label);
      await t.hit('#board-confirm');
      await until((k) => Hub.getState().game.move_count === k, index + 1);
      assert.equal((await t.g()).last_detail.notation, label);
    }
    await phase('ended');
    await wait(260);
    const end = await p.g();
    if (i < 2) {
      assert.equal(end.winner.id, seats.find((s) => s.side === i).id);
      assert.equal(end.last_detail.check, true);
      assert(end.last_msg.includes('将死'));
    } else {
      assert.equal(end.winner.id, null);
      assert(end.last_msg.includes('和棋'));
    }
    await all((t) => t.snap('natural-' + i, true));
    await q.hit('.xq-notes summary');
    await q.hit('[data-xq-ply="1"]');
    assert.equal(await q.locator('.board-review input').inputValue(), '1');
    assert((await q.locator('.board-info span').innerText()).includes(end.notation[0]));
    await q.hit('[data-xq-ply="' + sequence.length + '"]');
    assert.equal(await q.locator('.board-review input').inputValue(), String(sequence.length));
    const result = { plies: end.move_count, winnerSide: i < 2 ? i : null, closing: end.notation.at(-1) };
    console.log('PASS xiangqi', result);
    report.push(result);
  }
  fs.writeFileSync(path.join(out, 'xiangqi.json'), JSON.stringify(report, null, 2));
  await stop();
}
run(main).catch(failure);
