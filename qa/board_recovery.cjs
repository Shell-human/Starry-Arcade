/* Real room, real moves, one seat temporarily offline. Never logs room data. */
'use strict';
const pw = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium';
const out = process.env.OUT || path.join(process.cwd(), 'qa-results', 'boards-' + engine);
fs.mkdirSync(out, { recursive: true });
const errors = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const games = process.argv.slice(2);
const selected = games.length
  ? games
  : ['gomoku', 'connect4', 'xiangqi', 'othello', 'battleship', 'chess', 'hex', 'minesweeper'];
const shots = [];
const record = [];
const game = (p) => p.evaluate(() => Hub.getState().game);
const tile = (n) => '[data-square="' + n + '"]';
const cell = (i) => '[data-cell="' + i + '"]';
const mine = (r, c) => '.ms-cell[data-r="' + r + '"][data-c="' + c + '"]';
async function profile(browser, mobile) {
  const ctx = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 800 },
    locale: 'zh-CN',
    hasTouch: mobile,
    isMobile: mobile && engine !== 'firefox',
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8700);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.slice(0, 88)));
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url());
    return ['data:', 'blob:'].includes(url.protocol) || url.origin === host ? r.continue() : r.abort();
  });
  await p.addInitScript(() => {
    localStorage.setItem('board-local', JSON.stringify({ confirm: true, numbers: true, lens: true }));
    localStorage.setItem('chess-local', JSON.stringify({ confirm: true }));
    localStorage.setItem('hx-confirm', '1');
    window.boardProbe = { actions: 0, sounds: [], starts: 0 };
    const Real = WebSocket;
    window.WebSocket = class extends Real {
      constructor(...args) {
        super(...args);
        boardProbe.starts++;
      }
      send(text) {
        const kind = JSON.parse(text).type;
        if (kind === 'action' || kind === 'raw') boardProbe.actions++;
        return super.send(text);
      }
    };
  });
  p.mobile = mobile;
  p.hit = async (s) => {
    const t = typeof s === 'string' ? p.locator(s).first() : s;
    await (mobile ? t.tap() : t.click());
  };
  p.clickAt = async (sel, x, y) => {
    const n = p.locator(sel);
    await n.scrollIntoViewIfNeeded();
    const box = await n.boundingBox();
    const a = box.x + x * box.width,
      b = box.y + y * box.height;
    if (mobile) await p.touchscreen.tap(a, b);
    else await p.mouse.click(a, b);
  };
  p.installSoundCheck = () =>
    p.evaluate(() => {
      if (boardProbe.installed) return;
      const sfx = Hub.sfx;
      Hub.sfx = (name, ...args) => {
        boardProbe.sounds.push(name);
        return sfx(name, ...args);
      };
      boardProbe.installed = true;
    });
  p.actions = () => p.evaluate(() => boardProbe.actions);
  p.ready = () =>
    p.waitForFunction(() => {
      const state = window.Hub?.getState();
      return (
        state?.players.some((u) => u.id === state.you && u.connected) &&
        document.querySelector('#net-state')?.hidden &&
        !document.querySelector('#game-stage')?.inert
      );
    });
  p.mark = async (name) => {
    const tag = name + '-' + (mobile ? 'phone' : 'desktop');
    const delta = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(delta <= 1, 'horizontal overflow ' + tag + ' ' + delta);
    await p.screenshot({ path: path.join(out, tag + '.jpg'), quality: 90, fullPage: true });
    shots.push(tag);
  };
  p.down = async () => {
    p.before = await p.evaluate(() => {
      boardProbe.sounds.length = 0;
      window.dispatchEvent(new Event('offline'));
      return [boardProbe.actions, boardProbe.starts];
    });
    await p.waitForFunction(() => document.querySelector('#game-stage')?.inert);
  };
  p.up = async () => {
    await p.bringToFront();
    await p.evaluate(() => window.dispatchEvent(new Event('online')));
    await p.ready();
    const [actions, starts, sounds] = await p.evaluate(() => [
      boardProbe.actions,
      boardProbe.starts,
      boardProbe.sounds,
    ]);
    assert.equal(starts, p.before[1] + 1);
    assert.equal(actions, p.before[0], 'no buffered input');
    assert.deepEqual(
      sounds.filter((s) =>
        [
          'stoneDark',
          'stoneLight',
          'capture',
          'wood',
          'drop',
          'flip',
          'splash',
          'impact',
          'boom',
          'spread',
          'uncover',
          'flag',
        ].includes(s),
      ),
      [],
      'recovery must be quiet',
    );
  };
  await p.goto(host);
  await p.fill('#home-name', mobile ? '小舟' : '云帆');
  return p;
}
async function press(p, ...keys) {
  for (const key of keys) await p.keyboard.press(key);
}
async function pending(p, key) {
  if (key === 'gomoku') await p.clickAt('#gomoku-cv', 0.5, 0.5);
  if (key === 'connect4') {
    await p.focus('.c4-col:nth-child(3)');
    await press(p, 'ArrowRight', 'Enter');
  }
  if (key === 'othello') {
    await p.locator('.ot-cell:enabled').first().focus();
    await press(p, 'ArrowRight', 'Enter');
    assert.equal(await p.locator('.pinned-cell').count(), 1);
    await press(p, 'Escape');
    assert.equal(await p.locator('.pinned-cell').count(), 0);
    await press(p, 'Enter');
  }
  if (key === 'xiangqi') {
    await press(p, 'Tab');
    await p.focus('#xq-cv');
    await press(
      p,
      'ArrowRight',
      'ArrowRight',
      'ArrowRight',
      'Enter',
      'ArrowUp',
      'ArrowUp',
      'ArrowLeft',
      'Enter',
    );
    assert.equal(await p.locator('#board-confirm').innerText(), '确认 马二进三');
  }
  if (key === 'battleship') {
    await p.locator('.bs-cell.shootable').first().focus();
    await press(p, 'ArrowDown', 'ArrowRight', 'Enter');
  }
  await p.waitForSelector('#board-confirm:enabled');
}
async function duel(t, other, key) {
  await pending(t, key);
  await t.down();
  await t.up();
  await t.waitForSelector('#board-confirm:disabled');
  assert.equal((await game(t)).move_count, 0, 'recovery dropped a stale choice');
  await pending(t, key);
  await other.down();
  await t.waitForFunction(() => Hub.getState().players.some((p) => !p.connected));
  assert(await t.locator('#board-confirm').isEnabled(), 'presence did not discard a local draft');
  const before = await t.actions();
  await t.mark('choice-' + key);
  if (key === 'gomoku') await t.hit('#board-confirm');
  else await press(t, 'Enter');
  await t.waitForFunction(() => Hub.getState().game.move_count === 1);
  assert.equal(await t.actions(), before + 1);
  await other.up();
  const got = await game(other),
    expected = await game(t);
  assert.equal(got.move_count, 1);
  assert.deepEqual(got.last_move, expected.last_move);
  if (key === 'battleship') {
    assert.equal(got.opp_ships, undefined);
    assert.deepEqual(got.opp_shots, expected.my_shots);
  } else assert.deepEqual(got.board, expected.board);
  await other.mark('caught-' + key);
}
async function drawArrow(p, from, to, button = 'left') {
  const center = async (i) => {
    const b = await p.locator(tile(i)).boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  await p.mouse.move(...(await center(from)));
  await p.mouse.down({ button });
  await p.mouse.move(...(await center(to)), { steps: 7 });
  await p.mouse.up({ button });
}
async function chess(p, q) {
  const before = await p.actions();
  await drawArrow(p, 12, 28, 'right');
  assert.equal(await p.locator('.cg-ink path').count(), 1);
  await p.hit('[data-cg=sketch]');
  await p.hit(tile(6));
  assert.equal(await p.locator('.cg-ink circle').count(), 1);
  await p.focus(tile(6));
  await press(p, 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'Enter');
  assert.equal(await p.locator('.cg-ink path').count(), 2);
  await p.hit('[data-cg=flip]');
  await p.mark('chess-ink');
  assert.equal(await q.locator('.cg-ink *').count(), 0);
  assert.equal(await p.actions(), before);
  await p.hit('[data-cg=sketch]');
  await p.hit(tile(12));
  await p.hit(tile(28));
  assert.equal(await p.locator('.cg-ghost').count(), 1);
  await p.down();
  await p.up();
  assert.equal(await p.locator('.cg-ghost').count(), 0);
  assert.equal(await p.locator('.cg-ink path').count(), 2);
  assert.equal(await p.locator('.cg-cell').first().getAttribute('data-square'), '7');
  await q.down();
  await p.hit(tile(12));
  await p.hit(tile(28));
  await p.hit('[data-cg=confirm]');
  await p.waitForFunction(() => Hub.getState().game.desk.moves.length === 1);
  assert.equal(await p.locator('.cg-ink *').count(), 0);
  await q.up();
  await q.waitForFunction(() => Hub.getState().game.desk.moves.length === 1);
  await q.hit('[data-cg=sketch]');
  await q.hit(tile(52));
  await drawArrow(q, 62, 45);
  await q.mark('chess-ink');
  assert.equal(await q.locator('.cg-ink circle').count(), 1);
  await q.hit('[data-cg=erase]');
  await q.hit('[data-cg=sketch]');
  assert.equal(await q.locator('.cg-ink *').count(), 0);
  await q.hit(tile(52));
  await q.hit(tile(36));
  await q.hit('[data-cg=confirm]');
  await p.waitForFunction(() => Hub.getState().game.desk.moves.length === 2);
  assert.equal((await game(p)).desk.moves[1].san, 'e5');
}

async function hex(p, q, phone) {
  await p.hit(cell(84));
  assert(await p.locator('[data-hx-ok]').isEnabled());
  await p.down();
  await p.up();
  assert.equal(await p.locator('.hx-pinned').count(), 0);
  await q.down();
  await p.focus(cell(83));
  await press(p, 'ArrowRight', 'Enter', 'Enter');
  await p.waitForFunction(() => Hub.getState().game.moves.length === 1);
  await q.up();
  await q.waitForSelector('[data-swap]');
  const size = () => phone.locator(cell(0)).boundingBox();
  const tall = await size();
  assert.equal(await phone.locator('.av-hx').getAttribute('data-direction'), 'tall');
  await q.mark('hex-swap');
  await phone.hit('.hx-caption');
  const wide = await size();
  assert.equal(await phone.locator('.av-hx').getAttribute('data-direction'), 'wide');
  assert(tall.height > wide.height);
  await phone.hit('.hx-caption');
  await q.hit('[data-swap]');
  await p.waitForFunction(() => Hub.getState().game.swapped);
  await p.hit(cell(21));
  await p.hit('[data-hx-ok]');
  await q.waitForFunction(() => Hub.getState().game.moves.length === 2);
  await q.hit(cell(96));
  await phone.setViewportSize({ width: 844, height: 390 });
  if (phone === q) {
    await q.waitForSelector('.av-hx[data-direction=wide] .hx-pinned');
    assert.equal(await q.locator('.hx-pinned').getAttribute('data-cell'), '96');
  } else {
    await phone.waitForSelector('.av-hx[data-direction=wide]');
  }
  await q.hit('[data-hx-ok]');
  await p.waitForFunction(() => Hub.getState().game.moves.length === 3);
  assert.equal((await game(p)).moves[2][0], 96);
  await phone.setViewportSize({ width: 390, height: 844 });
}
async function mines(p, q) {
  await q.down();
  await p.focus(mine(6, 6));
  await press(p, 'Enter');
  await p.waitForFunction(() => Hub.getState().game.started_at > 0);
  assert(
    await p.evaluate(() => document.activeElement.matches('.ms-cell:enabled')),
    'keyboard focus preserved after opening a blank region',
  );
  await q.up();
  const g = await game(q);
  assert.deepEqual(g.grid, (await game(p)).grid);
  let probe;
  for (let y = 0; !probe && y < g.h; y++)
    for (let x = 0; !probe && x < g.w; x++) {
      const count = g.grid[y][x];
      if (count < 1) continue;
      const covered = [];
      for (let r = y - 1; r <= y + 1; r++)
        for (let c = x - 1; c <= x + 1; c++) if (g.grid[r]?.[c] === -1) covered.push([r, c]);
      if (covered.length > count) probe = { y, x, count, covered };
    }
  assert(probe, 'no numbered boundary');
  const { y, x, count, covered } = probe;
  const anchor = mine(y, x);
  await p.hover(anchor);
  assert.equal(await p.locator('[data-ms-brush=need]').count(), covered.length);
  await p.mouse.down();
  await q.hit('button:has-text("插旗")');
  const [a, b] = covered[0];
  await q.hit(mine(a, b));
  await p.waitForFunction(([r, c]) => Hub.getState().game.grid[r][c] === -2, [a, b]);
  const n = await p.actions();
  await p.mouse.up();
  await wait(45);
  assert.equal(await p.actions(), n, 'changed neighbours cancelled chord');
  for (const [r, c] of covered.slice(1, count)) await q.hit(mine(r, c));
  await p.waitForFunction((n) => Object.keys(Hub.getState().game.flag_owners).length === n, count);
  await p.hover('.ms-actions button:first-child');
  await p.hover(anchor);
  assert.equal(await p.locator('[data-ms-brush=open]').count(), covered.length - count);
  await p.mark('mines-chord');
  await p.hover('.ms-actions button:first-child');
  assert.equal(await p.locator('[data-ms-brush]').count(), 0);
}
async function main() {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  let p, q;
  try {
    p = await profile(b, false);
    q = await profile(b, true);
    const both = (f) => Promise.all([p, q].map(f));
    await p.hit('[data-game="' + selected[0] + '"]');
    await p.ready();
    await q.fill('#home-code', await p.evaluate(() => Hub.getState().code));
    await q.hit('.join-bar button');
    await both((t) =>
      t.waitForFunction(() => Hub.getState()?.players.filter((u) => u.connected).length === 2),
    );
    const ids = await both((t) => t.evaluate(() => Hub.getState().you));
    for (const [i, key] of selected.entries()) {
      if (i) await p.evaluate((k) => Hub.doSwitch(k), key);
      await both((t) =>
        t.waitForFunction(
          (k) =>
            window.Hub?.getState()?.game.phase === 'lobby' &&
            Lounge.keyFor(Hub.getState()) === k &&
            document.querySelector('.lobby-hero'),
          key,
        ),
      );
      await both((t) => t.installSoundCheck());
      if (key === 'hex') {
        await p.hit('.av-choice button:text-is("13")');
        await p.waitForFunction(() => Hub.getState()?.game.options.size === 13);
      }
      await p.hit('.launch-btn');
      if (key === 'battleship') {
        await both((t) => t.waitForSelector('.bs-deploy'));
        await p.hit('[data-deploy=shuffle]');
        await p.waitForFunction(() => Hub.getState().game.layout === 1);
        assert.equal((await game(q)).layout, 0);
        await both((t) => t.hit('button:has-text("确认布舰")'));
      }
      await both((t) => t.waitForFunction(() => Hub.getState()?.game.phase === 'playing'));
      if (key === 'chess') {
        await both((t) => t.waitForSelector('.cg-grid'));
        const own = (await game(p)).desk.active;
        await chess(own ? p : q, own ? q : p);
      } else if (key === 'hex') {
        await both((t) => t.waitForSelector('.hxsvg'));
        const own = (await game(p)).seats[0] === ids[0];
        await hex(own ? p : q, own ? q : p, q);
      } else if (key === 'minesweeper') {
        await both((t) => t.waitForSelector('.ms-grid'));
        await mines(p, q);
      } else {
        await both((t) => t.waitForSelector('.board-surface'));
        const own = (await game(p)).cur_pid === ids[0];
        await duel(own ? p : q, own ? q : p, key);
      }
      await both(async (t) => {
        await t.reload();
        await t.ready();
      });
      const after = await both((t) => t.evaluate(() => Hub.getState().you));
      assert(
        ids.every((id, i) => id === after[i]),
        'seat order changed',
      );
      await both((t) =>
        t.waitForFunction(
          (k) =>
            Lounge.keyFor(Hub.getState()) === k &&
            Hub.getState()?.game.phase === 'playing' &&
            document.querySelector('.board-surface,.cg-grid,.hxsvg,.ms-grid'),
          key,
        ),
      );
      await q.mark('refresh-' + key);
      await p.evaluate(() => Hub.sendAction('back_to_lobby'));
      await both((t) => t.waitForFunction(() => Hub.getState()?.game.phase === 'lobby'));
      assert.deepEqual(errors, []);
      record.push(key);
      console.log('PASS', engine, key, 'offline move + refresh');
    }
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ engine, record, shots }, null, 2));
  } catch (err) {
    for (const t of [p, q]) await t?.mark('failure').catch(() => {});
    throw err;
  } finally {
    await b.close();
  }
}
main().catch((e) => {
  console.error(
    String(e.stack || e)
      .replace(/([?&]token=)[^&\s]+/gi, '$1…')
      .slice(0, 1300),
    errors,
  );
  process.exitCode = 1;
});
