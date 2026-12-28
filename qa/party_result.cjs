/* Catch a late seat replacing the last clue-giver in a completed round.
 * Use a fresh page load so the client cannot rely on an old rendered board. */
'use strict';
const { run, table, assert, failure } = require('./play_local.cjs');

async function wave(b) {
  const { p, sides, until, phase, start, lookup } = await table(
    b, 'wavelength', ['desktop', 'phone', 'phone', 'phone'],
  );
  await p.send('set_options', { mode: 'versus', target_score: 6, intercept: false });
  await until(() => Hub.getState().game.options.target_score === 6);
  await start();
  const hostId = await p.evaluate(() => Hub.getState().you);
  const home = (await p.g()).players.find((player) => player.id === hostId).team;
  // Only the guests' team hits the target. Whichever side opens, the last
  // clue-giver is a guest and the winning team has two perfect rounds.
  for (let i = 0; i < 4; i++) {
    const game = await p.g();
    if (game.phase === 'ended') break;
    const seat = game.players.find((player) => player.is_psychic);
    const psychic = lookup(seat.id);
    const tuner = lookup(game.players.find((player) => player.team === seat.team && !player.is_psychic).id);
    const target = (await psychic.g()).target;
    const value = seat.team === home ? (target > 50 ? 0 : 100) : target;
    await psychic.send('give_clue', { clue: '春天的花园' });
    await phase('guess');
    await tuner.send('move_dial', { value });
    await until((n) => Hub.getState().game.dial === n, value);
    await tuner.send('lock_guess', { expected: value });
    await phase('reveal');
    await p.send('next_round');
    await until(() => ['clue', 'ended'].includes(Hub.getState().game.phase));
  }
  await phase('ended');
  const before = await p.g();
  const seat = before.players.find((player) => player.is_psychic);
  const victim = lookup(seat.id);
  assert.equal(seat.team, before.winner.team);
  assert(victim !== p, 'the final clue-giver must be a guest');
  const keep = sides.find((side) => side !== p && side !== victim);
  await p.hit('.seat-edit[aria-label="管理' + seat.name + '"]');
  await p.hit('.seat-ops .danger-soft');
  await p.until(() => Hub.getState().players.length === 3);
  await victim.waitForSelector('#home-name');
  const room = await p.evaluate(() => Hub.getState().code);
  await victim.join(room);
  await victim.waitForSelector('[data-waiting-next]');
  await p.until(() => Hub.getState().players.length === 4);
  await keep.reload();
  await keep.waitForSelector('#game-stage[data-phase=ended] .wl-outcome');
  await keep.snap('wave-return');
  const after = await keep.g();
  assert.deepEqual(after.players, before.players);
  assert.deepEqual(after.history, before.history);
  assert.deepEqual(after.winner, before.winner);
  assert.match(await keep.innerText('.wl-outcome b'), seat.team === 'red' ? /红/ : /蓝/);
  assert.deepEqual(await victim.g(), { phase: 'ended', waiting_next: true });
  await p.hit('button:has-text("再来一局")');
  await phase('clue');
  const next = (await victim.g()).players;
  assert(!next.some((player) => player.id === seat.id));
  assert(next.some((player) => player.id !== seat.id && player.name === seat.name));
  await Promise.all(sides.map((side) => side.dispose()));
  console.log('PASS wavelength guest replacement, phone reload, final round, rematch');
}
run(wave).catch(failure);
