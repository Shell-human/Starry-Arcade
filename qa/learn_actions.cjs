/* Public UI paths on an isolated local server. Exercise actual input, lost
 * downloads, live rooms and the case where a second player has not loaded
 * their exercise by the time the host starts. No private state in reports. */
'use strict';
const assert = require('node:assert/strict'),
  pw = require('playwright-core'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929',
  engine = process.env.BROWSER || 'chromium';
assert.equal(new URL(host).hostname, '127.0.0.1');
const out = process.env.OUT || 'qa-results/gestures-' + engine;
fs.mkdirSync(out, { recursive: true });
const fail = [],
  step = (id) => '[data-step="' + id + '"]';
const visible = async (p, s) => p.waitForSelector(s);
const gone = async (p, s) => p.waitForSelector(s, { state: 'detached' });
const wait = (n) => new Promise((r) => setTimeout(r, n));
const defer = () => {
  let open;
  const job = new Promise((r) => (open = r));
  return { job, open };
};
async function page(b, touch = false) {
  const p = await b.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: touch,
    isMobile: touch && engine !== 'firefox',
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  });
  p.setDefaultTimeout(7200);
  p.on('pageerror', (e) => fail.push(e.name + ' ' + e.message.split('\n')[0].slice(0, 100)));
  p.hit = (s) => (touch ? p.tap(s) : p.click(s));
  p.action = (id) => p.hit(step(id));
  p.snap = (label) => p.screenshot({ path: out + '/' + label + '.jpg', quality: 90 });
  p.on('dialog', (d) => d.accept());
  p.actions = 0;
  p.joins = 0;
  p.gate = new Map();
  p.counts = new Map();
  p.on('websocket', (w) =>
    w.on('framesent', (f) => {
      try {
        if (['action', 'raw', 'chat'].includes(JSON.parse(f.payload).type)) p.actions++;
      } catch {}
    }),
  );
  await p.route('**/*', async (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== host) {
      fail.push('external request');
      return r.abort();
    }
    if (r.request().method() === 'POST') p.joins++;
    const path = u.pathname;
    p.counts.set(path, (p.counts.get(path) || 0) + 1);
    const gate = p.gate.get(path);
    if (gate) {
      p.gate.delete(path);
      if (gate === 'offline') return r.abort();
      if (gate === 'blank')
        return r.fulfill({ status: 200, contentType: 'text/javascript', body: '/* incomplete */' });
      await gate.job;
    }
    return r.continue();
  });
  await p.goto(host);
  await visible(p, '#home-name');
  return p;
}
async function open(p, key) {
  await p.hit('article:has([data-game="' + key + '"]) .tile-guide');
  await p.hit('.try-one');
  await visible(p, '.lesson[data-lesson=' + key + ']');
  await wait(270);
}
const close = async (p) => {
  await p.keyboard.press('Escape');
  await gone(p, '.modal');
};
const retry = async (p) => {
  await p.hit('[data-ls-reset]');
  await wait(260);
};
const won = async (p) => {
  await visible(p, '.lesson[data-complete]');
  assert.equal(await p.locator('.ls-note').getAttribute('data-tone'), 'ok');
};
async function coord(p, s, x = 0.5, y = 0.5) {
  const b = await p.locator(s).boundingBox();
  assert(b, s);
  return { x: b.x + b.width * x, y: b.y + b.height * y };
}
async function driver(p, touch) {
  const c = touch ? await p.context().newCDPSession(p) : null;
  const finger = (type, pt) =>
    c.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints: pt ? [{ x: pt.x, y: pt.y, id: 1 }] : [],
    });
  const down = async (pt) => {
    if (c) return finger('Start', pt);
    await p.mouse.move(pt.x, pt.y);
    await p.mouse.down();
  };
  const move = (pt) => (c ? finger('Move', pt) : p.mouse.move(pt.x, pt.y));
  const up = () => (c ? finger('End') : p.mouse.up());
  async function slide(points, cancel = false) {
    await down(points[0]);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        n = 9;
      for (let j = 1; j <= n; j++)
        await move({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n });
    }
    if (cancel) await finger('Cancel');
    else await up();
    await wait(60);
  }
  return { down, up, move, slide };
}
async function gestures(b, touch) {
  const p = await page(b, touch),
    d = await driver(p, touch);
  const ids = (names) => Promise.all(names.split(' ').map((id) => coord(p, step(id))));
  await open(p, 'draw_guess');
  await d.slide(await ids('p0 p1 p2'));
  assert.equal(await p.locator('.ls-node[aria-pressed=true]').count(), 3);
  await p.action('undo');
  await d.slide(await ids('p1 p2'));
  await p.action('ok');
  await won(p);
  await retry(p);
  await d.slide(await ids('p2 p1 p0'));
  await p.action('ok');
  await won(p);
  await close(p);
  for (const [key, which, len] of [
    ['doudizhu', 'h3 h4', 2],
    ['mahjong', 'h2 h0', 3],
  ]) {
    await open(p, key);
    const cards = () => p.locator('.ls-hand [aria-pressed=true]').count();
    if (touch) {
      await d.slide(await ids(which), true);
      assert.equal(await cards(), 0, key + ' cancel');
    }
    await d.slide(await ids(which));
    assert.equal(await cards(), len, key + ' drag');
    await d.slide(await ids(which));
    assert.equal(await cards(), 0, key + ' deselect');
    await d.slide(await ids(which));
    await p.action('submit');
    await won(p);
    await close(p);
  }
  await open(p, 'wavelength');
  await d.slide([await coord(p, '.ls-dial', 0.48, 0.16), await coord(p, '.ls-dial', 0.81, 0.49)]);
  const v = +(await p.inputValue('.ls-range'));
  assert(v > 77 && v < 90, v);
  await p.action('lock');
  await won(p);
  await close(p);
  for (const [key, delta, n] of [
    ['tank', 21 / 55, 39],
    ['artillery', 12 / 35, 46],
    ['icepop', 37 / 104, 37],
    ['billiards', 4 / 9, -10],
  ]) {
    await open(p, key);
    await d.slide([await coord(p, '.ls-sight', 0.2), await coord(p, '.ls-sight', 0.2 + delta)]);
    const v = +(await p.inputValue('.ls-range'));
    assert.equal(v, n, key + ' drag');
    await p.action('fire');
    await won(p);
    assert.equal(await p.locator('.ls-range').isDisabled(), true);
    await close(p);
  }
  console.log(
    touch ? 'touch' : 'mouse',
    'freehand, undo, card swipe both ways, dial, four trajectory drags',
  );
  const charge = async (id, when) => {
    const where = await coord(p, step(id));
    await d.down(where);
    await p.waitForFunction(
      (n) => Number(document.querySelector('.ls-track').getAttribute('aria-valuenow')) >= n,
      when,
    );
    // Keep the hold even if the pointer leaves the original button.
    await d.move({ ...where, y: where.y - 68 });
    await d.up();
  };
  await open(p, 'pitparty');
  if (touch) {
    await d.down(await coord(p, step('drift')));
    await d.move(await coord(p, '.ls-arena'));
    await d.up();
    await visible(p, '.ls-note[data-tone=retry]');
  }
  await charge('drift', 36);
  await won(p);
  await retry(p);
  await charge('drift', 63);
  await won(p);
  await close(p);
  await open(p, 'websoccer');
  await p.action('right');
  await charge('high', 51);
  await won(p);
  await retry(p);
  await p.action('left');
  await charge('low', 52);
  await won(p);
  await close(p);
  await open(p, 'webtennis');
  await p.action('serve');
  // Poll on animation frames. Selector backoff can skip a 264 ms hit window.
  await p.waitForFunction(() => document.querySelector('.ls-timed'));
  await p.action('serve');
  await won(p);
  await retry(p);
  await d.down(await coord(p, step('serve')));
  await won(p);
  await d.up();
  await close(p);
  await open(p, 'pitparty');
  await d.down(await coord(p, step('drift')));
  await close(p);
  await d.up();
  await wait(140);
  assert.equal(p.joins, 0);
  assert.equal(p.actions, 0);
  console.log(
    touch ? 'touch' : 'mouse',
    'drifts, two penalty targets, two taps, held serve, close mid-hold',
  );
  await p.close();
}
async function keyboard(b) {
  const p = await page(b),
    press = (k) => p.keyboard.press(k);
  await open(p, 'bomberman');
  for (const key of ['Space', 'ArrowRight', 'ArrowLeft']) await press(key);
  await visible(p, '.ls-note[data-tone=retry]');
  assert.match(await p.textContent('.ls-note'), /水弹/);
  await press('ArrowUp');
  await won(p);
  await close(p);
  await open(p, 'tetris');
  for (const k of ['ArrowUp', 'ArrowRight', 'Space']) await press(k);
  await won(p);
  await close(p);
  await open(p, 'webracing');
  await press('d');
  await press('w');
  await won(p);
  await close(p);
  await open(p, 'artillery');
  await p.focus('.ls-range');
  for (let i = 0; i < 12; i++) await press('ArrowRight');
  await press('Space');
  await won(p);
  await close(p);
  await open(p, 'webtennis');
  await p.keyboard.down('Space');
  await won(p);
  await p.keyboard.up('Space');
  await close(p);
  await open(p, 'pitparty');
  await p.keyboard.down('Shift');
  await visible(p, '.ls-timed');
  await p.keyboard.up('Shift');
  await won(p);
  await close(p);
  await open(p, 'websoccer');
  await press('ArrowRight');
  await p.keyboard.down('k');
  await visible(p, '.ls-timed');
  await wait(101);
  await p.keyboard.up('k');
  await won(p);
  await close(p);
  assert.equal(p.joins, 0);
  assert.equal(p.actions, 0);
  console.log('keyboard passage through seven exercises and blocked bomb square');
  await p.close();
}

async function network(b) {
  const p = await page(b);
  for (const [key, file, reason] of [
    ['gomoku', '/ui/lesson.css', 'offline'],
    ['artillery', '/static/js/art_path.js', 'blank'],
    ['icepop', '/static/js/ice_path.js', 'offline'],
    ['billiards', '/static/js/pool_table.js', 'blank'],
  ]) {
    p.gate.set(file, reason);
    await p.hit('article:has([data-game="' + key + '"]) .tile-guide');
    await p.hit('.try-one');
    await visible(p, '.try-one:has-text("重新加载")');
    await p.hit('.try-one');
    await visible(p, '.lesson[data-lesson=' + key + ']');
    await close(p);
    assert.equal(p.counts.get(file), 2, file);
  }
  const q = await page(b, true);
  q.gate.set('/ui/lesson.js', 'blank');
  await q.hit('article:has([data-game=uno]) .tile-guide');
  await q.hit('.try-one');
  await visible(q, '.try-one:has-text("重新加载")');
  await q.hit('.try-one');
  await visible(q, '.lesson[data-lesson=uno]');
  assert.equal(q.counts.get('/ui/lesson.js'), 2);
  await close(q);
  await p.close();
  await q.close();
  console.log('aborted stylesheet, empty script and interrupted trajectory modules recover');
}
async function seats(b) {
  const a = await page(b),
    q = await page(b, true);
  await a.fill('#home-name', '阿南');
  await a.hit('[data-game=gomoku]');
  await visible(a, '.lobby-hero');
  const code = await a.evaluate(() => Hub.getState().code);
  await q.fill('#home-name', '晚星');
  await q.fill('#home-code', code);
  await q.hit('.join-bar button');
  await visible(q, '.lobby-hero');
  const seat = await q.evaluate(() => Hub.getState().you);
  const guide = async () => {
    if (await q.locator('.room-help').isVisible()) await q.hit('.room-help');
    else {
      await q.hit('.room-more');
      await q.hit('.room-tool:has-text("怎么玩")');
    }
    await q.hit('.try-one');
  };
  const job = defer();
  q.gate.set('/ui/lesson.js', job);
  await guide();
  await visible(q, '.try-one[aria-busy=true]');
  await a.hit('.launch-btn');
  await q.waitForFunction(() => Hub.getState().game.phase === 'playing');
  job.open();
  await q.waitForFunction(() => typeof window.playFirstMove === 'function');
  await gone(q, '.playbook,.lesson');
  for (const key of ['gomoku', 'bomberman', 'tank']) {
    if (key === 'gomoku') await a.evaluate(() => Hub.sendAction('back_to_lobby'));
    else await a.evaluate((key) => Hub.doSwitch(key), key);
    await visible(q, '#game-stage[data-tile=' + key + '] .lobby-hero');
    if (key === 'tank') await gone(q, '.lesson');
    await guide();
    await visible(q, '.lesson[data-lesson=' + key + ']');
    if (key === 'gomoku') {
      await q.action('c3-2');
      await won(q);
      await q.hit('[data-ls-back]');
      await visible(q, '.playbook');
      await q.hit('.try-one');
      await visible(q, '.lesson');
      await a.hit('.launch-btn');
      await q.waitForFunction(() => Hub.getState().game.phase === 'playing');
      await gone(q, '.lesson');
    }
    if (key === 'bomberman') await q.action('drop');
    if (key === 'tank') {
      assert(!q.counts.has('/static/js/tank_path.js'), 'reused room solver');
      await q.action('fire');
      await a.hit('.launch-btn');
      await q.waitForFunction(() => Hub.getState().game.phase !== 'lobby');
      await gone(q, '.lesson');
      await wait(960);
    }
  }
  assert.equal(await q.evaluate(() => Hub.getState().you), seat);
  assert.equal(q.actions, 0, 'guest must never act for real during a lesson');
  assert.equal(await q.evaluate(() => Hub.getState().code), code);
  assert.equal(await q.locator('#modal-root>*').count(), 0);
  await a.close();
  await q.close();
  console.log('two seats stable, zero exercise frames, delayed, open, in-motion and table-change cases');
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  const sections = {
    pointer: () => gestures(b, false),
    keys: () => keyboard(b),
    network: () => network(b),
    seats: () => seats(b),
  };
  if (engine === 'chromium') sections.touch = () => gestures(b, true);
  try {
    for (const [k, run] of Object.entries(sections)) {
      if (process.argv.length > 2 && !process.argv.slice(2).includes(k)) continue;
      try {
        await run();
      } catch (e) {
        console.error(k, e.stack.split('\n').slice(0, 12).join('\n'));
        fail.push(k);
        for (const c of b.contexts())
          for (const page of c.pages()) {
            await page.screenshot({ path: out + '/failed-' + k + '.jpg' }).catch(() => {});
            await page.close().catch(() => {});
          }
      }
    }
    assert.deepEqual(fail, []);
    console.log(engine, 'all passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 240));
  process.exitCode = 1;
});
