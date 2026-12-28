/* Exercise real seats through the end of a hand. Point previews must be
 * local, and a fast tap that spans two split hands must not count twice. */
'use strict';
const { run, table, wait, assert, out, failure } = require('./play_local.cjs');
const fs = require('node:fs');
const sizes = (process.env.SIZES || '320x568,390x844,568x320,667x375,844x390,768x1024,1366x768')
  .split(',')
  .map((d) => d.split('x').map(Number));
const test = {
  scans: 0,
  shots: 0,
  rounds: 0,
  splits: 0,
  doubleTaps: 0,
  reveals: 0,
  history: 0,
  disconnects: 0,
  probes: 0,
  issues: [],
};
const hit = async (t, name) => t.hit('[data-bj="' + name + '"]');
const read = async (t) => {
  const s = await t.state();
  return { g: s.game, me: s.game.players.find((row) => row.id === s.you) };
};
async function inspect(t, selector, name, scan) {
  await wait(240);
  const res = await t.evaluate((sel) => {
    const m = document.querySelector(sel);
    const rect = m.getBoundingClientRect();
    const problems = [];
    if (m.scrollWidth > m.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1)
      problems.push('overflow');
    for (const el of m.querySelectorAll('button,.bjm-faces span,.bjm-base,.bjm-equation,summary')) {
      const b = el.getBoundingClientRect();
      if (b.width && (b.x < rect.x - 1 || b.right > rect.right + 1 || el.scrollWidth > el.clientWidth + 1))
        problems.push([el.className, 'edges']);
      if (b.width && el.matches('.bjm-rank,.bjm-close') && b.bottom > innerHeight)
        problems.push([el.className, 'below fold']);
    }
    return problems;
  }, selector);
  if (res.length) test.issues.push([name, res]);
  if (scan && process.env.A11Y) {
    const result = await require('./access.cjs').scan(t);
    test.scans++;
    if (Object.keys(result.failed).length) test.issues.push([name, result.failed]);
  }
  await t.snap(name);
  test.shots++;
}
async function math(t) {
  const res = await t.evaluate(() => {
    const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    let n = 0,
      wrong = 0;
    for (const a of ranks)
      for (const b of ranks)
        for (const c of ranks)
          for (const d of ranks) {
            const vals = [a, b, c, d].map((x) => (x === 'A' ? [1, 11] : [Math.min(Number(x) || 10, 10)]));
            let sums = [0];
            for (const options of vals) sums = sums.flatMap((x) => options.map((y) => x + y));
            const best = sums.some((x) => x <= 21)
              ? Math.max(...sums.filter((x) => x <= 21))
              : Math.min(...sums);
            const calc = BJHands.value([a, b, c, d].map((r) => ({ r })));
            n++;
            if (calc.total !== best || calc.values.reduce((a, b) => a + b, 0) !== best) wrong++;
          }
    return { n, wrong };
  });
  test.probes = res.n;
  assert.deepEqual(res, { n: 28561, wrong: 0 });
}
async function tryCards(t, allSizes) {
  const { g, me } = await read(t);
  const hand = me.boxes[g.box_idx];
  const cmd = '[data-bj=math][data-box="' + g.box_idx + '"]';
  await t.hit(cmd);
  await t.waitForSelector('.bj-lab');
  assert.equal(await t.locator('.bjm-base strong').innerText(), hand.value + ' 点');
  const old = t.viewportSize();
  const layouts = allSizes ? sizes : [[old.width, old.height]];
  for (const [width, height] of layouts) {
    await t.setViewportSize({ width, height });
    const rank = width < 500 ? 'A' : '10';
    const chip = t.locator('[data-rank="' + rank + '"]');
    if ((await chip.getAttribute('aria-pressed')) !== 'true') await t.hit(chip);
    const answer = await t.evaluate(
      ([cards, r]) => BJHands.value([...cards, { r }]).total,
      [hand.cards, rank],
    );
    assert.equal(+(await t.locator('.bjm-equation b').innerText()), answer);
    await inspect(t, '.bj-lab', (allSizes ? 'calc-' : 'split-') + width + 'x' + height, true);
  }
  assert.equal((await t.g()).step, g.step);
  await t.setViewportSize(old);
  if (allSizes) {
    const prev = await t.evaluate(() => Hub.getState().you);
    await t.evaluate(() => window.dispatchEvent(new Event('offline')));
    await t.waitForSelector('#game-stage[inert]');
    assert.equal(await t.locator('.bj-lab').count(), 0);
    await t.evaluate(() => window.dispatchEvent(new Event('online')));
    await t.waitForSelector('#game-stage:not([inert]) [data-bj=math]');
    assert.equal(await t.evaluate(() => Hub.getState().you), prev);
    assert.deepEqual((await read(t)).me.boxes, me.boxes);
    test.disconnects++;
  } else await t.hit('.bjm-close');
}
async function replay(b) {
  const { p, q, turn, all, start, until, stop } = await table(b, 'blackjack', ['phone', 'desktop']);
  for (let i = 1; i <= 70; i++) {
    await start();
    if (i === 1) await math(p);
    if (i === 1) {
      // Hold the desktop button across the other player's bet, then release.
      const xy = await q.pos('.chip-10');
      await q.mouse.move(...xy);
      await q.mouse.down();
      await p.hit('.chip-10');
      await q.until(() => Hub.getState().game.players[0].bet === 10);
      await q.mouse.up();
      test.preserved = true;
    } else await all((t) => t.hit('.chip-10'));
    await until(() => Hub.getState().game.phase !== 'betting');
    let n = 0;
    while ((await p.g()).phase === 'playing') {
      assert(++n < 30);
      const t = await turn(),
        { g, me } = await read(t);
      if (!test.disconnects && t === p) await tryCards(t, true);
      else if (t === p && g.box_idx === 0 && !g.step) {
        // Tap during the opening deal. Card animation should never claim input.
        await hit(t, 'math');
        await t.waitForSelector('.bj-lab');
        await t.hit('.bjm-close');
      }
      if (t === p && test.reveals === 0) {
        const before = await read(q);
        if (before.me.status === 'playing') {
          await hit(q, 'math');
          await q.waitForSelector('.bj-lab');
          await hit(t, 'stand');
          await q.waitForSelector('.bj-lab', { state: 'detached' });
          await until((n) => Hub.getState().game.step === n, g.step + 1);
          test.reveals++;
          continue;
        }
      }
      const split = me.can_split;
      if (split) test.splits++;
      await wait(245);
      const both = me.boxes.length === 2 && g.box_idx === 0 && me.boxes[1].status === 'playing';
      if (both && (!test.doubleTaps || t === p)) {
        await tryCards(t, false);
        const pt = await t.pos('[data-bj=stand]');
        await t.at(pt);
        await t.until((n) => Hub.getState().game.step === n, g.step + 1);
        assert.equal((await t.g()).box_idx, 1);
        const target = await t.pos('[data-bj=stand]');
        const second = await t.evaluate(() => performance.now());
        if (Math.hypot(pt[0] - target[0], pt[1] - target[1]) < 19) {
          await t.at(target);
          await wait(125);
          const time = (await t.evaluate(() => performance.now())) - second;
          assert.equal((await t.g()).step, g.step + 1, 'second tap leaked at ' + time);
          test.doubleTaps++;
          if (t === p) test.touch = true;
        }
        continue;
      }
      await hit(
        t,
        split ? 'split' : me.boxes.length === 2 && g.box_idx === 1 && me.can_double ? 'double' : 'stand',
      );
      await until((n) => Hub.getState().game.step === n, g.step + 1);
    }
    const g = await p.g();
    assert.equal(g.phase, 'ended');
    test.rounds++;
    assert.equal(g.history.length, Math.min(i, 10));
    const recent = g.history[0];
    assert.equal(recent.hands.length, g.players[0].boxes.length);
    assert.equal(
      recent.hands.reduce((a, b) => a + b.delta, 0),
      g.players[0].delta,
    );
    if (i === 1 || recent.hands.length === 2 || i === 11) {
      await hit(p, 'history');
      await p.hit('.bj-history summary');
      await p.waitForSelector('.bjm-recorded');
      assert.equal(await p.locator('.bj-remember').count(), 1 + recent.hands.length);
      assert.equal(
        await p.locator('.bj-remember svg').count(),
        g.dealer.length + g.players[0].boxes.reduce((s, b) => s + b.cards.length, 0),
      );
      await inspect(p, '.bj-history', 'bill-' + i, true);
      await p.hit('.sheet-x');
      test.history++;
    }
    if (i >= 11 && test.touch && test.reveals) break;
  }
  await stop();
  fs.writeFileSync(out + '/points.json', JSON.stringify(test, null, 2));
  console.log(JSON.stringify(test));
  assert(test.reveals && test.disconnects && test.touch && test.history >= 2);
  assert.deepEqual(test.issues, []);
}
run(replay).catch(failure);
