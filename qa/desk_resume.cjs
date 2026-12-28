/* Cross-browser checks for live journals, keyboard operation and wire cuts.
 * Full hands and multi-pointer tests live in the three *_play.cjs scripts.
 */
'use strict';
const { run, wait, assert, out, failure } = require('./play_local.cjs');
const { desk, cursor, checkRack } = require('./desk_play.cjs');
const fs = require('node:fs'),
  path = require('node:path');
const suites = process.argv.slice(2);
const summary = {};
const trace = () => {
  const wire = (window.deskWire = { sessions: 0 });
  window.WebSocket = class extends WebSocket {
    constructor(...args) {
      super(...args);
      wire.cut = () => this.close();
      let seen = false;
      this.addEventListener('message', (e) => {
        if (!seen && JSON.parse(e.data).type === 'state') {
          seen = true;
          wire.sessions++;
        }
      });
    }
  };
};
async function setup(browser, key) {
  const joined = {
    newContext: async (opts) => {
      const ctx = await browser.newContext(opts);
      await ctx.addInitScript(trace);
      return ctx;
    },
  };
  const devices = ['desktop', 'phone', 'small'];
  if (key !== 'doudizhu') devices.push('narrow');
  const table = await desk(joined, key, devices, {
    0: { name: '银河长明夜航' },
    2: { name: 'Moonshine', reduce: true },
  });
  const report = (summary[key] = { cuts: 0, refresh: 0, keys: 0, updates: 0, focus: 0, hitTests: 0 });
  const { p, sides, start } = table;
  const landlord = key === 'doudizhu';
  const rack = landlord ? '.ld-hand [data-index]' : '#ds-hand [data-card]';
  for (const t of sides) {
    if (t.device === 'small') await t.setViewportSize({ width: 320, height: 568 });
    if (t.device === 'narrow') await t.setViewportSize({ width: 568, height: 320 });
    t.cards = t.locator(rack);
    t.chosen = () =>
      t.cards.evaluateAll((list) =>
        list
          .filter((b) => b.getAttribute('aria-pressed') === 'true')
          .map((b) => +(b.dataset.id ?? b.dataset.card)),
      );
    t.focused = () => t.cards.evaluateAll((list) => list.indexOf(document.activeElement));
    t.cmd = (cmd) => t.hit('[data-' + (landlord ? 'ld' : 'desk') + '="' + cmd + '"]');
    t.cut = async () => {
      const old = await t.state();
      const n = await t.evaluate(() => {
        deskWire.cut();
        return deskWire.sessions;
      });
      await t.until(
        (n) =>
          deskWire.sessions > n &&
          !document.querySelector('#game-stage')?.inert &&
          document.querySelector('#net-state')?.hidden,
        n,
      );
      const state = await t.state();
      assert(state.you === old.you && state.code === old.code, 'restored original seat');
      assert.equal(state.game.serial, old.game.serial);
      assert.deepEqual(state.game.desk.hand, old.game.desk.hand);
      report.cuts++;
    };
    t.closeSheet = async () => {
      await t.hit('[data-journal-back]');
      assert.equal(await t.locator('.table-live').count(), 0);
    };
    t.photo = async (label) => {
      await wait(220);
      await t.snap(key + '-' + label);
    };
  }
  await start();
  await table.all(async (t) => {
    const metrics = await checkRack(t, rack);
    assert.equal(metrics.collisions, 0, t.device + ' ' + JSON.stringify(metrics));
    assert(metrics.bottom <= metrics.height + 1, t.device + ' ' + JSON.stringify(metrics));
    report.hitTests += metrics.items;
  });
  console.log(key, 'opened', report.hitTests);
  return { ...table, report };
}
async function navigation(t, range, report) {
  const press = async (key, index, count) => {
    await t.keyboard.press(key);
    assert.equal(await t.focused(), index, t.device + ' ' + key + ' focus');
    if (count != null) assert.equal((await t.chosen()).length, count, t.device + ' ' + key + ' marked');
    report.keys++;
  };
  const n = await t.cards.count();
  await t.cards.nth(1).focus();
  await press('End', n - 1, 0);
  await press('Home', 0, 0);
  if (range) {
    await press('ArrowRight', 1, 0);
    await press('Shift+ArrowRight', 2, 2);
    await press('Shift+ArrowRight', 3, 3);
    await press('Shift+ArrowLeft', 2, 2);
    await press('Shift+End', n - 1, n - 1);
    await press('Shift+Home', 0, 2);
    await press('Escape', 0, 0);
  }
  const second = await t.cards.evaluateAll((list) =>
    list.findIndex((b) => b.parentElement !== list[0].parentElement),
  );
  if (second > 0) {
    await t.keyboard.press('ArrowDown');
    const pos = await t.focused();
    assert(pos >= second, 'down switches rows');
    await t.keyboard.press('ArrowUp');
    assert((await t.focused()) >= 0 && (await t.focused()) < second, 'up switches rows');
    report.keys += 2;
  }
}
async function tally(t) {
  const v = await t.v();
  const counts = await t
    .locator('.ld-count-grid>[data-rank]')
    .evaluateAll((list) =>
      list.map((cell) => [
        +cell.dataset.rank,
        +cell.querySelector('strong').textContent,
        cell.querySelectorAll('.mine').length,
        cell.querySelectorAll('.used').length,
      ]),
    );
  assert.equal(counts.length, 15);
  for (const [rank, n, mine, used] of counts) {
    assert.equal(mine, v.hand.filter((c) => c.rank === rank).length);
    assert.equal(used, v.played.filter((c) => c.rank === rank).length);
    assert.equal(n + mine + used, rank >= 16 ? 1 : 4);
  }
}
async function cards(browser, key) {
  const { p, q, turn, sides, stop, report } = await setup(browser, key);
  const ld = key === 'doudizhu',
    log = ld ? 'history' : 'log';
  for (const t of [p, q]) await navigation(t, true, report);
  if (ld) {
    const bidder = await turn(),
      g = await bidder.g();
    const other = sides.find((t) => t !== bidder && t.phone);
    await other.cmd('ledger');
    await tally(other);
    await bidder.hit('[data-ld=bid][value="3"]');
    await bidder.next(g);
    await tally(other);
    await other.photo('counter');
    await other.closeSheet();
    report.updates++;
  } else {
    const twin = await p.evaluate(() => {
      const hand = [
        { id: 1, rank: 8, suit: 'H' },
        { id: 55, rank: 8, suit: 'H' },
        { id: 12, rank: 8, suit: 'C' },
      ];
      const same = (a, b) => a.rank === b.rank && a.suit === b.suit;
      return [[55], [12], [1, 55]].map((ids) =>
        TableKit.matchMoves(hand, [[1], [1, 55]], new Set(ids), same),
      );
    });
    assert.deepEqual(twin, [[[55], [1, 55]], [], [[1, 55]]]);
    report.twins = twin.length;
  }
  const actor = await turn(),
    g = await actor.g();
  const target = sides[(sides.indexOf(actor) + 1) % sides.length];
  const bystander = sides[(sides.indexOf(actor) + 2) % sides.length];
  await target.cards.first().focus();
  await target.keyboard.press('Space');
  const ids = await target.chosen();
  assert.equal(ids.length, 1);
  if (ld) assert.equal(await target.locator('.ld-counter .marked').count(), 1);
  else assert.match(await target.locator('#ds-status').innerText(), /预选/);
  await target.cmd(log);
  await target.keyboard.press('Escape');
  assert.deepEqual(await target.chosen(), ids, 'closing journal preserves selection');
  await target.cut();
  assert.deepEqual(await target.chosen(), ids, 'cut preserves selection');
  await target.cmd(log);
  assert.equal(await target.locator('.table-journal li').count(), 0);
  await bystander.cards.nth(2).focus();
  await bystander.keyboard.press('Shift+ArrowRight');
  const byIds = await bystander.chosen();
  await actor.cmd('hint');
  await actor.cmd('play');
  await actor.next(g, 150);
  assert.equal(await target.locator('.table-journal li').count(), 1);
  assert.match(await target.locator('[data-journal-back]').innerText(), /轮到你/);
  await target.photo('journal');
  await target.closeSheet();
  report.updates++;
  assert.deepEqual(await target.chosen(), ids);
  assert.equal(await bystander.focused(), 3, 'retain peer focus on turn change');
  assert.deepEqual(await bystander.chosen(), byIds);
  await bystander.keyboard.press('Shift+ArrowLeft');
  assert.equal((await bystander.chosen()).length, 1, 'retain range origin on turn change');
  await bystander.keyboard.press('Escape');
  report.focus++;
  const pass = await target.g();
  assert.equal(pass.desk.active, true);
  const skip = async () => {
    await target.cmd('pass');
    await target.next(pass);
  };
  if (bystander.cd) {
    const rack = ld ? '.ld-hand [data-index]' : '#ds-hand [data-card]';
    const from = await cursor(bystander, rack, 0),
      to = await cursor(bystander, rack, 4);
    await bystander.drag(from, to, async () => {
      const prior = await bystander.chosen();
      assert.equal(prior.length, 5);
      await skip();
      assert.deepEqual(await bystander.chosen(), prior, 'pass during drag keeps the selection');
      assert.equal(await bystander.locator('.card-cursor').count(), 1);
    });
    assert.equal((await bystander.chosen()).length, 5);
    assert.equal(await bystander.locator('.card-cursor').count(), 0);
    report.drag = 1;
  } else await skip();
  const then = await bystander.g();
  await bystander.rejoin();
  assert.deepEqual((await bystander.v()).hand, then.desk.hand);
  assert.deepEqual((await bystander.g()).plays, then.plays);
  report.refresh++;
  await bystander.cut();
  await q.photo('table');
  await p.photo('table');
  await stop();
  console.log(key, 'passed', report);
}

async function unseen(t) {
  const values = await t
    .locator('.ds-counts>div>span b')
    .evaluateAll((list) => list.map((b) => +b.textContent));
  assert.equal(values.length, 27);
  assert.deepEqual(
    values,
    (await t.v()).visible.map((n) => 4 - n),
  );
  assert(await t.locator('.ds-counts').evaluate((d) => d.open && d.scrollWidth <= d.clientWidth + 1));
}
async function mahjong(browser) {
  const { p, q, sides, active, stop, report } = await setup(browser, 'mahjong');
  for (const t of [p, q]) await navigation(t, false, report);
  await p.cmd('hint');
  const initial = await p.chosen();
  assert.equal(initial.length, 3);
  await p.cmd('river');
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.chosen(), initial);
  await p.cut();
  assert.deepEqual(await p.chosen(), initial);
  await q.cmd('river');
  await q.hit('.ds-counts>summary');
  await unseen(q);
  await p.cards.nth(4).focus();
  for (const t of [sides[2], sides[3], p]) {
    const g = await t.g();
    if (t !== p) await t.cmd('hint');
    await t.cmd('exchange');
    await t.next(g);
    await unseen(q);
    report.updates++;
    if (t !== p) {
      assert.equal(await p.focused(), 4);
      assert.deepEqual(await p.chosen(), initial);
      report.focus++;
    }
  }
  await q.photo('unseen');
  await q.closeSheet();
  const swap = await q.g();
  await q.cmd('hint');
  await q.cmd('exchange');
  await q.next(swap);
  for (const t of sides) {
    const g = await t.g();
    assert(g.desk.legal.que);
    await t.cmd('que:' + g.desk.advice.suit);
    await t.next(g);
  }
  const actor = (await active())[0];
  const g = await actor.g(),
    v = g.desk;
  assert.equal(v.phase, 'play');
  assert(v.legal.discard.length);
  const watcher = sides.find((t) => t !== actor && t.phone);
  const read = sides.find((t) => t !== actor && t !== watcher && t.phone);
  await watcher.hit(watcher.cards.nth(1));
  assert.deepEqual(await watcher.chosen(), []);
  assert.match(await watcher.locator('#ds-status').innerText(), /未见/);
  assert((await watcher.locator('.ds-pick .ds-alike').count()) > 0);
  await watcher.photo('inspect');
  await read.cmd('river');
  await read.hit('.ds-counts>summary');
  await unseen(read);
  const id = v.legal.discard[0],
    kind = Math.floor(id / 4);
  await actor.hit('[data-card="' + id + '"]');
  assert.deepEqual(await actor.chosen(), [id]);
  assert.equal(
    await actor.locator('.ds-pick .ds-alike').count(),
    v.hand.filter((c) => Math.floor(c.id / 4) === kind).length,
  );
  await actor.cut();
  assert.deepEqual(await actor.chosen(), [id]);
  await actor.cmd('discard');
  await actor.next(g, 150);
  await unseen(read);
  report.updates++;
  if ((await watcher.v()).active) assert.equal(await watcher.locator('.ds-alike').count(), 0);
  assert.equal(await read.locator('.ds-modal article').count(), 4);
  assert((await read.locator('.ds-modal article .ds-tile').count()) > 0);
  await read.photo('river');
  await read.closeSheet();
  const saved = await actor.v();
  await actor.rejoin();
  report.refresh++;
  assert.deepEqual((await actor.v()).visible, saved.visible);
  await p.photo('table');
  await q.photo('table');
  await stop();
  console.log('mahjong passed', report);
}
async function play(browser) {
  for (const key of suites.length ? suites : ['doudizhu', 'guandan', 'mahjong']) {
    assert(['doudizhu', 'guandan', 'mahjong'].includes(key));
    if (key === 'mahjong') await mahjong(browser);
    else await cards(browser, key);
  }
  fs.writeFileSync(path.join(out, 'desk-resume.json'), JSON.stringify(summary, null, 2));
}
run(play).catch(failure);
