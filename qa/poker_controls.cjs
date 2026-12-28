/* Two-seat input and review regression. Uses the room's regular browser
 * offline and online handlers, which close the socket and create a new one. */
'use strict';
const { run, table, wait, assert, out, failure } = require('./play_local.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const sizes = (process.env.SIZES || '320x568,390x844,568x320,667x375,844x390,768x1024,1366x768')
  .split(',')
  .map((d) => d.split('x').map(Number));
const calls = [],
  issues = [];
const hp = (a) => '[data-hp="' + a + '"]';
const poke = async (t, a) => t.hit(hp(a));
const pk = async (t) => (await t.g()).classic.poker;
const backs = async (p) => assert.equal(await p.locator('.hp-self .hp-back').count(), 2);
async function inspect(p, label, spot = 'dialog[open]:last-of-type', scan = false) {
  await wait(220);
  const layout = await p.evaluate((spot) => {
    const modal = document.querySelector(spot);
    const frame = modal.getBoundingClientRect();
    const outside = [];
    const main = modal.querySelector('.hpr-console');
    for (const el of modal.querySelectorAll(
      'button,select,input,.hpr-phases,.hpr-board,.hp-card,.hp-picks',
    )) {
      const box = el.getBoundingClientRect();
      if (!box.width) continue;
      if (
        box.x < frame.x - 1 ||
        box.right > frame.right + 1 ||
        el.scrollWidth > el.clientWidth + 3 ||
        (main?.contains(el) && box.bottom > Math.min(innerHeight, frame.bottom) + 1)
      ) {
        outside.push([
          el.className || el.tagName,
          Math.round(box.x),
          Math.round(box.right),
          Math.round(box.bottom),
        ]);
      }
    }
    if (modal.scrollWidth > modal.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1)
      outside.push(['wide']);
    return outside;
  }, spot);
  if (layout.length) issues.push([label, layout]);
  if (scan && process.env.A11Y) {
    const a = await require('./access.cjs').scan(p);
    if (Object.keys(a.failed).length) issues.push([label, a.failed]);
  }
  await p.snap(label);
  calls.push(label);
}
async function disconnect(t, other) {
  const sid = await t.evaluate(() => Hub.getState().you);
  const step = (await pk(t)).step;
  await t.evaluate(() => window.dispatchEvent(new Event('offline')));
  await t.waitForSelector('#game-stage[inert]');
  assert.equal(await t.locator('dialog[open]').count(), 0);
  await other.until((pid) => !Hub.getState().players.find((p) => p.id === pid)?.connected, sid);
  await backs(t);
  await t.evaluate(() => window.dispatchEvent(new Event('online')));
  await t.waitForSelector('#game-stage:not([inert]) .hp-desk');
  await other.until((pid) => Hub.getState().players.find((p) => p.id === pid)?.connected, sid);
  assert.equal((await pk(t)).step, step);
  await backs(t);
  assert.equal(await t.locator('dialog[open]').count(), 0);
}
async function play(b) {
  const { p, q, start, stop, until, all } = await table(b, 'poker', ['desktop', 'phone'], {
    0: { name: '遥远的山谷和北风' },
    1: { name: '小荷<雨>&晴' },
  });
  const step = (n) => until((n) => Hub.getState().game.classic.poker.step === n, n);
  const settled = () => until(() => Hub.getState().game.classic.poker.result !== null);
  const again = async (n) => {
    await poke(p, 'next_hand');
    await until((i) => Hub.getState().game.classic.poker.hand_no === i, n);
    await all(backs);
    await all((t) => poke(t, 'mask'));
  };
  const startAllin = async (t) => {
    await poke(t, 'open');
    await t.hit(t.locator('[data-hp=preset]').last());
    await poke(t, 'raise');
    await t.waitForSelector('dialog.hp-confirm[open]');
  };
  await start();
  await wait(600);
  await all(async (t) => {
    await poke(t, 'ranks');
    await t.hit('[data-cover]');
    await t.hit('.sheet-x');
    await backs(t);
    await poke(t, 'mask');
  });
  await startAllin(p);
  await inspect(p, 'ask-desktop', 'dialog.hp-confirm', true);
  await p.keyboard.press('Escape');
  await p.waitForSelector('.hp-confirm', { state: 'detached' });
  assert.equal(await p.locator('dialog[open]').count(), 1);
  assert.equal(+(await p.inputValue('#hp-amount')), 1000);
  await p.focus('#hp-amount');
  await p.keyboard.press('Enter');
  await p.waitForSelector('dialog.hp-confirm[open]');
  await disconnect(p, q);
  await poke(p, 'mask');
  await poke(p, 'call');
  await step(1);
  await poke(q, 'fold');
  await inspect(q, 'free', 'dialog.hp-confirm', true);
  await q.hit('[data-choice=cancel]');
  assert.equal((await pk(p)).step, 1);
  await poke(q, 'check');
  await step(2);
  assert.equal((await pk(q)).board.length, 3);
  await startAllin(q);
  await inspect(q, 'ask-phone', 'dialog.hp-confirm');
  await disconnect(q, p);
  assert.equal(await q.locator('.hp-best').count(), 0);
  await poke(q, 'mask');
  await q.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await backs(q);
  await poke(q, 'mask');
  await poke(q, 'open');
  await q.fill('#hp-amount', '39');
  await q.setViewportSize({ width: 568, height: 320 });
  await inspect(q, 'raise-compact', 'dialog.hp-bets', true);
  assert.equal(await q.inputValue('#hp-amount'), '39');
  await poke(p, 'pause');
  await until(() => Hub.getState().game.classic.poker.paused);
  assert.equal(await q.locator('dialog[open]').count(), 0);
  await poke(p, 'pause');
  await until(() => !Hub.getState().game.classic.poker.paused);
  assert.equal((await pk(p)).current_bet, 0);
  await poke(q, 'check');
  await poke(p, 'check');
  await step(6);
  await poke(q, 'check');
  await poke(p, 'check');
  await step(8);
  await poke(q, 'check');
  await poke(p, 'check');
  await settled();
  assert.equal((await pk(p)).reviews.length, 1);
  await q.orient('phone');
  await poke(q, 'replay');
  await q.waitForSelector('.hpr-play');
  await q.hit('.hpr-play');
  await q.until(() => document.querySelector('.hpr-scrub input').value === '1');
  await q.hit('.hpr-play');
  assert.equal(await q.locator('.hpr-play').getAttribute('aria-pressed'), 'false');
  await q.keyboard.press('ArrowLeft');
  await q.until(() => document.querySelector('.hpr-scrub input').value === '0');
  await q.hit('.hpr-next');
  await q.hit('[data-phase="1"]');
  assert.equal(await q.locator('.hpr-board .hp-front').count(), 3);
  assert.equal(await q.locator('.hpr-summary tbody tr').count(), 2);
  await q.hit('.sheet-x');
  await again(2);
  // q is now the first actor. The next actor is watching the last hand.
  await poke(p, 'replay');
  await p.waitForSelector('.hpr-play');
  await startAllin(q);
  await q.hit('[data-choice=ok]');
  await step(1);
  await p.waitForSelector('.hp-replay', { state: 'detached' });
  if ((await pk(p)).my_chips <= (await pk(p)).to_call) {
    await poke(p, 'call');
    await p.hit('[data-choice=ok]');
  } else await poke(p, 'call');
  await settled();
  assert.equal((await pk(p)).reviews.length, 2);
  assert.equal(await p.locator('dialog[open]').count(), 0);
  await q.reload();
  await q.waitForSelector('.hp-desk [data-hp=replay]');
  await poke(q, 'replay');
  await q.waitForSelector('.hpr-play');
  for (const [width, height] of sizes) {
    await q.setViewportSize({ width, height });
    const label = width + 'x' + height;
    const choose = async (index) => {
      await q.selectOption('.hpr-head select', { index });
      await q.waitForSelector('.hpr-play');
    };
    await choose(1);
    await q.hit('[data-phase="1"]');
    await q.hit('.hpr-next');
    await wait(340);
    await inspect(q, 'flop-' + label, '.hp-replay', width === 390);
    await choose(0);
    for (let phase = 0; phase < 5; phase++) {
      await q.hit('[data-phase="' + phase + '"]');
      assert.equal(await q.locator('.hpr-board .hp-front').count(), [0, 3, 4, 5, 5][phase]);
    }
    await wait(330);
    await inspect(q, 'review-' + label, '.hp-replay', width === 390 || height === 320 || width === 1366);
    assert.equal(await q.locator('.hpr-pot b').innerText(), String((await pk(p)).pot));
    assert.equal(await q.locator('.hpr-next').isDisabled(), true);
  }
  await q.hit('.sheet-x');
  await stop();
  fs.writeFileSync(path.join(out, 'review.json'), JSON.stringify({ calls, issues }, null, 2));
  console.log({ checks: calls.length, issues: issues.length });
  assert.deepEqual(issues, []);
}
run(play).catch(failure);
