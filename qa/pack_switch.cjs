/* Lost/late game assets must not cost a seat or change the current game. */
'use strict';
const assert = require('node:assert/strict'),
  pw = require('playwright-core');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  errors = [];
function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { resolve, promise };
}
const delay = (n) => new Promise((r) => setTimeout(r, n));
async function init(b, touch) {
  const p = await b.newPage({
    viewport: touch ? { width: 360, height: 755 } : { width: 1300, height: 880 },
    isMobile: touch && engine !== 'firefox',
    hasTouch: touch,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(7800);
  p.hit = (s) => (touch ? p.tap(s) : p.click(s));
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.split('\n')[0].slice(0, 110)));
  p.on('dialog', (d) => d.accept());
  const counts = (p.counts = new Map()),
    interrupt = (p.interrupt = new Map());
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== host) return r.abort();
    counts.set(u.pathname, (counts.get(u.pathname) || 0) + 1);
    const test = interrupt.get(u.pathname);
    if (test) {
      interrupt.delete(u.pathname);
      if (test === 'block') return r.abort();
      if (test === 'truncated')
        return r.fulfill({ status: 200, body: '/* empty script */', contentType: 'text/javascript' });
      await test.promise;
    }
    return r.continue();
  });
  await p.goto(host);
  await p.fill('#home-name', touch ? '钟声' : '阿南');
  return p;
}
const state = (p, key, phase = 'lobby') =>
  p.waitForFunction(
    ({ key, phase }) => {
      const st = Hub.getState();
      return st && Lounge.keyFor(st) === key && (!phase || st.game.phase === phase);
    },
    { key, phase },
  );
const loaded = (p, key) =>
  p.waitForFunction((key) => {
    const st = Hub.getState(),
      dt = document.querySelector('#game-stage')?.dataset;
    return (
      st &&
      Lounge.keyFor(st) === key &&
      dt?.tile === key &&
      dt.phase === st.game.phase &&
      !document.querySelector('.stage-wait') &&
      !!document.querySelector('.lobby-hero') &&
      st.players.every((q) => q.connected)
    );
  }, key);
const here = async (p, q, key) => {
  await p.evaluate((k) => Hub.doSwitch(k), key);
  await loaded(p, key);
  await state(q, key);
};
const retry = async (p) => {
  await p.waitForSelector('.stage-wait[role=alert] button');
  await p.hit('.stage-wait[role=alert] button');
};
async function check() {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    const a = await init(b, false),
      m = await init(b, true);
    m.interrupt.set('/ui/uno.js', 'block');
    await m.hit('[data-game=uno]');
    await m.waitForFunction(
      () =>
        !document.querySelector('#app').hasAttribute('aria-busy') &&
        document.querySelector('#toast').innerText.includes('下载'),
    );
    assert(!m.counts.has('/api/v2/create'));
    await m.hit('[data-game=uno]');
    await loaded(m, 'uno');
    assert.equal(m.counts.get('/ui/uno.css'), 1);
    assert.equal(m.counts.get('/ui/uno.js'), 2);
    await m.hit('.room-home');
    await m.waitForSelector('#home-name');
    console.log(engine, 'no room leaked on failed create, retry reused CSS');
    await a.hit('[data-game=gomoku]');
    await loaded(a, 'gomoku');
    const code = await a.evaluate(() => Hub.getState().code);
    m.interrupt.set('/ui/boards.css', 'block');
    await m.fill('#home-code', code);
    await m.hit('.join-bar button');
    await m.waitForSelector('.stage-wait[role=alert]');
    const seat = await m.evaluate(() => Hub.getState().you);
    await retry(m);
    await loaded(m, 'gomoku');
    await a.waitForFunction(
      () => Hub.getState().players.length === 2 && Hub.getState().players.every((p) => p.connected),
    );
    assert.equal(m.counts.get('/api/v2/join'), 1);
    assert.equal(m.counts.get('/ui/boards.js'), 1);
    assert.equal(m.counts.get('/ui/boards.css'), 2);
    console.log('join error and recovery kept the private seat');
    m.interrupt.set('/ui/chess.js', 'truncated');
    await here(a, m, 'chess');
    await retry(m);
    await loaded(m, 'chess');
    assert.equal(m.counts.get('/ui/chess.js'), 2);
    m.interrupt.set('/static/packs/desk/extra.js', 'block');
    await here(a, m, 'gems');
    await retry(m);
    await loaded(m, 'gems');
    assert.equal(m.counts.get('/static/packs/desk/extra.js'), 2);
    await here(a, m, 'magic');
    await loaded(m, 'magic');
    assert.equal(m.counts.get('/static/packs/desk/extra.js'), 2);
    console.log('truncated and interrupted module recovered');
    const held = deferred();
    m.interrupt.set('/ui/tank.js', held);
    await here(a, m, 'tank');
    await m.waitForSelector('.stage-wait');
    await here(a, m, 'poker');
    await loaded(m, 'poker');
    held.resolve();
    await m.waitForFunction(() => HallAssets.has('tank'));
    await delay(90);
    await loaded(m, 'poker');
    await here(a, m, 'tank');
    await loaded(m, 'tank');
    assert.equal(m.counts.get('/ui/tank.js'), 1);
    console.log('late tank download ignored after switch, cached for next game');
    const slow = deferred();
    m.interrupt.set('/ui/hex.js', slow);
    await here(a, m, 'hex');
    await m.waitForSelector('.stage-wait');
    await a.hit('.launch-btn');
    await m.waitForFunction(() => Hub.getState().game.phase !== 'lobby');
    slow.resolve();
    await m.waitForSelector('.hxsvg');
    assert.equal(await m.evaluate(() => Hub.getState().you), seat);
    assert.equal(await m.evaluate(() => Hub.getState().code), code);
    await a.evaluate(() => Hub.sendAction('back_to_lobby'));
    await loaded(m, 'hex');
    console.log('launch during download displays active board, not stale lobby');
    const pending = deferred();
    m.interrupt.set('/ui/salvo.css', pending);
    await here(a, m, 'artillery');
    await m.waitForSelector('.stage-wait');
    await m.hit('.room-home');
    await m.waitForSelector('#home-name');
    pending.resolve();
    await m.waitForFunction(() => HallAssets.has('artillery'));
    assert.equal(await m.locator('#game-stage').count(), 0);
    await m.hit('.resume-bar .teal');
    await loaded(m, 'artillery');
    assert.equal(await m.evaluate(() => Hub.getState().you), seat);
    for (const name of ['undercover', 'wavelength', 'mahjong', 'gomoku', 'uno', 'draw_guess', 'xiangqi']) {
      await here(a, m, name);
      await loaded(m, name);
      assert.equal(await m.evaluate(() => Hub.getState().you), seat);
      assert.equal(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    }
    await Promise.all([m.evaluate(() => Hub.prepareGames()), m.evaluate(() => Hub.prepareGames())]);
    assert.equal(m.counts.get('/ui/party.js'), 1);
    assert.equal(m.counts.get('/ui/boards.js'), 1);
    assert.equal(m.counts.get('/ui/arcade.css'), 1);
    await m.evaluate(() => Hub.sendAction('leave_seat'));
    await m.waitForSelector('#home-name');
    await a.waitForFunction(() => Hub.getState().players.length === 1);
    assert.deepEqual(errors, []);
    console.log('return to home during slow CSS, rejoin, switch, shared downloads and leave PASS');
  } finally {
    await b.close();
  }
}
check().catch((e) => {
  console.error(e.stack.split('\n').slice(0, 6).join('\n'));
  process.exitCode = 1;
});
