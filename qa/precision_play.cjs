/* Local Chrome browser regressions. Keep real room clocks and both independent
 * profiles. Inspect only action kinds and explicitly requested gameplay fields. */
'use strict';
const { run, table, wait, assert, out, check, feed, fits, resume, failure } = require('./arcade_local.cjs');
const path = require('node:path'),
  fs = require('node:fs');
const jobs = {};
async function monitor(t, type, key, fields = []) {
  await feed(t, type, (f) => f[key]);
  t.orders = [];
  t.cd.on('Network.webSocketFrameSent', (e) => {
    const packet = JSON.parse(e.response.payloadData);
    if (packet.type !== 'action') return;
    const order = { action: packet.action };
    for (const k of fields) order[k] = packet.data?.[k];
    t.orders.push(order);
  });
}
async function down(t) {
  await t.evaluate(() => window.dispatchEvent(new Event('offline')));
  await t.until(() => document.querySelector('#game-stage')?.inert);
}
async function up(t) {
  await t.bringToFront();
  await t.evaluate(() => window.dispatchEvent(new Event('online')));
  await t.until((pid) => {
    const s = window.Hub?.getState();
    return (
      s?.you === pid &&
      s.players.some((p) => p.id === pid && p.connected) &&
      document.querySelector('#net-state')?.hidden &&
      !document.querySelector('#game-stage')?.inert
    );
  }, t.pid);
}
jobs.drones = async (b) => {
  const { p, q, start, stop, all, until } = await table(
    b,
    'drones',
    ['small', 'desktop'],
    [{ dpr: 2 }, { reduce: true }],
  );
  const cv = '.dr-field',
    queue = '[data-dtab=squads]',
    air = '[data-dgroup=air]',
    land = '[data-dgroup=land]',
    allUnits = '[data-dgroup=all]',
    one = '[data-squad="0"]',
    first = '[data-assign="0"]';
  await p.hit('[data-drule=opener][data-value=airwing]');
  await p.hit('[data-drule=terrain][data-value=riverlands]');
  await until(() => Hub.getState().game.options.terrain === 'riverlands');
  await all((t) => monitor(t, 'battle', 'frame', ['group', 'ids', 'target', 'x', 'y']));
  await start();
  await all(async (t) => {
    await t.waitForSelector(cv);
    await t.solve((f) => f.tick > 1, 'opening');
    await t.hit(air);
    await t.hit(queue);
    if (t.phone) await t.hit(first);
    else await t.keyboard.press('Shift+4');
    await t.hit(land);
    if (t.phone) await t.hit('[data-assign="1"]');
    else await t.keyboard.press('Shift+5');
    await t.hit(allUnits);
    await t.snap('squads');
    await fits(t, [cv, one, first, '.dr-menu [data-assign]', '.dr-tabs button']);
    if (t.phone) await t.hit(one);
    else await t.keyboard.press('4');
    assert.equal(await t.locator(one).getAttribute('aria-pressed'), 'true');
    await t.hit(one);
    await t.hit('[data-dcmd=atlas]');
  });
  const attack = async (t) => {
    const g = await t.g(),
      seat = g.seats.indexOf(t.pid),
      foe = 1 - seat;
    const [x, y] = g.field.spawns[foe],
      area = await t.locator(cv).boundingBox();
    const z = Math.min(area.width / g.field.w, Math.max(110, area.height - 74) / g.field.h);
    const goal = [
      area.x + area.width * 0.5 + z * (x - g.field.w / 2),
      area.y + area.height * 0.5 + z * (y - g.field.h / 2),
    ];
    const mid = await t.pos(cv),
      count = t.orders.length;
    if (t.phone) await t.touch('Start', mid);
    else {
      await t.mouse.move(...mid);
      await t.mouse.down();
    }
    await t.waitForSelector('.dr-aiming');
    if (t.phone) await t.touch('Move', goal);
    else await t.mouse.move(...goal);
    await wait(100);
    await t.snap('aim-drone');
    if (t.phone) await t.touch('End');
    else await t.mouse.up();
    await check(() => t.orders.length === count + 1, 'single issued order');
    const a = t.orders.at(-1);
    const e = t.stream.s.ents.find((x) => x[1] === foe && x[2] === 'hq');
    assert.equal(a.action, 'cmd');
    assert.equal(a.target, e[0]);
    assert.equal(a.group, 'pick');
    assert.deepEqual(
      new Set(a.ids),
      new Set(t.stream.s.ents.filter((x) => x[1] === seat && x[8] && !x[6]).map((x) => x[0])),
    );
  };
  await all(attack);
  await p.hit('[data-dcmd=rally]');
  const n = p.orders.length,
    mid = await p.pos(cv);
  await p.touch('Start', mid);
  await p.waitForSelector('.dr-aiming');
  await p.touch('Cancel');
  await p.waitForSelector('.dr-aiming', { state: 'detached' });
  await wait(145);
  assert.equal(p.orders.length, n);
  await p.touch('Start', mid);
  await p.waitForSelector('.dr-aiming');
  await down(p);
  await p.touch('End');
  await up(p);
  await p.waitForSelector(cv);
  await p.hit(queue);
  assert.equal(p.orders.length, n);
  assert.equal(await p.locator('[data-dcmd=rally]').getAttribute('aria-pressed'), 'false');
  assert.equal(await p.locator(allUnits).getAttribute('aria-pressed'), 'true');
  await p.hit(one);
  assert.equal(await p.locator(one).getAttribute('aria-pressed'), 'true');
  await resume(q, cv);
  await q.hit(queue);
  await q.keyboard.press('5');
  assert.equal(await q.locator('[data-squad="1"]').getAttribute('aria-pressed'), 'true');
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [667, 375],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await wait(170);
    await fits(p, [cv, one, first, '.dr-tabs button', '.dr-menu button']);
    const help = '.dr-nav [data-dcmd=help]';
    await p.snap('squad-' + width);
    await p.hit(help);
    await p.hit('[data-brief-close]');
  }
  await p.send('back_to_lobby');
  await until(() => Hub.getState().game.phase === 'lobby');
  await start();
  await p.hit(queue);
  assert.equal(await p.locator(one + ' small').innerText(), '未编入', 'squad leaked across rounds');
  await stop();
  return { positions: 4, selected: 'air and land', offline: true, refresh: true };
};

jobs.icepop = async (b) => {
  const { p, q, start, stop, all, until } = await table(
    b,
    'icepop',
    ['small', 'desktop'],
    [{ dpr: 2 }, { reduce: true }],
  );
  const cv = '.av-ice canvas',
    launch = '[data-fire]',
    toggle = '[data-target]';
  const ready = (t) => t.waitForSelector('[data-fire]:enabled');
  await p.hit('[data-ic=mode][data-choice=race]');
  await until(() => Hub.getState().game.options.mode === 'race');
  await all((t) => monitor(t, 'none', 'state', ['angle', 'shots', 'swaps']));
  await start();
  await all(ready);
  const before = await p.g(),
    n = p.orders.length;
  const first = await p.pos(cv, 0.4, 0.4),
    second = await p.pos(cv, 0.68, 0.45);
  const send = (type, points) =>
    p.cd.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: points.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4 })),
    });
  await send('Start', [first]);
  await send('Start', [first, second]);
  await send('End', []);
  await wait(180);
  assert.equal(p.orders.length, n, 'second finger fired');
  await p.touch('Start', first);
  await p.orient('side');
  await p.touch('End');
  await p.orient('small');
  assert.equal(p.orders.length, n, 'rotation fired');
  await p.touch('Start', first);
  await down(p);
  await p.touch('End');
  await q.keyboard.press('Shift+ArrowRight');
  await q.keyboard.press('Space');
  await q.until(() => Hub.getState().game.me.shots === 1);
  await ready(q);
  const shot = q.orders.find((e) => e.action === 'bubble');
  assert(Math.abs(shot.angle - 0.0017) < 1e-7, 'fine adjustment');
  await up(p);
  await ready(p);
  const after = await p.g();
  assert.equal(after.rid, before.rid);
  assert.equal(p.orders.length, n);
  assert.equal(after.peers[1].shots, 1);
  assert.equal(after.me.shots, 0);
  assert.deepEqual(after.me.grid, before.me.grid);
  await p.hit(toggle);
  await p.hit('[data-swap]');
  await p.until(() => Hub.getState().game.me.swaps === 1);
  await p.at(await p.pos(cv, 0.65, 0.46));
  await p.until(() => !document.querySelector('.ic-hint').textContent.includes('按发射键'));
  await p.snap('forecast');
  assert.equal((await p.g()).me.shots, 0);
  await p.hit(launch);
  await p.until(() => Hub.getState().game.me.shots === 1);
  assert.equal(p.orders.at(-1).swaps, 1);
  await resume(p, cv);
  assert.equal(await p.locator(toggle).getAttribute('aria-pressed'), 'true');
  assert.equal((await p.g()).me.shots, 1);
  await stop();
  return { cancel: 'multitouch, rotate, offline', fine: shot.angle, offline: true, refresh: true };
};

jobs.billiards = async (b) => {
  const cv = '.cue-wrap canvas',
    pad = '.cue-set canvas',
    tip = '[data-pq-tip]',
    place = '[data-pq-place]';
  const P = require('../static/js/pool_table.js');
  for (const device of ['small', 'desktop']) {
    const { p, start, stop } = await table(b, 'billiards', [device]);
    for (const [k, v] of Object.entries({ rules: 'practice', drill: 'straight', guide: 'off' })) {
      await p.hit('[data-pq="' + k + '"][data-value="' + v + '"]');
      await p.until(([k, v]) => Hub.getState().game.options[k] === v, [k, v]);
    }
    await monitor(p, 'none', 'state', ['sx', 'sy', 'angle', 'power', 'x', 'y', 'serial']);
    await start();
    await p.waitForSelector(cv);
    await wait(150);
    const original = await p.g();
    assert.equal(original.aim.tips.length, 3);
    for (const [i, t] of original.aim.tips.entries()) {
      if (p.phone) await p.hit(tip);
      else await p.keyboard.press('t');
      const route = P.analyze(original.balls, t.angle, original.allowed);
      assert.equal(route.ball, t.number);
      assert.deepEqual(route.destination, t.pocket);
      const text = await p.locator('.pq-last').innerText();
      assert(text.includes(i + 1 + '/3') && text.includes(t.number + ' 号'));
      assert.equal(+(await p.locator('.cue-set input').inputValue()), Math.round(t.power * 100));
      if (i === 1) {
        await wait(160);
        await p.snap('route');
      }
    }
    await p.hit(place);
    const white = original.balls.find((t) => t[0] === 0);
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Shift+ArrowUp');
    await wait(70);
    await p.snap('place-keys');
    await p.keyboard.press('Space');
    await p.until((id) => Hub.getState().game.serial > id, original.serial);
    const changed = await p.g(),
      xy = changed.balls.find((t) => !t[0]);
    assert.deepEqual(xy, [0, white[1] + (p.phone ? 1 : 7), white[2] + (p.phone ? 7 : -1)]);
    await p.keyboard.press('s');
    await p.keyboard.press('d');
    assert.match(await p.locator('.pq-spin-note b').innerText(), /低杆右塞/);
    await p.snap('spin-keys');
    await p.keyboard.press('x');
    if (p.phone) {
      await p.drag(await p.pos(pad), await p.pos(pad, 0.8, 0.3), () => p.snap('cancel-spin'), true);
      await p.touch('Start', await p.pos(cv));
      await down(p);
      await p.touch('End');
      await up(p);
    } else await resume(p, cv);
    await p.waitForSelector(cv);
    await wait(80);
    const current = await p.g();
    assert.equal(current.rid, changed.rid);
    assert.equal(current.shots, 0);
    assert.deepEqual(current.balls, changed.balls);
    assert.equal(p.orders.filter((e) => e.action === 'strike').length, 0);
    await p.hit(tip);
    await p.drag(await p.pos(pad), await p.pos(pad, 0.68, 0.28), () => p.snap('spin'));
    await p.hit('[data-hit]');
    await p.until(() => Hub.getState().game.motion);
    const order = p.orders.at(-1);
    assert.equal(order.action, 'strike');
    assert.equal(order.serial, changed.serial);
    assert(order.sx > 0.1 && order.sy > 0.1 && Math.hypot(order.sx, order.sy) <= 0.450001);
    await p.until(() => Hub.getState().game.undo && !Hub.getState().game.moving, null, 12000);
    await p.hit('[data-pq-undo]');
    await p.until(() => Hub.getState().game.shots === 0);
    assert.deepEqual((await p.g()).balls, changed.balls);
    await stop();
  }
  return { drills: 2, routes: 6, spin: true, placement: true, offline: true, refresh: true };
};

run(async (b) => {
  const records = {};
  for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(jobs)) {
    records[k] = await jobs[k](b);
    console.log('PASS', k, records[k]);
  }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(records, null, 2));
}).catch(failure);
