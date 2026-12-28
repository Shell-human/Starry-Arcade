/* Geometry and pointer stress test. Inject deterministic hand sizes only in a
 * private local tab. Real draws and scoring are exercised in uno_play.cjs. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929',
  engine = process.env.BROWSER || 'chromium';
assert.equal(new URL(host).hostname, '127.0.0.1');
const out = process.env.OUT || 'qa-results/uno-hand-' + engine;
fs.mkdirSync(out, { recursive: true });
const sizes = (process.env.SIZES || '844x390,390x844,320x568,568x320,667x375,1024x768,1366x900')
  .split(',')
  .map((s) => s.split('x').map(Number));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { counts: [], hits: 0, wrong: [], blocked: [], notices: [], errors: [] };
const nList = (process.env.HANDS || '7,9,10,11,12,14,18,21,28,42').split(',').map(Number);
const probe = !!process.env.PROBE;

function configure() {
  const stage = document.querySelector('#game-stage'),
    api = window.GameRenderers.uno;
  const s = structuredClone(Hub.getState()),
    me = s.you;
  s.players = [
    { id: me, name: '北极星', color: '#97eec7', connected: true },
    { id: 'south', name: '南风', color: '#f6a0c3', connected: true },
  ];
  window.actions = [];
  Hub.sendAction = (type, body) => window.actions.push({ type, body });
  Hub.getState = () => s;
  stage.dataset.phase = 'playing';
  let tick = 0;
  window.layOut = (n, draw = -1, shy = false) => {
    const hand = Array.from({ length: n }, (_, i) => ({
      id: 'c' + i,
      v: String(i % 10),
      c: 'RYGB'[Math.floor(i / 5) % 4],
    }));
    s.game = {
      ...s.game,
      round_id: 1,
      step: tick++,
      phase: 'playing',
      cur_pid: me,
      players: s.players.map((p, i) => ({ ...p, count: i ? 6 : n })),
      direction: -1,
      top: { id: 'none', c: 'G', v: 'rev' },
      options: { goal: 0, challenge: 1, stack: 1 },
      last_msg: '南风 打出 绿色反转（2人局等同跳过）',
      cur_color: 'G',
      hand,
      deck_count: 105 - n,
      playable_ids: hand.filter((c, i) => (draw >= 0 ? i === draw : !shy || i % 3 === 2)).map((c) => c.id),
      drawn_card_id: draw < 0 ? null : hand[draw].id,
      can_call_uno: n <= 2,
    };
    api.render(stage, s, true);
  };
}
async function open(b, mobile) {
  const p = await b.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1366, height: 900 },
    hasTouch: mobile,
    isMobile: mobile && engine !== 'firefox',
    locale: 'zh-CN',
    reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce',
  });
  p.setDefaultTimeout(4400);
  p.on('pageerror', (e) => report.errors.push(e.message.slice(0, 110)));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.addInitScript(() => localStorage.setItem('table:uno-confirm', '1'));
  await p.goto(host);
  await p.fill('#home-name', '北极星');
  await p.locator('[data-game="uno"]').first().click();
  if (await p.locator('#m-name').count()) await p.locator('#modal-root button[type=submit]').click();
  await p.waitForSelector('.lobby-hero');
  await p.waitForFunction(() => Hub.getState().players[0].connected);
  await p.evaluate(configure);
  return p;
}
async function measure(p) {
  return p.evaluate(() => {
    const el = document.querySelector('.unp-hand');
    const rect = el.getBoundingClientRect(),
      cards = [...el.querySelectorAll('[data-face]')];
    const visible = cards.map((t) => t.querySelector('.unp-flight').getBoundingClientRect());
    return {
      rows: el.children.length,
      card: cards[0]?.offsetWidth,
      hidden: el.scrollHeight - el.clientHeight,
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom - innerHeight),
      clipped: visible.filter((x) => x.top < rect.top - 1 || x.bottom > rect.bottom + 1).length,
      outside: visible.filter((x) => x.left < rect.left - 1 || x.right > rect.right + 1).length,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}
async function hit(p, tag, id, mobile) {
  const item = p.locator('[data-face="' + id + '"]');
  await item.scrollIntoViewIfNeeded();
  const pos = await item.evaluate((el) => {
    const b = el.getBoundingClientRect(),
      x = b.x + 0.28 * b.width,
      y = b.y + 0.35 * b.height;
    const over = document.elementFromPoint(x, y),
      hand = el.closest('.unp-hand'),
      r = hand.getBoundingClientRect();
    return {
      x,
      y,
      over: over?.closest('[data-face]')?.dataset.face,
      name: over?.className?.baseVal || String(over?.className),
      scroll: hand.scrollTop,
      limit: hand.scrollHeight - hand.clientHeight,
      ydelta: Math.round(y - r.top),
      room: window.scrollY,
    };
  });
  if (pos.over !== id) {
    report.blocked.push({ tag, id, ...pos });
    return;
  }
  if (mobile) await p.touchscreen.tap(pos.x, pos.y);
  else await p.mouse.click(pos.x, pos.y);
  const selected = await p.evaluate(() => document.querySelector('.unp-chosen')?.dataset.face);
  if (selected !== id) report.wrong.push({ tag, id, selected, ...pos });
  report.hits++;
}
async function many(p, width, height, mobile) {
  const tap = async (sel) => (mobile ? p.locator(sel).tap() : p.locator(sel).click());
  const label = width + 'x' + height;
  await p.evaluate(() => layOut(25, -1, true));
  await wait(90);
  await tap('[data-u=filter]');
  assert.equal(await p.locator('[data-face]').count(), 8);
  await tap('[data-u=sort]');
  const ids = await p.locator('[data-face]').evaluateAll((a) => a.map((t) => t.dataset.face));
  assert.deepEqual([...ids].sort(), ['c2', 'c5', 'c8', 'c11', 'c14', 'c17', 'c20', 'c23'].sort());
  await p.screenshot({ path: out + '/' + label + '-filter.jpg', quality: 89 });
  await hit(p, label + '-filter', ids.at(-1), mobile);
  await tap('[data-u=filter]');
  assert.equal(await p.locator('[data-face]').count(), 25);
  assert.equal(await p.locator('.unp-chosen').getAttribute('data-face'), ids.at(-1));
  await tap('[data-u=reset]');
  const good = p.locator('[data-face]:enabled');
  await good.first().focus();
  for (const [key, item] of [
    ['End', good.last()],
    ['ArrowRight', good.first()],
    ['ArrowLeft', good.last()],
    ['Home', good.first()],
  ]) {
    await p.keyboard.press(key);
    assert.equal(await item.evaluate((t) => t === document.activeElement), true);
  }
  for (const selected of [1, 19, 31]) {
    await p.evaluate((i) => layOut(34, i, true), selected);
    await wait(process.env.MOTION ? 350 : 50);
    const v = await good.evaluate((t) => {
      const a = t.querySelector('.unp-face').getBoundingClientRect(),
        box = t.closest('.unp-hand').getBoundingClientRect();
      return [a.top - box.top, box.bottom - a.bottom, a.left, innerWidth - a.right];
    });
    assert(
      v.every((x) => x >= -1),
      label + ' new card ' + selected + ' ' + v,
    );
    assert.equal(await p.locator('[data-u=filter]').count(), 0);
  }
  await p.screenshot({ path: out + '/' + label + '-draw.jpg', quality: 89 });
  await p.evaluate(() => layOut(10, -1, true));
  await wait(250);
  await p.screenshot({ path: out + '/' + label + '-real.jpg', quality: 89 });
  assert.deepEqual(await p.evaluate(() => actions), []);
  report.notices.push(label);
}
async function test(b) {
  for (const mobile of [true, false]) {
    const subset = sizes.filter(([w, h]) => w < 960 === mobile);
    if (!subset.length) continue;
    const p = await open(b, mobile);
    for (const [width, height] of subset) {
      await p.setViewportSize({ width, height });
      await wait(100);
      for (const n of nList) {
        const tag = width + 'x' + height + '-' + n;
        await p.evaluate((n) => window.layOut(n), n);
        await wait(process.env.SPEED ? 16 : process.env.MOTION ? 680 : 38);
        const data = await measure(p);
        report.counts.push({ tag, ...data });
        if (!process.env.SPEED && [7, 10, 14, 21, 42].includes(n))
          await p.screenshot({ path: out + '/' + tag + '.jpg', quality: 85 });
        const ids = await p.locator('[data-face]').evaluateAll((cards) => cards.map((t) => t.dataset.face));
        assert.equal(ids.length, n);
        for (const id of probe
          ? ids
          : [...new Set([ids.at(0), ids.at(-1), ids[1], ids[Math.floor(n / 2)], ids.at(-2)])].filter(
              Boolean,
            )) {
          await hit(p, tag, id, mobile);
        }
        assert.deepEqual(await p.evaluate(() => window.actions), []);
      }
      await many(p, width, height, mobile);
      console.log(
        'done',
        width,
        height,
        'checked',
        report.hits,
        'missed',
        report.blocked.length,
        'other',
        report.wrong.length,
      );
    }
    await p.context().close();
  }
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await test(b);
  } finally {
    await b.close();
    fs.writeFileSync(out + '/report.json', JSON.stringify(report, null, 2));
  }
  for (const k of ['blocked', 'wrong', 'errors']) {
    assert.deepEqual(report[k].slice(0, 3), []);
  }
  assert.deepEqual(
    report.counts.filter((x) => x.overflow > 1),
    [],
  );
  if (!process.env.SPEED)
    assert.deepEqual(
      report.counts.filter((x) => x.rows <= 2 && x.clipped),
      [],
    );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
