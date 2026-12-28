/* Real loopback sockets, loss at particular message boundaries, with no
   credentials, room codes or raw game messages in the test output. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929',
  engine = process.env.BROWSER || 'chromium';
assert.equal(new URL(host).hostname, '127.0.0.1');
const out = process.env.OUT || 'qa-results/link-' + engine;
fs.mkdirSync(out, { recursive: true });
const errors = [],
  wait = (ms) => new Promise((r) => setTimeout(r, ms));
function wire() {
  const metrics = (window.cable = {
    counter: 0,
    urls: 0,
    hello: 0,
    claims: 0,
    actions: 0,
    chats: 0,
    retries: 0,
    first: 0,
    mute: false,
    hold: false,
    frozen: false,
    dial: false,
    held: false,
  });
  const Real = WebSocket;
  window.WebSocket = class extends Real {
    constructor(address, ...args) {
      super(address, ...args);
      metrics.counter++;
      if (new URL(address).search) metrics.urls++;
      metrics.dial = true;
      metrics.frozen = false;
      metrics.cut = () => this.close();
      let first = true;
      const stall = metrics.hold;
      metrics.hold = false;
      this.addEventListener('message', (e) => {
        const kind = JSON.parse(e.data)?.type;
        if (stall || (metrics.mute && kind === 'pong')) {
          if (stall) metrics.held = true;
          metrics.frozen = true;
          e.stopImmediatePropagation();
          return;
        }
        if (first && kind === 'state') {
          first = false;
          metrics.held = false;
          metrics.first++;
        }
      });
    }
    send(text) {
      const item = JSON.parse(text);
      if (item.type === 'hello') {
        metrics.hello++;
        if (item.resume) metrics.retries++;
        else metrics.claims++;
      }
      if (item.type === 'action' || item.type === 'raw') metrics.actions++;
      if (item.type === 'chat') metrics.chats++;
      return super.send(text);
    }
  };
}
async function init(ctx, phone) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(7100);
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.split('\n')[0].slice(0, 110)));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.addInitScript(wire);
  p.hit = (sel) => (phone ? p.tap(sel) : p.click(sel));
  p.until = (fn, x, timeout = 8000) => p.waitForFunction(fn, x, { timeout });
  p.healthy = (n) =>
    p.until(
      (n) =>
        cable.first >= n &&
        document.querySelector('#net-state')?.hidden &&
        !document.querySelector('#game-stage').inert &&
        Hub.getState().players.find((q) => q.id === Hub.getState().you)?.connected,
      n,
      15000,
    );
  p.reset = async () => {
    await p.reload();
    await p.healthy(1);
    assert.deepEqual(await p.evaluate(() => [cable.urls, cable.retries, cable.claims]), [0, 1, 0]);
  };
  p.read = (fn) => p.evaluate(fn);
  p.snap = async (name) => {
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await p.screenshot({ path: out + '/' + name + '.jpg', quality: 91, animations: 'disabled' });
  };
  p.moves = (n) => p.until((n) => Hub.getState()?.game?.move_count === n, n);
  await p.goto(host);
  await p.waitForSelector('#home-name');
  return p;
}
async function connect(b) {
  const desktop = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const mobile = await b.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: engine !== 'firefox',
    hasTouch: true,
  });
  const d = await init(desktop, false),
    m = await init(mobile, true);
  try {
    await d.fill('#home-name', '夏天');
    await d.hit('[data-game=connect4]');
    await d.healthy(1);
    const code = await d.read(() => Hub.getState().code);
    await m.fill('#home-name', '小星');
    await m.fill('#home-code', code);
    await m.hit('.join-bar button');
    await m.healthy(1);
    const pid = await m.read(() => Hub.getState().you);
    const match = () => m.read(() => Hub.getState()?.players?.length === 2);
    const seated = async () => {
      assert(await match());
      assert.equal(await m.read(() => Hub.getState()?.you), pid);
      assert.equal(await m.read(() => cable.urls), 0);
      assert(
        await m.read(
          () =>
            location.href === location.origin + '/' &&
            typeof history.state.hallRoom === 'string' &&
            /^[a-f\d]{24}$/.test(history.state.hallRoom) &&
            Object.keys(history.state).length === 1,
        ),
      );
    };
    await d.until(
      () => Hub.getState().players.every((p) => p.connected) && Hub.getState().players.length === 2,
    );
    await d.hit('.launch-btn');
    await Promise.all([m, d].map((q) => q.waitForSelector('.c4-col')));
    const move = async (n, i = 0) => {
      await Promise.all([m.moves(n - 1), d.moves(n - 1)]);
      const p = (await d.read(() => Hub.getState().game.cur_pid === Hub.getState().you)) ? d : m;
      await p.hit('.c4-col:nth-child(' + (i + 1) + ')');
      await Promise.all([m.moves(n), d.moves(n)]);
    };
    await move(1);
    await move(2, 1);
    await seated();
    await m.reset();
    await seated();
    await m.moves(2);
    await m.reset();
    await seated();
    await m.moves(2);
    await move(3, 2);
    await m.snap('after-refresh');
    console.log(engine, 'same tab, two refreshes, next legal move');
    const lost = async () => {
      await m.waitForSelector('#net-state');
      assert(await m.read(() => document.querySelector('#game-stage').inert));
    };
    const noGhost = async () => {
      const old = await m.read(() => [cable.actions, cable.chats]);
      await m.evaluate(() => {
        Hub.sendAction('ready_seat', { ready: true });
        Hub.sendRaw({ type: 'never' });
        const input = document.querySelector('#chat-inp');
        input.value = '等我连回来';
        Hub.sendChat();
      });
      assert.deepEqual(await m.read(() => [cable.actions, cable.chats]), old);
    };
    const empty = async () => {
      assert.equal(await m.inputValue('#chat-inp'), '等我连回来');
      assert.equal(await m.read(() => cable.chats), 0);
      assert.equal(await d.read(() => Hub.getState().chat.some((e) => e.text === '等我连回来')), false);
    };
    const online = (value) =>
      m.evaluate((v) => window.dispatchEvent(new Event(v ? 'online' : 'offline')), value);
    await mobile.setOffline(true);
    await online(false);
    await lost();
    await d.until(() => Hub.getState().players[1].connected === false);
    await noGhost();
    const first = await m.read(() => cable.first);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [568, 320],
      [768, 1024],
      [1280, 720],
    ]) {
      await m.setViewportSize({ width, height });
      await m.snap('lost-' + width);
      assert(
        await m.read(() => {
          const r = document.querySelector('#net-state button').getBoundingClientRect();
          return r.x >= 0 && r.right <= innerWidth + 1 && r.height >= 38 && r.bottom < innerHeight;
        }),
      );
    }
    await m.setViewportSize({ width: 390, height: 844 });
    await mobile.setOffline(false);
    await online(true);
    await m.healthy(first + 1);
    await seated();
    await empty();
    await m.moves(3);
    await m.hit('.room-chat');
    await m.hit('.chat-form button');
    await d.until(() => Hub.getState().chat.filter((e) => e.text === '等我连回来').length === 1);
    await m.hit('.sheet-x');
    assert.equal(await m.read(() => cable.chats), 1);
    await move(4, 3);
    console.log(engine, 'offline 6 layouts, old controls blocked, draft retained, explicitly sent once');

    const recover = async (manual) => {
      const before = await m.read(() => cable.first);
      await m.evaluate(() => {
        cable.hold = true;
        cable.cut();
      });
      await lost();
      await m.until(() => cable.held);
      await m.until(() => document.querySelector('#net-state').textContent.includes('较慢'));
      await lost();
      const count = await m.read(() => cable.actions);
      await m.evaluate(() => Hub.sendAction('resign'));
      assert.equal(await m.read(() => cable.actions), count);
      if (manual) {
        await m.snap('slow');
        await m.hit('#net-state button:enabled');
      }
      await m.healthy(before + 1);
      await seated();
      await m.moves(4);
      assert.equal(await m.read(() => cable.actions), count);
    };
    await recover(true);
    await recover(false);
    console.log(engine, 'two missing first states, manual and automatic recovery, no stale action');
    const n = await m.read(() => cable.first);
    await m.evaluate(() => {
      cable.mute = true;
      window.dispatchEvent(new Event('online'));
    });
    await m.until(() => cable.frozen);
    await m.evaluate(() => (cable.mute = false));
    await lost();
    await m.healthy(n + 1);
    await seated();
    await move(5, 5);
    console.log(engine, 'missing heartbeat, fresh snapshot, no duplicated actions');

    const tab = await init(mobile, true);
    await tab.hit('.resume-bar .teal');
    await tab.healthy(1);
    assert.equal(await tab.read(() => Hub.getState().you), pid);
    await m.waitForSelector('#home-name');
    await m.evaluate(() => window.dispatchEvent(new Event('online')));
    await m.reload();
    await m.waitForSelector('#home-name');
    await wait(950);
    assert.equal(await m.read(() => cable.counter), 0);
    assert.equal(await tab.read(() => Hub.getState().game.move_count), 5);
    await tab.reset();
    await tab.moves(5);
    await d.until(() => Hub.getState().players[1].connected);
    await tab.hit('.room-home');
    await tab.waitForSelector('#home-name');
    await tab.reload();
    await tab.waitForSelector('.resume-bar');
    assert.equal(await tab.read(() => cable.counter), 0);
    await tab.hit('.resume-bar .teal');
    await tab.healthy(1);
    await tab.moves(5);
    await d.hit('.room-back');
    await tab.waitForSelector('.lobby-hero');
    await tab.evaluate(() => window.dispatchEvent(new Event('offline')));
    await tab.waitForSelector('#net-state');
    await d.until(() => !Hub.getState().players[1].connected);
    await d.evaluate(() => Hub.sendAction('kick', { pid: Hub.getState().players[1].id }));
    await d.until(() => Hub.getState().players.length === 1);
    await tab.evaluate(() => window.dispatchEvent(new Event('online')));
    await tab.waitForSelector('#home-name');
    assert.equal(await tab.locator('.resume-bar').count(), 0);
    await wait(900);
    assert.equal(await d.read(() => Hub.getState().players.length), 1);
    console.log(
      engine,
      'explicit handover, no takeover on inactive reload, intentional home, kick while offline',
    );
  } catch (error) {
    await m.snap('fail-mobile').catch(() => {});
    await d.snap('fail-desktop').catch(() => {});
    throw error;
  } finally {
    await mobile.close();
    await desktop.close();
  }
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await connect(b);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack?.split('\n').slice(0, 7).join('\n'));
  process.exitCode = 1;
});
