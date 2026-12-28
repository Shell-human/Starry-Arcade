'use strict';
const { run, wait, assert, failure } = require('./play_local.cjs');
const { desk } = require('./desk_play.cjs');
const cmd = (t, a) => t.hit('[data-desk="' + a + '"]');
const sizes = [
  [320, 568],
  [320, 640],
  [375, 667],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [1280, 720],
  [1366, 850],
];
run(async (browser) => {
  const opts = Object.fromEntries(
    ['青绿色的松鸦', '周末集市首席商人', '橙色🐼跑跑', '白桦林里的流星'].map((name, i) => [i, { name }]),
  );
  const { start, stop, turn, all } = await desk(
    browser,
    'gems',
    ['phone', 'small', 'desktop', 'side'],
    opts,
  );
  await start();
  for (let i = 0; i < 4; i++) {
    const s = await turn(),
      g = await s.g();
    await cmd(s, 'reserve:1');
    await cmd(s, 'confirm');
    await all((t) => t.next(g));
  }
  const t = await turn(),
    state = await t.g(),
    v = state.desk;
  const target = v.market[0][0];
  await cmd(t, 'gc:' + target.id);
  await cmd(t, 'price:' + target.id);
  await t.hit('[data-pin]');
  await t.hit('.sheet-x');
  await cmd(t, 'clear');
  let measured = 0;
  for (const [width, height] of sizes) {
    await t.setViewportSize({ width, height });
    t.device = width + 'x' + height;
    await wait(130);
    const select = t.locator('.dx-market .dx-offer').first();
    await select.focus();
    await t.keyboard.press('ArrowRight');
    assert(
      await t.evaluate(
        () => document.activeElement === document.querySelectorAll('.dx-market .dx-offer')[1],
      ),
      'arrow right',
    );
    await t.keyboard.press('Enter');
    await t.keyboard.press('ArrowDown');
    assert(
      await t.evaluate(
        () => document.activeElement === document.querySelectorAll('.dx-market .dx-offer')[5],
      ),
      'arrow down after selection',
    );
    await t.keyboard.press('Escape');
    const result = await t.evaluate(async () => {
      const root = document.querySelector('.dx-game');
      const overflow = [],
        moved = [],
        blocked = [];
      let count = 0;
      for (let index = 0; index < 36; index++) {
        const card = root.querySelectorAll('.dx-market .dx-offer')[index % 12];
        const first = card.getBoundingClientRect();
        card.click();
        const btn = root.querySelector('[data-desk=confirm]');
        if (!btn) throw Error('confirmation missing');
        const area = btn.getBoundingClientRect();
        if (area.bottom > innerHeight + 1 || area.right > innerWidth)
          overflow.push([index, area.bottom, area.right]);
        await new Promise((done) => requestAnimationFrame(done));
        const b = btn.getBoundingClientRect();
        if (Math.abs(b.y - area.y) > 1 || Math.abs(b.x - area.x) > 1) moved.push([index, b.y, area.y]);
        if (
          root.querySelector('.dx-offer.chosen')?.dataset.desk !== card.dataset.desk ||
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('button') !== btn
        )
          blocked.push(index);
        const reset = root.querySelector('[data-desk=clear]');
        if (index < 35) reset.click();
        count++;
      }
      return { count, overflow, moved, blocked };
    });
    measured += result.count;
    await t.snap('fit');
    console.log(t.device, JSON.stringify(result).slice(0, 360));
    assert.deepEqual(result, { count: 36, overflow: [], moved: [], blocked: [] });
    await cmd(t, 'clear');
  }
  assert.equal((await t.g()).serial, state.serial);
  console.log('OK', measured, 'selections across', sizes.length, 'sizes');
  await stop();
}).catch(failure);
