/* Start the hall on loopback, then run node qa/session_switch.cjs.
 * An optional list of case names runs a subset. Browser profiles never share
 * credentials except when two tabs intentionally share a single profile. */
'use strict';
const { run, table, seat, host, assert, failure, errors } = require('./play_local.cjs');

const code = (p) => p.evaluate(() => Hub.getState().code);
const identity = (p) => p.evaluate(() => Hub.getState().you);
const join = '.join-prompt button[type=submit]';
const label = '.join-preview h2';

async function invitation(p) {
  await p.hit('.room-title');
  const url = new URL(await p.inputValue('.invite-card textarea'));
  assert.equal(url.origin, new URL(host).origin);
  assert.equal(url.searchParams.get('join'), await code(p));
  await p.hit('.sheet-x');
  return url.href;
}

async function resume(p, title) {
  await p.waitForSelector('.resume-title:text-is("' + title + '")');
  assert.equal(await p.locator('.resume-bar').count(), 1);
}

async function visibleInvite(b, immediately) {
  const p = await seat(b, 'desktop');
  const q = await seat(b, 'phone', 1);
  await p.open('gomoku');
  await q.goto(await invitation(p));
  await q.bringToFront();
  await q.waitForSelector(label + ':text-is("五子棋")');
  const nick = '.join-prompt input[name=nick]';
  await q.fill(nick, '等朋友换个游戏');
  await p.hit('.board-tabs [onclick*=xiangqi]');
  await p.until(() => Hub.getState().game.subgame === 'xiangqi');
  if (immediately) {
    // A tap on the previous preview must not join a different game.
    assert.equal(await q.innerText(label), '五子棋');
    await q.hit(join);
  }
  await q.until(
    () => !!Hub.getState() || document.querySelector('.join-preview h2')?.textContent === '中国象棋',
    undefined,
    9500,
  );
  assert.equal(await q.locator('.join-prompt').count(), 1, 'changed game needs a fresh tap');
  assert.equal(await q.innerText(label), '中国象棋');
  assert.equal(await q.inputValue(nick), '等朋友换个游戏');
  assert.equal(await p.evaluate(() => Hub.getState().players.length), 1);
  await q.snap(immediately ? 'invite-retap' : 'invite-refresh');
  await q.hit(join);
  await q.waitForSelector('.lobby-hero');
  assert.equal(await q.innerText('.room-title strong'), '中国象棋');
  await p.until(() => Hub.getState().players.length === 2);
  await Promise.all([p.dispose(), q.dispose()]);
}

async function options(b) {
  const { p, q, start } = await table(b, 'xiangqi', ['desktop', 'phone']);
  const menu = '.room-options';
  const tool = (title) => menu + ' .room-tool:has-text("' + title + '")';
  const leave = tool('离开并让座');
  await q.hit('.room-more');
  await q.waitForSelector(leave);
  await start();
  await q.waitForSelector('.board-surface');
  // Closing the sheet and updating it in place are both valid.
  assert.equal(await q.isVisible(leave), false, 'guest must not be offered release during play');
  assert.equal(await q.isVisible(menu + ' [data-vote-link]'), false);
  if (await q.isVisible(menu)) await q.hit(menu + ' .sheet-x');
  await p.hit('.room-back');
  await q.waitForSelector('.lobby-hero');
  await q.hit('.room-more');
  await q.waitForSelector(leave);
  await p.hit('.seat-edit');
  await p.hit('.seat-ops .teal');
  await q.until(() => Hub.getState().host_id === Hub.getState().you);
  if (!(await q.isVisible(menu))) await q.hit('.room-more');
  await q.waitForSelector(tool('换游戏'));
  assert.equal(await q.isVisible(leave), false, 'new host cannot release the host seat');
  await q.snap('received-control');
  await q.hit(menu + ' .sheet-x');
  await p.hit('.room-more');
  await p.hit(leave);
  await p.waitForSelector('#home-name');
  await q.until(() => Hub.getState().players.length === 1);
  assert.equal(await p.locator('.resume-bar').count(), 0);
  await Promise.all([p.dispose(), q.dispose()]);
}

async function forget(b) {
  const { p, q } = await table(b, 'connect4', ['desktop', 'phone']);
  const link = await invitation(p);
  await q.hit('.room-home');
  await resume(q, '四子棋');
  await p.until(() => Hub.getState().players.some((s) => !s.connected));
  q.removeAllListeners('dialog');
  const prompts = [];
  q.on('dialog', (d) => {
    prompts.push(d.type());
    return prompts.length === 1 ? d.dismiss() : d.accept();
  });
  const forget = '[aria-label=忘记上次房间]';
  await q.hit(forget);
  assert.deepEqual(prompts, ['confirm']);
  await resume(q, '四子棋');
  await q.hit(forget);
  assert.deepEqual(prompts, ['confirm', 'confirm']);
  await q.waitForSelector('.resume-bar', { state: 'detached' });
  // Forgetting the local seat must not release someone else's room slot.
  await q.goto(link);
  await q.waitForSelector('.room-availability:has-text("房间已满")');
  assert.equal(await p.locator('.lobby-chip.is-off').count(), 1);
  await Promise.all([p.dispose(), q.dispose()]);
}

async function rooms(b) {
  const { p, q } = await table(b, 'connect4', ['desktop', 'phone']);
  const link = await invitation(p), guest = await identity(q);
  await q.hit('.room-home');
  await resume(q, '四子棋');
  await q.selectOption('#party-size', '1');
  await q.hit('[data-solo=gomoku]');
  await q.waitForSelector('.board-surface');
  assert.equal(await q.evaluate(() => Hub.getState().players.filter((s) => s.is_ai).length), 1);
  const solo = await code(q), owner = await identity(q);
  await q.hit('.room-home');
  await resume(q, '五子棋');
  await q.goto(link);
  await q.waitForSelector(join + ':has-text("继续游戏"):enabled');
  await q.snap('resume-older-seat');
  await q.hit(join);
  await q.waitForSelector('.lobby-hero');
  assert.equal(await identity(q), guest);
  await p.until(() => Hub.getState().players.length === 2 && Hub.getState().players.every((s) => s.connected));
  await q.hit('.room-home');
  await resume(q, '四子棋');
  await q.reload();
  await resume(q, '四子棋');
  await q.join(solo);
  await q.waitForSelector('.board-surface');
  assert.equal(await identity(q), owner);
  assert.equal(await code(q), solo);
  await q.hit('.room-home');
  await resume(q, '五子棋');
  await Promise.all([p.dispose(), q.dispose()]);
}

async function tabs(b) {
  const { p, q } = await table(b, 'connect4', ['desktop', 'phone']);
  const guest = await identity(q);
  const second = await q.context().newPage();
  second.setDefaultTimeout(9000);
  second.on('pageerror', (e) => errors.push('second tab ' + e.message.slice(0, 120)));
  second.on('dialog', (d) => d.accept());
  await second.route('**/*', (r) => {
    const url = new URL(r.request().url());
    return url.origin === new URL(host).origin || ['data:', 'blob:'].includes(url.protocol)
      ? r.continue() : r.abort();
  });
  await second.goto(host);
  await resume(second, '四子棋');
  assert.equal(await identity(q), guest, 'a fresh tab must not take over automatically');
  await second.tap('.resume-bar .teal');
  await second.waitForSelector('.lobby-hero');
  await q.waitForSelector('#home-name');
  assert.equal(await identity(second), guest);
  await q.reload();
  await resume(q, '四子棋');
  assert.equal(await identity(second), guest);
  await q.hit('.resume-bar .teal');
  await q.waitForSelector('.lobby-hero');
  await second.waitForSelector('#home-name');
  assert.equal(await identity(q), guest);
  await p.until(() => Hub.getState().players.length === 2 && Hub.getState().players.every((s) => s.connected));
  await Promise.all([p.dispose(), q.dispose()]);
}

async function offline(b) {
  const { p, q, start, phase, stop } = await table(b, 'gomoku', ['phone', 'desktop']);
  await start();
  await q.hit('.board-actions button:has-text("认输")');
  await phase('ended');
  await q.hit('.room-home');
  await resume(q, '五子棋');
  await p.until(() => Hub.getState().players.some((s) => !s.connected));
  const warnings = [];
  p.removeAllListeners('dialog');
  p.on('dialog', (d) => {
    warnings.push(d.message());
    return d.dismiss();
  });
  await p.hit('button:has-text("再来一局")');
  const select = 'select[aria-label=切换棋种]';
  await p.selectOption(select, 'xiangqi');
  assert.equal(warnings.length, 2, 'switching also starts a new game');
  for (const text of warnings) assert.match(text, /离线/);
  assert.deepEqual(await p.evaluate(() => {
    const game = Hub.getState().game;
    return [game.phase, game.subgame];
  }), ['ended', 'gomoku']);
  await q.hit('.resume-bar .teal');
  await p.until(() => Hub.getState().players.every((s) => s.connected));
  await p.selectOption(select, 'xiangqi');
  await phase('playing');
  assert.equal(warnings.length, 2, 'both participants are back');
  assert.equal(await q.innerText('.room-title strong'), '中国象棋');
  p.removeAllListeners('dialog');
  p.on('dialog', (d) => d.accept());
  await stop();
}

const cases = {
  preview: (b) => visibleInvite(b, false),
  retap: (b) => visibleInvite(b, true),
  options, forget, rooms, tabs, offline,
};
run(async (b) => {
  const names = process.argv.slice(2);
  for (const name of names.length ? names : Object.keys(cases)) {
    assert(Object.hasOwn(cases, name), 'Unknown case ' + name);
    await cases[name](b);
    console.log('PASS session_switch', name);
  }
}).catch(failure);
