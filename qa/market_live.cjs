/* Live projections and disconnect boundaries for the market/stone/island renderer. */
'use strict';
const { run, wait, assert, failure } = require('./play_local.cjs');
const { desk } = require('./desk_play.cjs');
const report = { profiles: 0, scan: 0, pairs: 0, targets: 0, recovered: 0, shift: 0 };
const cmd = (t, a) => t.hit('[data-desk="' + a + '"]');
async function shot(t, name) {
  await wait(175);
  await t.snap(name);
  const d = await t.evaluate(() => {
    const panel = document.querySelector('.dx-sheet');
    if (!panel) return '';
    const w = panel.clientWidth;
    const box = panel.getBoundingClientRect();
    return panel.scrollWidth > w + 1
      ? 'scroll'
      : box.bottom > innerHeight + 1 || box.top < -1
        ? 'edge'
        : '';
  });
  assert.equal(d, '', t.device + ' ' + name + ' clipped ' + d);
  if (process.env.A11Y) {
    const res = await require('./access.cjs').scan(t);
    assert.deepEqual(res.failed, {}, name + ' ' + JSON.stringify(res.failed));
    report.scan++;
  }
  report.profiles++;
}
async function reconnect(t, peer, check) {
  const { you, game: g } = await t.state();
  const online = (v) => t.evaluate((x) => window.dispatchEvent(new Event(x ? 'online' : 'offline')), v);
  await t.context().setOffline(true);
  await online(false);
  await t.waitForSelector('#net-state');
  await peer.until((id) => Hub.getState().players.some((p) => p.id === id && !p.connected), you);
  assert(
    await t.evaluate(
      () => document.querySelector('#game-stage').inert && !document.querySelector('.dx-sheet'),
    ),
  );
  await check?.();
  assert(
    await t.evaluate(
      () =>
        !document.querySelector('.dx-sheet') &&
        !document.querySelector('#game-stage').contains(document.activeElement),
    ),
  );
  await t.context().setOffline(false);
  await online(true);
  await t.until(() => !document.querySelector('#game-stage').inert && !document.querySelector('.dx-sheet'));
  await peer.until((id) => Hub.getState().players.some((p) => p.id === id && p.connected), you);
  const after = await t.g();
  assert.equal(after.serial, g.serial, 'no unintended action on reconnect');
  assert.equal(after.key, g.key, 'still the same seat and turn');
  report.recovered++;
}
async function magic(b) {
  const { sides, turn, start, all, stop } = await desk(b, 'magic', [
    'desktop',
    'phone',
    'small',
    'side',
    'narrow',
  ]);
  await start();
  const active = await turn();
  const other = sides.filter((t) => t !== active);
  const estimate = (x) =>
    x > 0 && Math.round(x * 100) === 0
      ? '＜1%'
      : x < 1 && Math.round(x * 100) === 100
        ? '＞99%'
        : Math.round(x * 100) + '%';
  for (const s of sides) {
    await cmd(s, 'stones');
    const g = await s.g(),
      v = g.desk,
      choices = v.odds.filter((o) => o.chance > 0);
    assert.equal(v.players[v.seat].rack, null);
    const first = s.locator('[data-first]'),
      second = s.locator('[data-second]');
    await first.selectOption(String(choices.at(-1).spell));
    assert.equal(await second.locator('option').count(), 1);
    await shot(s, 'magic-pair');
    for (const a of choices) {
      await first.selectOption(String(a.spell));
      const expected = choices.filter((o) => o.spell >= a.spell).map((o) => o.spell);
      assert.deepEqual(
        await second.locator('option').evaluateAll((opts) => opts.map((o) => +o.value)),
        expected,
      );
      for (const y of expected) {
        await second.selectOption(String(y));
        const result = await s.evaluate(
          ([a, b]) => {
            const { desk } = Hub.getState().game;
            const o = SpellKit.pair({ ...desk, chainMin: null, castThisTurn: 0 }, a, b);
            return [
              o.chance,
              o.next,
              ...[...document.querySelectorAll('.dx-chain output b')].map((el) => el.textContent),
            ];
          },
          [a.spell, y],
        );
        assert.equal(result[2], estimate(result[0]));
        assert.equal(result[3], estimate(result[1]));
        report.pairs++;
      }
    }
    assert.equal((await s.g()).serial, g.serial);
    await s.hit('.sheet-x');
  }
  const v = await active.v(),
    N = sides.length;
  const select = v.odds.filter((o) => o.chance > 0);
  for (const { spell: n } of select) {
    await cmd(active, 'cast:' + n);
    const expected = v.players.map((p, i) =>
      i === v.seat
        ? n === 4 && v.secretCount
          ? 'gain'
          : null
        : n < 3 ||
            ([5, 6].includes(n) && i === (v.seat + 1) % N) ||
            ([5, 7].includes(n) && i === (v.seat + N - 1) % N)
          ? 'hurt'
          : null,
    );
    const marks = await active
      .locator('.dx-person')
      .evaluateAll((players) => players.map((p) => p.dataset.impact || null));
    assert.deepEqual(marks, expected);
    await cmd(active, 'clear');
    assert.equal(await active.locator('[data-impact]').count(), 0);
    report.targets += N;
  }
  const spell = select.at(-1).spell;
  await cmd(active, 'cast:' + spell);
  await shot(active, 'magic-selected');
  await cmd(active, 'stones');
  const otherSpell = select[0].spell;
  await reconnect(active, other[0], async () => {
    await active.keyboard.press(String(otherSpell));
    assert.equal(await active.locator('.dx-rune.chosen').getAttribute('data-desk'), 'cast:' + spell);
    await active.keyboard.press('Enter');
    await active.keyboard.press('Space');
  });
  await Promise.all(other.map((s) => cmd(s, 'stones')));
  const old = await active.g();
  await cmd(active, 'cast:' + otherSpell);
  await cmd(active, 'confirm');
  await all((s) => s.next(old));
  if ((await active.v()).active) {
    const g = await active.g();
    await cmd(active, 'act:stop');
    await all((s) => s.next(g));
  }
  const newActive = await turn();
  assert.notEqual(newActive, active);
  await newActive.waitForSelector('.dx-sheet', { state: 'detached' });
  for (const s of other.filter((s) => s !== newActive)) {
    assert.equal(await s.locator('.dx-estimates b').count(), 8);
    await s.hit('.sheet-x');
  }
  report.shift++;
  await stop();
}
async function gems(b) {
  const { sides, p, turn, start, all, stop } = await desk(b, 'gems', ['desktop', 'phone', 'small']);
  await start();
  const a = await turn(),
    initial = (await a.g()).serial,
    v = await a.v(),
    id = v.market[2][0].id;
  const seat = await all((s) => s.v());
  const b1 = sides[seat.findIndex((x) => x.seat === (v.seat + 1) % 3)],
    c = sides.find((s) => s !== a && s !== b1);
  const open = async (t, key) => {
    await cmd(t, 'gc:' + key);
    if (await t.locator('[data-desk="price:' + key + '"]').count()) await cmd(t, 'price:' + key);
    await t.waitForSelector('[data-pin]');
  };
  const marked = async (s, yes) => {
    assert.equal(await s.locator('[data-watched]').count(), +yes);
    assert.equal(await s.locator('[data-desk=watch]').count(), +yes);
    if (yes) assert.equal(await s.locator('[data-watched]').getAttribute('data-desk'), 'gc:' + id);
  };
  const advance = async (s) => {
    const g = await s.g();
    await cmd(s, 'confirm');
    await all((t) => t.next(g));
  };
  await open(c, id);
  await c.hit('[data-pin]');
  await shot(c, 'guild-small');
  await marked(c, true);
  await marked(a, false);
  await marked(b1, false);
  await c.hit('[data-pin]');
  await marked(c, false);
  await c.hit('[data-pin]');
  await c.hit('.sheet-x');
  await c.rejoin();
  await c.waitForSelector('[data-watched]');
  await marked(c, true);
  await cmd(c, 'watch');
  await open(a, id);
  await a.hit('[data-pin]');
  await shot(a, 'guild-before');
  await a.hit('.sheet-x');
  await open(b1, id);
  await b1.hit('[data-pin]');
  await shot(b1, 'guild-wait');
  for (const s of sides) await marked(s, true);
  assert.equal((await a.g()).serial, initial);
  await advance(a);
  await b1.waitForSelector('.dx-sheet', { state: 'detached' });
  await marked(b1, false);
  await c.waitForSelector('.dx-stream p:has-text("已离开市场")');
  assert.equal(await c.locator('[data-pin]').count(), 0);
  await c.hit('.sheet-x');
  await marked(c, false);
  await marked(a, true);
  assert.equal(await a.locator('.dx-hold [data-watched]').count(), 1);
  assert.equal(await turn(), b1);
  await cmd(a, 'watch');
  await reconnect(a, b1);
  await marked(a, true);
  const keep = async (t) => {
    await cmd(t, 'reserve:1');
    await advance(t);
  };
  const collect = async (t) => {
    const w = await t.v();
    const keys = Object.keys(w.bank)
      .filter((k) => k !== 'gold' && w.bank[k] > 0)
      .sort((x, y) => w.bank[y] - w.bank[x])
      .slice(0, 3);
    assert(keys.length > 0);
    for (const k of keys) await cmd(t, 'token:' + k);
    await advance(t);
  };
  for (let i = 0; i < 3; i++) {
    await keep(b1);
    await keep(c);
    await collect(a);
    if (i === 0) await shot(a, 'guild-watch');
  }
  await collect(b1);
  await collect(c);
  await cmd(a, 'watch');
  await shot(a, 'guild-calc');
  await a.hit('.sheet-x');
  await collect(a);
  const after = await a.v(),
    mine = after.players[after.seat];
  assert.equal(after.phase, 'discard');
  assert.equal(
    Object.values(mine.tokens).reduce((n, v) => n + v, 0),
    after.discard + 10,
  );
  await cmd(a, 'protect');
  const serial = (await a.g()).serial;
  const size = a.viewportSize(),
    layout = a.device;
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [1280, 720],
  ]) {
    await a.setViewportSize({ width, height });
    a.device = width + 'x' + height;
    await shot(a, 'guild-protect');
    const bounds = await a.locator('[data-desk=confirm]').boundingBox();
    assert(bounds && bounds.y + bounds.height <= height + 1, 'return controls clipped ' + a.device);
  }
  await a.setViewportSize(size);
  a.device = layout;
  await cmd(a, 'clear');
  assert(await a.locator('[data-desk=confirm]').isDisabled());
  await cmd(a, 'protect');
  assert.equal((await a.g()).serial, serial);
  await advance(a);
  const now = (await a.v()).players[v.seat];
  assert.equal(
    Object.values(now.tokens).reduce((n, x) => n + x, 0),
    10,
  );
  assert(now.tokens.gold === 1);
  await marked(a, true);
  await p.send('back_to_lobby');
  await all((s) => s.until(() => Hub.getState().game.phase === 'lobby'));
  await start();
  for (const s of sides) await marked(s, false);
  report.shift++;
  await stop();
}
async function island(b) {
  const { sides, start, all, stop, turn } = await desk(b, 'island', ['desktop', 'phone', 'small', 'side']);
  await start();
  const actor = await turn(),
    others = sides.filter((s) => s !== actor);
  const pre = await actor.g(),
    v = pre.desk,
    move = v.advice;
  assert.equal(move.type, 'settle');
  assert.deepEqual(v.rolls, Array(11).fill(0));
  await actor.hit('.dx-field [data-desk="site:settle:' + move.at + '"]');
  await cmd(actor, 'harvest');
  const current = () => actor.locator('.dx-mini [data-town]').count();
  assert.equal(await current(), 1);
  assert.equal(await actor.locator('[data-preview]').isChecked(), true);
  const snapshot = await actor.locator('.dx-meter').innerText();
  await actor.hit('[data-preview]');
  assert.equal(await current(), 0);
  assert.equal(
    await actor
      .locator('.dx-pips small')
      .evaluateAll((a) => a.filter((e) => e.textContent.includes('+')).length),
    0,
  );
  await actor.hit('[data-preview]');
  assert.equal(await current(), 1);
  assert.equal(await actor.locator('.dx-meter').innerText(), snapshot);
  await actor.hit('[data-roll="7"]');
  assert.equal(await actor.locator('.dx-mini [data-desk]').count(), 0);
  assert.equal(await actor.locator('.dx-yields b').count(), 4);
  await actor.locator('[data-roll="7"]').focus();
  await actor.keyboard.press('ArrowRight');
  assert.equal(await actor.locator('[data-roll="8"]').getAttribute('aria-pressed'), 'true');
  const size = actor.viewportSize(),
    layout = actor.device;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [820, 1180],
    [1366, 850],
  ]) {
    await actor.setViewportSize({ width, height });
    actor.device = width + 'x' + height;
    await shot(actor, 'island-site');
    const blocked = await actor.locator('[data-roll]').evaluateAll((nodes) =>
      nodes
        .filter((n) => {
          const b = n.getBoundingClientRect();
          return (
            document
              .elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
              ?.closest('[data-roll]') !== n
          );
        })
        .map((n) => n.dataset.roll),
    );
    assert.deepEqual(blocked, [], 'histogram taps blocked ' + actor.device);
  }
  await actor.setViewportSize(size);
  actor.device = layout;
  await reconnect(actor, others[0]);
  assert.equal(await actor.locator('[aria-pressed=true][data-desk^="site:"]').count(), 1);
  await all((s) => cmd(s, 'harvest'));
  for (const s of sides) {
    const old = (await s.g()).serial;
    for (let i = 2; i <= 12; i++) {
      await s.hit('[data-roll="' + i + '"]');
      assert.equal(await s.locator('.dx-prob strong').innerText(), i + ' 点');
      assert.equal(await s.locator('.dx-prob span').innerText(), 6 - Math.abs(7 - i) + '/36 组合');
      assert.equal(await s.locator('.dx-mini [data-desk]').count(), 0);
    }
    assert.equal((await s.g()).serial, old);
    await s.hit('[data-roll="7"]');
    await shot(s, 'island-robber');
  }
  await actor.hit('.sheet-x');
  assert.equal((await actor.g()).serial, pre.serial);
  await cmd(actor, 'confirm');
  await all((s) => s.next(pre));
  for (const s of others) assert.equal(await s.locator('.dx-mini [data-town]').count(), 1);
  const road = await actor.g();
  await cmd(actor, 'advise');
  await cmd(actor, 'confirm');
  await all((s) => s.next(road));
  const next = await turn();
  assert.notEqual(next, actor);
  await next.waitForSelector('.dx-harvest', { state: 'detached' });
  for (const s of others.filter((s) => s !== next)) {
    assert.equal(await s.locator('.dx-mini [data-road]').count(), 1);
    assert.equal(await s.locator('[data-roll="7"]').getAttribute('aria-pressed'), 'true');
    await s.hit('.sheet-x');
  }
  report.shift++;
  await stop();
}
const games = { magic, gems, island };
run(async (b) => {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(games))
    await games[name](b);
  console.log('OK', JSON.stringify(report));
}).catch(failure);
