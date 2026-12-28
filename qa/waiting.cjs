/* Loopback only. Rotate a live room through every public game. Test actual
 * hit testing in the initial viewport, not just scrollIntoView by Playwright. */
'use strict';
const pw = require('playwright-core');
const assert = require('node:assert/strict'),
  fs = require('node:fs');
const HOST = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(HOST).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/waiting-' + engine;
const screens = (
  process.env.SIZES ||
  '320x568,390x844,568x320,640x360,844x390,768x1024,1024x768,960x540,1366x768,1920x1080'
)
  .split(',')
  .map((s) => s.split('x').map(Number));
const shots = (process.env.SHOTS || '').split(' ');
fs.mkdirSync(out, { recursive: true });
const errors = [],
  report = [];
const ready = (p, key) =>
  p.waitForFunction((k) => {
    const s = Hub.getState(),
      dt = document.querySelector('#game-stage')?.dataset;
    return (
      s &&
      Lounge.keyFor(s) === k &&
      dt?.tile === k &&
      dt.phase === 'lobby' &&
      !!document.querySelector('.lobby-hero') &&
      s.players.every((q) => q.connected)
    );
  }, key);
async function join(b, name, w, h, code) {
  const p = await b.newPage({
    viewport: { width: w, height: h },
    isMobile: engine !== 'firefox' && w <= 900,
    hasTouch: w <= 900,
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(5800);
  p.on('pageerror', (e) => errors.push(e.name + ' ' + String(e.message).split('\n')[0].slice(0, 90)));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === HOST ? r.continue() : r.abort()));
  await p.goto(HOST);
  await p.fill('#home-name', name);
  if (code) {
    await p.fill('#home-code', code);
    await p.click('.join-bar button');
  } else await p.click('[data-game=bomberman]');
  await ready(p, 'bomberman');
  return p;
}
async function rotate(p, key) {
  const same = await p.evaluate((k) => {
    if (Lounge.keyFor(Hub.getState()) === k) return true;
    Hub.doSwitch(k);
  }, key);
  if (!same) await ready(p, key);
}
function hitTest() {
  const $ = (s) => document.querySelector(s),
    stage = $('#game-stage');
  const round = Math.round;
  const box = (e) => e.getBoundingClientRect();
  const hero = $('.lobby-hero'),
    opts = $('.lobby-settings'),
    summary = $('.lobby-summary');
  const names = [],
    diff = (b, a) => Math.max(0, round(b - a)),
    min = Math.min;
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth + 1) names.push('page-width');
  if (Math.abs(scrollY) > 2) names.push('unexpected-scroll');
  let n = 0;
  for (const btn of document.querySelectorAll('.lobby-actions button')) {
    const { x, y, width: w, height: h, bottom, right } = box(btn);
    const title = btn.className + ' ' + btn.innerText;
    if (x < 0 || right > innerWidth + 1 || y < 0 || bottom > innerHeight + 1)
      names.push('outside ' + title + ' ' + [x, y, right, bottom].map(round));
    if (bottom > box(stage).bottom + 1)
      names.push('overflow ' + title + ' ' + diff(bottom, box(stage).bottom));
    if (w < 63 || h < 37) names.push('small ' + title);
    if (btn.scrollWidth > btn.clientWidth + 1 || btn.scrollHeight > btn.clientHeight + 1)
      names.push('crop ' + title);
    for (const fx of [0.18, 0.5, 0.82])
      if (!btn.contains(document.elementFromPoint(x + w * fx, y + h / 2))) names.push('covered ' + title);
    n++;
  }
  if (n < 2) names.push('missing buttons');
  if (opts) {
    for (const b of opts.querySelectorAll('button'))
      if (b.clientWidth && b.scrollWidth - b.clientWidth > 2) {
        names.push(
          'button text ' + b.textContent.trim().slice(0, 12) + ' Δx ' + (b.scrollWidth - b.clientWidth),
        );
      }
    if (opts.scrollWidth > opts.clientWidth + 3)
      names.push('settings Δx ' + (opts.scrollWidth - opts.clientWidth));
    if (opts.scrollHeight > opts.clientHeight + 1 && opts.clientHeight < 170)
      names.push('settings height ' + opts.clientHeight);
    if (opts.scrollHeight > opts.clientHeight + 1) {
      opts.scrollTop = opts.scrollHeight;
      const last = [...opts.querySelectorAll('button,select,input,a')]
        .filter((x) => x.offsetWidth && x.offsetHeight)
        .at(-1);
      if (last && box(last).bottom > box(opts).bottom + 2) names.push('clipped last option');
      opts.scrollTop = 0;
    }
  }
  if (summary.scrollWidth > summary.clientWidth + 2)
    names.push('summary Δx ' + (summary.scrollWidth - summary.clientWidth));
  const list = $('.lobby-scroll');
  if (list.clientHeight) {
    const end = box($('.lobby-controls')).top;
    if (box(list).bottom > end + 4) names.push('overlapping setup actions');
    if (list.scrollWidth > list.clientWidth + 2) names.push('setup horizontal scroll');
    if (list.scrollHeight > list.clientHeight + 1) {
      list.scrollTop = list.scrollHeight;
      const last = [...list.querySelectorAll('button,select,input,a,textarea')]
        .filter((el) => el.offsetWidth && el.offsetHeight)
        .at(-1);
      if (last && box(last).bottom > end + 4) names.push('hidden setup option');
      list.scrollTop = 0;
    }
  }
  return {
    count: n,
    names,
    dimensions: [
      round(box(hero).height),
      summary.clientHeight,
      summary.scrollHeight,
      opts?.clientHeight,
      opts?.scrollHeight,
    ],
  };
}
async function run(b) {
  const entries = (await (await fetch(HOST + '/api/v2/catalog')).json()).games
    .filter((g) => !g.client_only)
    .flatMap((g) => g.subgames || g.id);
  const pending = process.argv.slice(2);
  const keys = pending.length ? pending : entries;
  const p = await join(b, '烤棉花糖的雪山猫', 568, 320);
  const code = await p.evaluate(() => Hub.getState().code);
  const shelf = () => p.evaluate(() => document.querySelector('.lobby-settings').scrollTop);
  const tail = await p.evaluate(() => {
    const el = document.querySelector('.lobby-settings');
    return (el.scrollTop = el.scrollHeight - el.clientHeight - 8);
  });
  assert(tail > 80, 'expected scrollable options');
  const q = await join(b, '月亮船长', 844, 390, code);
  await p.waitForFunction(() => Hub.getState().players.length === 2);
  assert(Math.abs((await shelf()) - tail) <= 2, 'lost settings on join');
  await q.tap('.ready-seat');
  await p.waitForFunction(() => Hub.getState().players[1].ready);
  assert(Math.abs((await shelf()) - tail) <= 2, 'lost settings on ready');
  const next = await p.evaluate(() => {
    const el = document.querySelector('.bm-abilities button[aria-pressed=false]');
    return el.dataset.skill;
  });
  await p.locator('[data-skill=' + next + ']').focus();
  await p.keyboard.press('Space');
  await p.waitForFunction((k) => Hub.getState().game.my_pick === k, next);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.skill), next, 'lost keyboard focus');
  assert(Math.abs((await shelf()) - tail) < 36, 'lost settings on pick');
  console.log(engine, 'seat joined, ready and keyboard skill retained', tail, await shelf());
  await rotate(p, 'poker');
  await ready(q, 'poker');
  await p.fill('#hp-start_chips', '5100');
  await q.tap('.ready-seat');
  await p.waitForFunction(() => Hub.getState().players[1].ready);
  assert.equal(await p.inputValue('#hp-start_chips'), '5100');
  assert(await p.evaluate(() => document.activeElement.id === 'hp-start_chips'));
  for (const key of keys) {
    await rotate(p, key);
    await ready(q, key);
    for (const [w, h] of screens) {
      const page = p;
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => {
        scrollTo(0, 0);
      });
      const row = await page.evaluate(hitTest);
      const tag = key + '-' + w + 'x' + h;
      report.push({ tag, ...row });
      if (row.names.length) {
        errors.push(tag + ' ' + row.names.join(' '));
        if (errors.length < 14) console.log(errors.at(-1));
      }
      if (shots.includes(key) || (row.names.length && errors.length < 18))
        await page.screenshot({ path: out + '/' + tag + '.jpg', quality: 85, animations: 'disabled' });
    }
    const peer = await q.evaluate(hitTest);
    report.push({ tag: key + '-guest', ...peer });
    if (peer.names.length) errors.push(key + ' guest ' + peer.names.join(' '));
    fs.writeFileSync(out + '/report.json', JSON.stringify({ report, errors }));
  }
  await p.evaluate(() => Hub.renderHome());
  await q.evaluate(() => Hub.renderHome());
  console.log(
    engine,
    report.length,
    'profiles',
    report.reduce((n, r) => n + r.count, 0),
    'controls',
    errors.length,
    'errors',
  );
  if (errors.length) process.exitCode = 1;
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await run(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(String(e.stack).split('\n').slice(0, 6).join('\n').slice(0, 700));
  process.exitCode = 1;
});
