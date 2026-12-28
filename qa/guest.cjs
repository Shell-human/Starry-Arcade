/* Real seat reservation, release and a spectator in an unconnected profile.
 * No fake clock. Test the invitation screen with a form that stays mounted. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/guest-' + engine;
fs.mkdirSync(out, { recursive: true });
const errors = [];
async function page(b, mobile) {
  const p = await b.newPage({
    viewport: mobile ? { width: 375, height: 667 } : { width: 1366, height: 768 },
    hasTouch: mobile,
    isMobile: mobile && engine !== 'firefox',
  });
  p.setDefaultTimeout(10500);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.slice(0, 95)));
  p.hit = (s) => (mobile ? p.tap(s) : p.click(s));
  p.snap = (t) => p.screenshot({ path: out + '/' + t + '.jpg', quality: 88, animations: 'disabled' });
  p.joins = 0;
  p.polls = 0;
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== host) return r.abort();
    if (url.pathname === '/api/v2/join') p.joins++;
    if (url.pathname.startsWith('/api/v2/room/')) p.polls++;
    return r.continue();
  });
  return p;
}
async function run(b) {
  const a = await page(b, false),
    q = await page(b, true),
    v = await page(b, true);
  await a.goto(host);
  await a.fill('#home-name', '星光');
  await a.hit('[data-game=gomoku]');
  await a.waitForSelector('.lobby-hero');
  const code = await a.evaluate(() => Hub.getState().code);
  const url = host + '/?join=' + code;
  await a.hit('.room-title');
  await a.waitForSelector('.invite-title:has-text("等待入座")');
  await q.goto(url);
  await q.waitForSelector('.join-preview .game-art');
  await q.fill('.join-prompt input', '第二席');
  await q.hit('.join-prompt .teal');
  await q.waitForSelector('.lobby-hero');
  await a.waitForSelector('.invite-title:has-text("已满座")');
  await v.goto(url);
  await v.waitForSelector('.room-availability.watching');
  await v.fill('.join-prompt input', '第三位');
  await v.snap('full');
  await v.keyboard.press('Enter');
  await v.waitForSelector('.join-prompt .teal:enabled');
  assert.equal(v.joins, 0, 'Enter must refresh only');
  await q.hit('.room-more');
  await q.hit('.room-tool:has-text("离开并让座")');
  await q.waitForSelector('#home-name');
  await a.waitForSelector('.invite-title:has-text("等待入座")');
  await v.bringToFront();
  await v.waitForSelector('.join-prompt .teal:has-text("进入房间"):enabled');
  assert.equal(await v.inputValue('.join-prompt input'), '第三位');
  assert.equal(v.joins, 0);
  assert(v.polls >= 3);
  await v.snap('seat');
  await v.hit('.join-prompt .teal');
  await v.waitForSelector('.lobby-hero');
  assert.equal(v.joins, 1);
  await a.hit('.sheet-x');
  await a.hit('.launch-btn');
  await v.waitForFunction(() => Hub.getState().game.phase === 'playing');
  await v.hit('.room-home');
  await v.goto(url);
  await v.hit('.join-prompt .teal:has-text("继续游戏")');
  await v.waitForFunction(() => Hub.getState()?.game.phase === 'playing');
  assert.equal(v.joins, 2);
  await a.evaluate(() => Hub.doSwitch('uno'));
  await a.waitForSelector('#game-stage[data-tile=uno] .lobby-hero');
  await a.hit('.launch-btn');
  await a.waitForFunction(() => Hub.getState().game.phase !== 'lobby');
  await q.goto(url);
  await q.waitForSelector('.room-availability:has-text("暂不能加入")');
  await q.fill('.join-prompt input', '回来啦');
  await q.snap('active');
  await a.hit('.room-back');
  await a.waitForSelector('.lobby-hero');
  await q.hit('.join-prompt .teal');
  await q.waitForSelector('.join-prompt .teal:has-text("进入房间")');
  assert.equal(await q.inputValue('.join-prompt input'), '回来啦');
  assert.equal(q.joins, 1);
  await q.hit('.join-prompt .sec');
  const polls = q.polls;
  await q.goto(host + '/?join=ZZZ99');
  await q.waitForSelector('.room-availability:has-text("失效")');
  assert(await q.locator('.join-prompt .teal').isHidden());
  await q.hit('.join-prompt .sec');
  await q.waitForSelector('#home-name');
  assert.equal(q.polls, polls + 1);
  for (const t of [v, a]) await t.evaluate(() => Hub.renderHome());
  console.log(engine, 'full, auto refresh, seat release, occupied Enter, active game, rejoin, expired');
  assert.deepEqual(errors, []);
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await run(b);
  } catch (e) {
    for (const [i, ctx] of b.contexts().entries())
      await ctx
        .pages()[0]
        ?.snap?.('error-' + i)
        .catch(() => {});
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 660));
  process.exitCode = 1;
});
