/* Run against a local hall. Default games exercise late arrivals and rematches.
 * All cases: node qa/round_late.cjs score tetris billiards icepop snake tank drones */
'use strict';
const { run, failure, table, seat, wait, assert } = require('./play_local.cjs');

async function history(p, labels) {
  await p.hit('.room-more');
  await p.hit('[data-open-rounds]');
  await p.waitForSelector(labels.length ? '.rounds-list' : '.rounds-empty');
  assert.deepEqual(await p.locator('.rounds-flag').allTextContents(), labels);
  await p.hit('.sheet-x');
}

async function drones(browser) {
  const { p, q, all, start, until, stop } = await table(browser, 'drones', ['desktop', 'phone']);
  // Both pilots build one scout at home. No casualties, captured objectives
  // or HQ damage, so the clock must award a draw to both authenticated seats.
  await p.send('set_options', {
    mode: 'classic',
    terrain: 'proving-grounds',
    limit: 120,
    opener: 'airwing',
    sight: 'open',
  });
  await until(() => Hub.getState().game.options.limit === 120);
  await start();
  await until(() => Hub.getState().game.battle);
  await all(async (t) => {
    await t.hit('[data-dtab=air]');
    await t.hit('[data-order=scout]');
    await t.snap('drones-hold');
  });
  await until(() => Hub.getState().game.phase === 'ended', null, 150000);
  await all(async (t) => {
    const s = await t.state();
    assert.equal(s.game.battle.reason, 'time');
    assert.equal(s.game.battle.winner, -1);
    assert.deepEqual(s.rounds, { n: 1, badge: 'tie', celebrate: false });
    await history(t, ['平局']);
    await t.snap('drones-draw');
  });
  await q.reload();
  await q.waitForSelector('.dr-end');
  await history(q, ['平局']);
  await stop();
  console.log('drones', 'two-minute draw, no extra record on reload');
}

async function ledger(browser) {
  const { p, q, start, until } = await table(browser, 'score', ['desktop', 'phone']);
  await p.send('set_options', { order: 'low' });
  await until(() => Hub.getState().game.options.order === 'low');
  await start();
  await p.hit('.ft-stat:nth-child(1) [data-num="1"]');
  await until(() => Hub.getState().game.classic.players[0].score === 1);
  await p.hit('.ft-stat:nth-child(2) [data-num="5"]');
  await until(() => Hub.getState().game.classic.players[1].score === 5);
  await p.hit('[data-ft=end]');
  await p.hit('[data-ft=yes]');
  await until(() => Hub.getState().game.phase === 'ended');
  const previous = await p.state();
  const report = async () => {
    await p.waitForSelector('.ft-outcome h3');
    assert.equal(await p.innerText('.ft-outcome h3'), previous.players[0].name + ' 获胜');
    assert.equal(await p.locator('.ft-scores > div').count(), 2);
    assert.deepEqual((await p.g()).classic.players, previous.game.classic.players);
  };
  await report();
  const guest = await seat(browser, 'small', 2);
  await guest.join(previous.code);
  await guest.waitForSelector('[data-waiting-next]');
  await p.until(() => Hub.getState().players.length === 3);
  await report();
  await p.hit('.seat-edit');
  await p.hit('.seat-ops .danger-soft');
  await q.waitForSelector('#home-name');
  await p.reload();
  await report();
  await p.hit('[data-ft=print]');
  await p.waitForSelector('.print-art');
  await p.snap('ledger-previous');
  await p.hit('.sheet-x');
  await p.hit('[data-ft=again]');
  await guest.waitForSelector('.ft-stat');
  const next = await guest.state();
  assert.equal(next.rounds, null);
  assert.deepEqual(next.game.classic.players.map((t) => t.id), [previous.you, next.you]);
  assert.deepEqual(next.game.classic.players.map((t) => t.score), [0, 0]);
  await Promise.all([p, q, guest].map((t) => t.dispose()));
  console.log('score', 'old standings survive a join, a removal and a reload, new roster for rematch');
}

const endSelector = {
  tetris: '#t-final',
  billiards: '.pq-end',
  icepop: '.ic-end',
  snake: '#sn-final',
  tank: '#tk-final',
};

async function finishRound(p, key) {
  if (key === 'billiards') await p.hit('[data-pq=rules][data-value=practice]');
  if (key === 'icepop') await p.hit('[data-ic=rows][data-choice="7"]');
  if (key === 'snake' || key === 'tank') {
    await p.hit(key === 'snake' ? '[data-arcade-option=duration-30]' : '[data-arcade-option=target_kills-3]');
    await p.send('fill_ai');
    await p.until(() => Hub.getState().players.length === 2);
  }
  await p.hit('.launch-btn');
  await p.until(() => Hub.getState().game.phase === 'playing');
  if (key === 'tetris' || key === 'icepop') {
    await p.waitForSelector(key === 'tetris' ? '#t-cv' : '.av-ice');
    for (let i = 0; i < 50; i++) {
      if (await p.evaluate(() => Hub.getState().game.phase === 'ended')) break;
      await p.keyboard.press('Space');
      await wait(key === 'tetris' ? 140 : 760);
    }
  } else if (key === 'billiards') {
    await p.hit('.pq-match [data-guide]');
    await p.hit('[data-resign]');
    await p.hit('[data-resign][data-again]');
  }
  await p.waitForSelector(endSelector[key], { timeout: key === 'tank' ? 320000 : 45000 });
  assert.equal((await p.state()).rounds.n, 1);
}

async function lateArrival(browser, key) {
  assert(Object.hasOwn(endSelector, key), 'unknown title');
  const p = await seat(browser, 'desktop');
  await p.open(key);
  await finishRound(p, key);
  const previous = await p.state();
  const q = await seat(browser, 'phone', 1);
  await q.join(previous.code);
  const both = (fn) => Promise.all([p, q].map(fn));
  for (let i = 0; i < 2; i++) {
    if (i) await both((t) => t.reload());
    await p.waitForSelector(endSelector[key]);
    await q.until(() => window.Hub?.getState()?.game?.waiting_next);
    await q.waitForSelector('#game-stage[data-phase=ended] [data-waiting-next]');
    assert.match(await q.innerText('#game-stage'), /等房主开下一局/);
    const [host, guest] = await both((t) => t.state());
    assert.equal(host.you, previous.you);
    assert.deepEqual(host.rounds, previous.rounds);
    assert.equal(guest.rounds, null);
    assert.deepEqual(guest.game, { phase: 'ended', waiting_next: true });
    assert.doesNotMatch(await q.innerText('#game-stage'), /保存战报|undefined/);
    if (key === 'tetris') assert.deepEqual(host.game.players, previous.game.players);
  }
  await both((t) => t.snap('late-' + key, true));
  await history(q, []);
  if (key === 'billiards') {
    assert.equal((await p.g()).options.rules, 'practice');
    await p.hit('.result-line button');
    await both((t) => t.waitForSelector('.pq-match'));
    assert.equal((await q.g()).options.rules, 'short');
    assert.deepEqual((await q.g()).seats, [previous.you, (await q.state()).you]);
    await p.hit('.room-back');
    await both((t) => t.waitForSelector('.lobby-hero'));
  }
  // Switch into a smaller table. Any filler bot must yield to the new guest.
  await p.evaluate(() => Hub.doSwitch('connect4'));
  await both((t) => t.until(() => Hub.getState().game.subgame === 'connect4'));
  await both((t) => t.waitForSelector('.lobby-hero'));
  await p.hit('.launch-btn');
  await both((t) => t.waitForSelector('.c4-col'));
  for (let i = 0; i < 7; i++) {
    const s = await p.state();
    const turn = s.game.cur_pid === s.you ? p : q;
    await turn.hit('.c4-col:nth-child(' + (1 + (i % 2)) + ')');
    await both((t) => t.until((n) => Hub.getState().game.move_count === n, i + 1));
  }
  await both((t) => t.until(() => Hub.getState().game.phase === 'ended'));
  assert.equal((await p.state()).rounds.n, 2);
  const guest = await q.state();
  assert.equal(guest.rounds.n, 1);
  assert(!guest.game.waiting_next);
  await history(q, [guest.game.winner.id === guest.you ? '获胜' : '已完成']);
  await both((t) => t.dispose());
  console.log(key, 'host report retained, guest waits through reload, one new result after switch');
}

run(async (browser) => {
  const games = process.argv.slice(2);
  for (const key of games.length ? games : ['score', 'tetris', 'billiards', 'icepop']) {
    if (key === 'drones') await drones(browser);
    else if (key === 'score') await ledger(browser);
    else await lateArrival(browser, key);
  }
}).catch(failure);
