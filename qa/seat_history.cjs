/* Loopback only. Never write a seat or token into the test log. */
'use strict';
const { seat, run, wait, assert, host, failure } = require('./play_local.cjs');
const { scan } = require('./access.cjs');
async function snap(p, what) {
  await wait(180);
  await p.snap(what);
  if (process.env.A11Y) {
    const result = await scan(p);
    assert.deepEqual(result.failed, {}, JSON.stringify(result.failed));
  }
}
async function history(b) {
  const p = await seat(b, 'phone'),
    rooms = [];
  const list = ['connect4', 'uno', 'bomberman', 'encrypto', 'mahjong', 'xiangqi', 'artillery'];
  const same = async (t, s) => {
    await t.waitForFunction(
      (key) =>
        window.Hub &&
        !!Hub.getState()?.players.some((player) => player.id === Hub.getState().you && player.connected) &&
        Lounge.keyFor(Hub.getState()) === key,
      s.key,
    );
    const r = await t.evaluate(() => Hub.getState()?.you);
    assert(r === s.id, 'expected original identity');
  };
  for (const key of list) {
    await p.open(key);
    const state = await p.state();
    rooms.push({ key, code: state.code, id: state.you });
    await p.hit('.room-home');
    await p.waitForSelector('.resume-title:not(:empty)');
  }
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [1366, 850],
  ]) {
    await p.setViewportSize({ width, height });
    p.device = width + 'x' + height;
    await snap(p, 'home');
    await p.hit('.seat-history');
    await p.until(() => document.querySelectorAll('.past-enter[data-renderer]').length === 6);
    assert.equal(await p.locator('.seat-list .past-room').count(), 6);
    const rendered = await p.locator('.past-room b').allTextContents();
    assert(rendered.every((v, i) => v === rooms[list.length - i - 1].code));
    await snap(p, 'history');
    assert(
      await p.evaluate(() => {
        const el = document.querySelector('.seat-list');
        return el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().bottom <= innerHeight + 1;
      }),
    );
    await p.hit('.sheet-x');
  }
  await p.orient('phone');
  await p.hit('.seat-history');
  await p.hit(p.locator('.past-enter').last());
  await same(p, rooms[1]);
  const second = await p.context().newPage();
  await second.goto(host);
  await second.waitForSelector('.seat-history');
  await second.locator('.seat-history').tap();
  await second.locator('.past-enter').nth(1).tap();
  await same(second, rooms[6]);
  await p.reload();
  await same(p, rooms[1]);
  await same(second, rooms[6]);
  await second.reload();
  await same(second, rooms[6]);
  await same(p, rooms[1]);
  assert(
    await p.evaluate(
      () =>
        Object.keys(window.history.state).length === 1 &&
        /^[0-9a-f]{24}$/.test(window.history.state.hallRoom),
    ),
  );
  await p.hit('.room-home');
  await p.hit('.seat-history');
  await p.hit(p.locator('.past-drop').last());
  assert.equal(await p.locator('.past-room').count(), 5);
  await p.hit('.sheet-x');
  await p.reload();
  await p.hit('.seat-history');
  assert.equal(await p.locator('.past-room').count(), 5);
  await p.hit('.sheet-x');
  await same(second, rooms[6]);
  await second.close();
  await p.dispose();
  console.log('OK 7 rooms, 6-seat bound, 2 independent reloads and a forgotten seat, 5 layouts');
}
run(history).catch(failure);
