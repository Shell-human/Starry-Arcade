/* Exercise the actual booth, host authority, rejoin and switching, including
 * mid-review voting. Only run against a loopback service. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/vote-' + engine;
fs.mkdirSync(out, { recursive: true });
const errors = [],
  sizes = [
    [320, 568],
    [390, 844],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1366, 768],
  ];
async function seat(b, name, phone, code) {
  const p = await b.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: phone,
    isMobile: phone && engine !== 'firefox',
    deviceScaleFactor: 1,
  });
  p.setDefaultTimeout(6200);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.slice(0, 90)));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.goto(host);
  p.hit = (sel) => (phone ? p.tap(sel) : p.click(sel));
  p.snap = (n) => p.screenshot({ path: out + '/' + n + '.jpg', quality: 89, animations: 'disabled' });
  p.sent = (key) => p.waitForFunction((k) => Hub.getState().ballot?.mine === k, key);
  p.wait = (fn, args) => p.waitForFunction(fn, args);
  await p.fill('#home-name', name);
  if (code) {
    await p.fill('#home-code', code);
    await p.hit('.join-bar button');
  } else await p.hit('[data-game=uno]');
  await p.waitForSelector('.lobby-hero');
  return p;
}
async function layout(p) {
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => {
      document.querySelector('.vote-list').scrollTop = 0;
    });
    await p.waitForTimeout(70);
    const issues = await p.evaluate(() => {
      const all = (q) => [...document.querySelectorAll(q)];
      const bounds = (e) => e.getBoundingClientRect();
      const faults = [];
      const dlg = document.querySelector('.vote-modal');
      const list = dlg.querySelector('.vote-list');
      if (
        dlg.scrollWidth > dlg.clientWidth + 1 ||
        dlg.scrollHeight > dlg.clientHeight + 1 ||
        list.scrollHeight <= list.clientHeight ||
        list.clientHeight < 76 ||
        list.scrollWidth > list.clientWidth + 1
      )
        faults.push(
          'grid ' +
            [list.clientWidth, list.scrollWidth, list.clientHeight, dlg.clientHeight, dlg.scrollHeight],
        );
      for (const el of all(
        '.vote-find input,.vote-find select,.vote-modal .sheet-x,.vote-modal footer button',
      )) {
        const { left, right, top, bottom, width, height } = bounds(el);
        if (
          left < 0 ||
          top < 0 ||
          right > innerWidth + 1 ||
          bottom > innerHeight + 1 ||
          !el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
        )
          faults.push('target ' + el.className);
      }
      for (const badge of all('.vote-list [data-tally]:not([hidden])')) {
        const meta = bounds(badge.parentNode.querySelector('small')),
          bb = bounds(badge);
        const range = document.createRange();
        range.selectNodeContents(badge.parentNode.querySelector('small'));
        const text = range.getBoundingClientRect();
        if (Math.min(bb.bottom, meta.bottom) > Math.max(bb.top, meta.top) && bb.left < text.right + 0.5)
          faults.push('overlap ' + badge.dataset.tally);
      }
      const end = list.querySelector('button:last-child');
      list.scrollTop = list.scrollHeight;
      const { x, y, width, height } = bounds(end);
      if (!end.contains(document.elementFromPoint(x + width / 2, y + height / 2))) faults.push('tail');
      list.scrollTop = 0;
      return faults;
    });
    if (issues.length) errors.push(w + ' ' + issues.join(' / '));
    await p.snap('vote-' + w + 'x' + h);
  }
}
async function run(b) {
  const a = await seat(b, '远方的同桌', false);
  assert(!(await a.locator('.next-vote').count()));
  const q = await seat(b, '随风', true, await a.evaluate(() => Hub.getState().code));
  await a.hit('.next-vote');
  await q.hit('.room-more');
  await q.hit('[data-vote-link]');
  assert.equal(await q.locator('[data-pick=avalon],[data-pick=uno],[data-pick=tools]').count(), 0);
  assert.equal(await q.locator('[data-pick=mahjong]').count(), 1);
  const choose = (p, key) => p.hit('[data-pick=' + key + ']');
  const voted = (p, k, v) => p.wait(([k, v]) => Hub.getState().ballot.tally[k] === v, [k, v]);
  await q.fill('#vote-query', 'ppT');
  assert.equal(await q.locator('[data-pick=bomberman]').count(), 1);
  await choose(q, 'bomberman');
  await q.sent('bomberman');
  await voted(a, 'bomberman', 1);
  assert.equal(await a.evaluate(() => Hub.getState().ballot.mine), null);
  await q.fill('#vote-query', '');
  await choose(a, 'mahjong');
  await a.sent('mahjong');
  await voted(q, 'mahjong', 1);
  await layout(q);
  await q.hit('.vote-rank');
  assert.deepEqual(
    await q.evaluate(() =>
      Array.from(document.querySelectorAll('[data-pick]'), (b) => b.dataset.pick)
        .slice(0, 2)
        .sort(),
    ),
    ['bomberman', 'mahjong'],
  );
  await q.setViewportSize({ width: 375, height: 667 });
  await choose(q, 'mahjong');
  await voted(a, 'mahjong', 2);
  await q.hit('.vote-reset');
  await q.sent(null);
  await q.hit('.vote-done');
  await a.hit('.vote-done');
  await a.waitForSelector('.sw-grid');
  const first = () => a.evaluate(() => document.querySelector('.sw-item [data-tally]').dataset.tally);
  assert.equal(await first(), 'mahjong');
  await q.hit('.next-vote');
  await choose(q, 'gomoku');
  await voted(a, 'gomoku', 1);
  assert.equal(await first(), 'mahjong');
  await a.snap('host-switch');
  await a.fill('#sw-query', 'wzq');
  await a.hit('.sw-item:has([data-tally=gomoku])');
  for (const p of [a, q]) {
    await p.wait(() => Hub.getState()?.game?.subgame === 'gomoku' && document.querySelector('.next-vote'));
    assert.equal(await p.locator('.vote-modal').count(), 0);
    assert.deepEqual(await p.evaluate(() => Hub.getState().ballot.tally), {});
  }
  await q.hit('.next-vote');
  await choose(q, 'tank');
  await q.sent('tank');
  await q.hit('.sheet-x');
  await q.hit('.room-home');
  await q.hit('.resume-bar .teal');
  await q.waitForSelector('.next-vote');
  await q.sent('tank');
  await q.snap('rejoined');
  await q.hit('.next-vote');
  await a.hit('.launch-btn');
  await q.wait(() => Hub.getState().game.phase === 'playing' && !document.querySelector('.vote-modal'));
  assert.equal(await q.evaluate(() => !!Hub.getState().ballot), false);
  await a.hit('button:has-text("认输")');
  await q.wait(() => Hub.getState().game.phase === 'ended');
  await q.hit('.room-more');
  await q.hit('[data-vote-link]');
  await a.evaluate(() => (window.beforeVote = document.querySelector('.board-surface')));
  await choose(q, 'doudizhu');
  await voted(a, 'doudizhu', 1);
  assert(await a.evaluate(() => window.beforeVote === document.querySelector('.board-surface')));
  await q.hit('.vote-done');
  await a.hit('.room-back');
  await a.waitForSelector('.next-vote');
  await q.sent('doudizhu');
  await a.hit('.seat-edit');
  await a.hit('.seat-ops .teal');
  await q.wait(() => Hub.getState().you === Hub.getState().host_id);
  await q.hit('.next-vote');
  await q.hit('.vote-done');
  await q.hit('.sw-item:has([data-tally=doudizhu])');
  await a.wait(() => Hub.getState().game_id === 'doudizhu');
  await q.wait(() => Hub.getState().game_id === 'doudizhu');
  assert.equal(await q.evaluate(() => Hub.getState().code), await a.evaluate(() => Hub.getState().code));
  for (const t of [a, q]) await t.evaluate(() => Hub.renderHome());
  console.log(
    engine,
    '2 people, 9 sizes, ties, late vote, recast, withdraw, rejoin, end, replay, handoff, switch',
    errors.length,
    'errors',
  );
  assert.deepEqual(errors, []);
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await run(b);
  } catch (e) {
    for (const [i, c] of b.contexts().entries())
      await c
        .pages()[0]
        ?.snap?.('error-' + i)
        .catch(() => {});
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 710));
  process.exitCode = 1;
});
