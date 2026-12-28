/* Two browsers finish a normal game. Replace one seat, refresh the other,
 * and start again. No state is injected into the referee or the client. */
'use strict';
const { run, failure, table, seat, wait, assert } = require('./play_local.cjs');

async function finish(key, { p, all, until, turn }) {
  if (key === 'connect4') {
    let n = 0;
    for (const c of [1, 2, 1, 2, 1, 2, 1]) {
      await (await turn()).send('move', { c });
      await until((n) => Hub.getState().game.move_count === n, ++n);
    }
  } else if (key === 'blackjack') {
    await all((t) => t.send('bet', { amount: 35 }));
    await until(() => Hub.getState().game.phase !== 'betting');
    while ((await p.g()).phase === 'playing') {
      const id = (await p.g()).cur_pid;
      await (await turn()).send('stand');
      await until((id) => Hub.getState().game.cur_pid !== id, id);
    }
  } else if (key === 'uno') {
    for (let n = 0; n < 650; n++) {
      const g = await p.g();
      if (g.phase === 'ended') break;
      const actor = await turn(),
        self = await actor.g();
      if (self.playable_ids.length) {
        const count = (c) => self.hand.filter((x) => x.c === c).length;
        const color = ['R', 'G', 'B', 'Y'].sort((a, b) => count(b) - count(a))[0];
        await actor.send('play', { card_id: self.playable_ids[0], color });
      } else await actor.send(self.drawn_card_id ? 'pass' : 'draw');
      await until(
        (step) => Hub.getState().game.step !== step || Hub.getState().game.phase === 'ended',
        g.step,
      );
    }
  } else throw new Error(key);
  await until(() => Hub.getState().game.phase === 'ended');
  await wait(220);
}

async function verify(browser, key) {
  const group = await table(browser, key, ['phone', 'desktop']);
  const { p, q, start } = group;
  await start();
  await finish(key, group);
  const old = await p.state();
  const { players, winner } = old.game;
  assert.equal(players.length, 2);
  const gone = (await q.state()).you;
  await q.dispose();
  await p.until((id) => !Hub.getState().players.find((r) => r.id === id).connected, gone);
  await p.send('remove_player', { pid: gone });
  await p.until(() => Hub.getState().players.length === 1);
  assert.deepEqual((await p.g()).players, players);
  const fresh = await seat(browser, 'desktop', 2);
  await fresh.join(old.code);
  await fresh.waitForSelector('[data-waiting-next]');
  assert.deepEqual(
    Object.keys(await fresh.g()).sort(),
    key === 'connect4' ? ['phase', 'subgame', 'waiting_next'] : ['phase', 'waiting_next'],
  );
  await p.reload();
  await p.until(
    () =>
      window.Hub?.getState()?.game.phase === 'ended' &&
      document.querySelector('#game-stage[data-phase=ended]'),
  );
  await p.waitForSelector({ uno: '.unp-result', blackjack: '.bj-table', connect4: '.board-seat' }[key]);
  const state = await p.state();
  assert.deepEqual(state.game.players, players);
  assert.deepEqual(state.game.winner, winner);
  assert(!state.players.some((x) => x.id === gone));
  await p.snap(key + '-unchanged', true);
  await p.send('start_game');
  await fresh.until(() => !['ended', 'lobby'].includes(Hub.getState().game.phase));
  const g = await fresh.g();
  assert(!g.players.some((x) => x.id === gone));
  assert(g.players.some((x) => x.id === state.players[1].id));
  if (key === 'blackjack') assert.deepEqual(g.history, []);
  if (key === 'uno') assert(!Object.hasOwn(g.totals, gone));
  await p.send('back_to_lobby');
  await fresh.until(() => Hub.getState().game.phase === 'lobby');
  await Promise.all([p.dispose(), fresh.dispose()]);
  console.log(key, 'end, replace, refresh, public table and private next deal passed');
}

run(async (browser) => {
  const keys = process.argv.slice(2);
  for (const key of keys.length ? keys : ['blackjack', 'connect4', 'uno']) await verify(browser, key);
}).catch(failure);
