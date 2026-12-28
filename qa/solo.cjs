/* Assert every advertised solo game is actually playable from a clean home.
 * No room codes, credentials or session URLs are written to the test log. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/solo-' + engine;
const sizes = (process.env.SIZES || '390x844,1366x768').split(',').map((s) => s.split('x').map(Number));
const only = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const fail = [],
  checked = [];
function log(text) {
  console.log(text);
  fs.writeFileSync(out + '/report.json', JSON.stringify({ checked, fail }, null, 2));
}
async function play(b, w, h) {
  const mobile = w < 950,
    portrait = h > w;
  const p = await b.newPage({
    viewport: { width: w, height: h },
    hasTouch: mobile,
    isMobile: mobile && engine !== 'firefox',
    deviceScaleFactor: 1,
  });
  const hit = (s) => (mobile ? p.tap(s) : p.click(s));
  p.setDefaultTimeout(6700);
  const tag = w + 'x' + h;
  const snap = (name) =>
    p.screenshot({ path: out + '/' + name + '-' + tag + '.jpg', quality: 87, animations: 'disabled' });
  let key = 'welcome';
  let active = 0;
  p.on('pageerror', (e) =>
    fail.push({ key, tag, error: e.name + ' ' + String(e.message).split('\n')[0].slice(0, 70) }),
  );
  p.on('dialog', (d) => d.accept());
  p.on('websocket', (ws) =>
    ws.on('framesent', ({ payload }) => {
      if (typeof payload === 'string' && payload.includes('"solo_start"')) active++;
    }),
  );
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.goto(host);
  await p.waitForSelector('#home-name');
  await p.selectOption('#party-size', '1');
  assert.equal(await p.locator('#library .launch').count(), 31);
  const choices = await p.evaluate(() =>
    [...document.querySelectorAll('#library [data-solo]')].map((btn) => {
      const game = Lounge.find(btn.dataset.solo);
      if (
        !game ||
        game.client_only ||
        !Lounge.fits(game, 1) ||
        btn.clientHeight < 40 ||
        btn.scrollWidth > btn.clientWidth + 1
      )
        throw Error('invalid solo offer');
      return { key: game.key, min: game.min };
    }),
  );
  assert.equal(new Set(choices.map((g) => g.key)).size, 30);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w);
  await snap('solo');
  await hit('[data-game=gomoku]');
  await p.waitForSelector('#m-name');
  await hit('.create-box .sec');
  await hit('article:has([data-game=gomoku]) .tile-guide');
  await snap('guide');
  await hit('.book-buttons [data-solo=gomoku]');
  const gameReady = (key) =>
    p.waitForFunction((key) => {
      const s = Hub.getState();
      return (
        s &&
        Lounge.keyFor(s) === key &&
        s.game.phase !== 'lobby' &&
        s.players.every((x) => x.connected) &&
        !document.querySelector('.stage-wait')
      );
    }, key);
  const back = async () => {
    await p.evaluate(() => Hub.sendAction('back_to_lobby'));
    await p.waitForSelector('.lobby-hero');
  };
  await gameReady('gomoku');
  const id = await p.evaluate(() => Hub.getState().you);
  assert.equal(active, 1);
  await back();
  await hit('.room-home');
  await hit('.resume-bar .teal');
  await p.waitForSelector('.lobby-hero');
  assert.equal(id, await p.evaluate(() => Hub.getState().you));
  assert.equal(await p.evaluate(() => Hub.getState().players.length), 2);
  assert.equal(active, 1);
  await hit('.room-home');
  await p.fill('#home-name', '值夜班的鲸鱼');
  for (const g of choices) {
    key = g.key;
    if (only.length && !only.includes(key)) continue;
    try {
      const prev = active;
      await hit('#library [data-solo=' + key + ']');
      await gameReady(key);
      await p.waitForTimeout(['pitparty', 'billiards', 'drones'].includes(key) ? 880 : 190);
      const stats = await p.evaluate(() => {
        const s = Hub.getState();
        const t = document.getElementById('game-stage');
        return {
          bots: s.players.filter((x) => x.is_ai).length,
          people: s.players.filter((x) => !x.is_ai).length,
          extra: document.documentElement.scrollWidth - innerWidth,
          phase: s.game.phase,
          blank: !t.childElementCount,
          unavailable:
            /正在准备游戏|正在安排 AI 对手|加载失败|无法加载|请稍后重试|没有下载完|无法开始/.test(
              t.innerText,
            ),
        };
      });
      assert.equal(active - prev, 1, 'start sent more than once');
      assert.equal(stats.people, 1);
      assert.equal(stats.bots, g.min - 1);
      assert(!stats.blank && !stats.unavailable && stats.extra <= 1, JSON.stringify(stats));
      assert(!['lobby', 'ended'].includes(stats.phase));
      checked.push({ key, tag, ...stats });
      if (process.env.SNAP || ['gomoku', 'mahjong', 'uno', 'chess', 'drones', 'bomberman'].includes(key))
        await snap(key);
      await back();
      await hit('.room-home');
      await p.waitForSelector('#library');
    } catch (e) {
      fail.push({ key, tag, message: String(e.message).split('\n')[0].slice(0, 140) });
      await snap('error-' + key).catch(() => {});
      await p.evaluate(() => Hub.renderHome());
      await p.waitForSelector('#library');
      console.log('failed', key, tag, fail.at(-1).message);
    }
    if (checked.length % 10 === 0)
      log(
        engine +
          ' ' +
          tag +
          ' through ' +
          key +
          ' ' +
          checked.length +
          ' of ' +
          choices.length * sizes.length,
      );
  }
  await p.close();
}
(async () => {
  const b = await pw[engine].launch(
    engine === 'chromium' ? { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] } : {},
  );
  try {
    for (const [w, h] of sizes) await play(b, w, h);
  } finally {
    await b.close();
  }
  log(engine + ' ' + checked.length + ' solo starts passed, ' + fail.length + ' errors');
  if (fail.length) process.exitCode = 1;
})().catch((e) => {
  console.error(String(e.stack).slice(0, 700));
  process.exitCode = 1;
});
