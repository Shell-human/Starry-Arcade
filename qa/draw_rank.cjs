/* Run against a local hall with node qa/draw_rank.cjs. */
'use strict';
const { run, failure, table, assert } = require('./play_local.cjs');

async function checkBoard(t, quiet) {
  await t.waitForSelector('.dg-result');
  const scores = (await t.g()).players.map(p => p.points).sort((a, b) => b - a);
  const places = scores.map(points => String(scores.indexOf(points) + 1));
  if (quiet) assert.deepEqual(places, ['1', '1']);
  assert.deepEqual(await t.locator('#dg-rank i').allTextContents(), places);
  assert.equal(await t.locator('#dg-rank .ink-right').count(), 0);
  assert.equal(await t.locator('#dg-rank .ink-me').count(), 1);
  return { scores, places };
}

run(async browser => {
  const { p, q, all, sides, lookup, start, stop, phase, until } =
    await table(browser, 'draw_guess', ['desktop', 'phone']);
  await p.selectOption('select[aria-label="轮数"]', '1');
  await until(() => Hub.getState().game.options.rounds === 1);
  for (const quiet of [false, true]) {
    await start();
    for (let turn = 0; turn < sides.length; turn++) {
      await phase('choosing');
      const artist = lookup((await p.g()).drawer_id);
      const guesser = sides.find(t => t !== artist);
      const word = (await artist.g()).word_choices[0];
      await artist.hit('[data-role=choice]');
      await phase('drawing');
      if (quiet) {
        // No guesses this round. Both players must occupy the same place.
        await p.hit('#dg-skip');
      } else {
        if (artist.phone && !artist.cd) await artist.hit('.draw-cv');
        else await artist.drag(await artist.pos('.draw-cv', .3, .35), await artist.pos('.draw-cv', .6, .65));
        await guesser.fill('#dg-guess', word);
        await guesser.hit('#dg-form button');
      }
      await phase('reveal');
      if (!quiet) assert.equal(await guesser.innerText('#dg-rank .ink-right i'), '✓');
    }
    await phase('ended');
    const result = await all(t => checkBoard(t, quiet));
    assert.deepEqual(result[0], result[1]);
    await all(t => t.snap(quiet ? 'draw-same-place' : 'draw-points'));
    await q.reload();
    assert.deepEqual(await checkBoard(q, quiet), result[0]);
    console.log(quiet ? 'tied' : 'scored', result[0]);
  }
  await stop();
}).catch(failure);
