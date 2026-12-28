/* Two independent seats. Ordinary wins, seat reuse and a device-local print.
 * A synthetic receipt stress-tests the 24-row layout after live assertions. */
'use strict';
const pw = require('playwright-core'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const host = process.env.HOST || 'http://127.0.0.1:15929',
  engine = process.env.BROWSER || 'chromium';
const out = process.env.OUT || 'qa-results/rounds-' + engine;
assert.equal(new URL(host).hostname, '127.0.0.1');
fs.mkdirSync(out, { recursive: true });
const sizes = (process.env.SIZES || '320x568,390x844,568x320,667x375,844x390,768x1024,1366x768')
  .split(',')
  .map((v) => v.split('x').map(Number));
const english = process.env.UI_LANG === 'en';
const errors = [],
  issues = [],
  wait = (t) => new Promise((r) => setTimeout(r, t));
async function seat(b, name, phone, code) {
  const p = await b.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    deviceScaleFactor: 1,
    isMobile: phone && engine !== 'firefox',
    hasTouch: phone,
  });
  p.setDefaultTimeout(6500);
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 125)));
  p.on('dialog', (d) => d.accept());
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.goto(host + (english ? '/?lang=en' : ''));
  p.hit = (s) => (phone ? p.tap(s) : p.click(s));
  p.instant = (f) => p.evaluate(f);
  p.snap = (label) =>
    p.screenshot({ path: out + '/' + label + '.jpg', animations: 'disabled', quality: 90 });
  await p.fill('#home-name', name);
  if (code) {
    await p.fill('#home-code', code);
    await p.hit('.join-bar button');
  } else await p.hit('[data-game=connect4]');
  await p.waitForSelector('.lobby-hero');
  return p;
}
async function show(p, expect) {
  await p.hit('.room-more');
  await p.hit('[data-open-rounds]');
  await p.waitForSelector(expect ? '.rounds-list' : '.rounds-empty');
  assert.equal(await p.locator('.rounds-list li').count(), expect);
}
async function claim(p, n) {
  await p.waitForFunction(
    (n) => Hub.getState()?.rounds?.n === n && Hub.getState()?.game.phase === 'ended',
    n,
  );
  const state = await p.evaluate(() => Hub.getState());
  assert.equal(state.rounds.celebrate, state.game.winner.id === state.you);
}
async function inspect(p, tag) {
  await wait(120);
  const metrics = await p.evaluate(() => {
    const modal = document.querySelector('.round-book');
    const result = [];
    for (const node of modal.querySelectorAll('a,button,b,.rounds-flag,.rounds-list,select,h3,small')) {
      const r = node.getBoundingClientRect();
      const box = modal.getBoundingClientRect();
      if (
        r.width &&
        (r.x < box.x - 1 ||
          r.right > box.right + 1 ||
          (node.tagName !== 'SELECT' && node.scrollWidth > node.clientWidth + 2 && node.clientWidth > 0))
      )
        result.push(node.className || node.tagName);
    }
    if (modal.scrollWidth > modal.clientWidth + 2 || document.documentElement.scrollWidth > innerWidth + 1)
      result.push('overflow');
    return result;
  });
  if (metrics.length) issues.push([tag, metrics]);
  await p.snap(tag);
  if (process.env.A11Y) {
    const a = await require('./access.cjs').scan(p);
    if (Object.keys(a.failed).length) issues.push([tag, a.failed]);
  }
}
async function picture(p, tag) {
  await p.hit('[data-rounds-share]');
  const img = p.locator('.rounds-preview img');
  await img.waitFor();
  const [w, h, data] = await img.evaluate((im) => [im.naturalWidth, im.naturalHeight, im.src]);
  assert.equal(w, 1080);
  assert(h >= 900 && h < 4000);
  fs.writeFileSync(out + '/' + tag + '.png', Buffer.from(data.split(',')[1], 'base64'));
  await inspect(p, tag);
}
async function play(b) {
  const a = await seat(b, '向日葵', false);
  const code = await a.evaluate(() => Hub.getState().code);
  const m = await seat(b, '月亮', true, code);
  const both = (f) => Promise.all([a, m].map(f));
  await both((p) =>
    p.waitForFunction(
      () => Hub.getState().players.every((r) => r.connected) && Hub.getState().players.length === 2,
    ),
  );
  await show(m, 0);
  await m.snap('blank');
  await m.hit('.sheet-x');
  await a.hit('.launch-btn');
  await both((p) => p.waitForSelector('.c4-col'));
  for (let i = 0; i < 7; i++) {
    const t = (await a.evaluate(() => Hub.getState().game.cur_pid === Hub.getState().you)) ? a : m;
    await t.hit('.c4-col:nth-child(' + (1 + (i % 2)) + ')');
    await both((p) => p.waitForFunction((n) => Hub.getState().game.move_count === n, i + 1));
  }
  await both((t) => claim(t, 1));
  await m.reload();
  await m.waitForSelector('.board-surface');
  await claim(m, 1);
  await a.hit('#rounds-link');
  await a.waitForSelector('.rounds-list');
  await show(m, 1);
  const after = await both((p) => p.locator('.rounds-flag').innerText());
  assert.deepEqual(after.sort(), (english ? ['Completed', 'Win'] : ['已完成', '获胜']).sort());
  await picture(a, 'one');
  await both((p) => p.hit('.sheet-x'));
  for (const [i, key] of ['gomoku', 'xiangqi', 'gomoku', 'othello'].entries()) {
    await a.evaluate((key) => Hub.doSwitch(key), key);
    await both((p) =>
      p.waitForFunction(
        (key) => Hub.getState().game.subgame === key && !!document.querySelector('.lobby-hero'),
        key,
      ),
    );
    await a.hit('.launch-btn');
    await both((p) => p.waitForFunction(() => Hub.getState()?.game.phase === 'playing'));
    await (i % 2 ? m : a).evaluate(() => Hub.sendAction('resign'));
    await both((t) => claim(t, i + 2));
  }
  await both((p) => show(p, 5));
  for (const [w, h] of sizes) {
    const p = w < 950 ? m : a;
    await p.setViewportSize({ width: w, height: h });
    const tag = w + 'x' + h;
    await inspect(p, 'list-' + tag);
    assert(!(await p.locator('.round-book').innerText()).match(/向日葵|月亮/));
    if (
      [
        [390, 844],
        [1366, 768],
        [568, 320],
      ].some(([x, y]) => x === w && y === h)
    ) {
      await picture(p, 'receipt-' + tag);
      await p.hit('[data-rounds-back]');
    }
    await p.locator('[data-rounds-game]').selectOption('gomoku');
    assert.equal(await p.locator('.rounds-list li').count(), 2);
    await p.locator('[data-rounds-game]').selectOption('');
    assert.equal(await p.locator('.rounds-list li').count(), 5);
  }
  await m.setViewportSize({ width: 320, height: 568 });
  await m.evaluate(() => {
    const list = Lounge.all()
      .map((t) => t.key)
      .filter((k) => k && k !== 'tools');
    const badges = ['win', 'team', 'lead', 'joint', 'tie', 'clear', 'done', 'assisted'];
    Hub.requestRounds = () => {
      setTimeout(
        () =>
          showMyRounds.receive({
            type: 'rounds',
            n: 135,
            limit: 24,
            rows: Array.from({ length: 24 }, (_, i) => [
              list[(i * 5 + 4) % list.length],
              badges[i % badges.length],
              i % 2 === 0 ? 3659 : 227,
              20,
            ]),
          }),
        10,
      );
      return true;
    };
    showMyRounds(document.querySelector('.round-book'));
  });
  await m.waitForFunction(() => document.querySelectorAll('.rounds-list li').length === 24);
  assert.equal(await m.locator('.rounds-flag').filter({ hasText: english ? 'Assisted' : '辅助局' }).count(), 3);
  await inspect(m, 'long-list');
  await picture(m, 'long');
  await both((p) => p.hit('.sheet-x'));
  await both((p) => p.context().close());
  console.log(engine, '5 live seats results, 1 reload,', sizes.length, 'screens, 24-row fixture');
  fs.writeFileSync(out + '/report.json', JSON.stringify({ errors, issues }, null, 2));
  assert.deepEqual(errors, []);
  assert.deepEqual(issues, []);
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await play(b);
  } catch (e) {
    for (const [i, p] of b
      .contexts()
      .flatMap((c) => c.pages())
      .entries()) {
      await p.screenshot({ path: out + '/failure-' + i + '.jpg', quality: 89 }).catch(() => {});
    }
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack?.slice(0, 1024));
  process.exitCode = 1;
});
