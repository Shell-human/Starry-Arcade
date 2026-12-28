/* Interrupt real seats without logging room identifiers or message data.
 * Use this in addition to the gameplay suites to cover an unexpected reconnect
 * and a full tab reload with a draft in progress. */
'use strict';

const pw = require('playwright-core');
const { assert, out, host, wait } = require('./play_local.cjs');
const engine = process.env.BROWSER || 'chromium';
const errors = [];
const http = new URL(host).origin;
const report = {};
const filter = process.argv.slice(2);
const check = (val, what) => {
  report[what] = !!val;
  if (!val) errors.push(what);
};

function trace() {
  const meter = (window.wire = { reconnects: 0, images: 0, drops: 0, maxBytes: 0 });
  window.WebSocket = class extends WebSocket {
    constructor(...args) {
      super(...args);
      let first = true;
      meter.cut = () => this.close();
      this.addEventListener('message', (e) => {
        const msg = JSON.parse(e.data);
        if (msg.type === 'state') {
          if (first) {
            first = false;
            meter.reconnects++;
          }
          const snapshot = msg.state?.game;
          if (snapshot && ['showcase', 'ended'].includes(snapshot.phase))
            meter.maxBytes = Math.max(meter.maxBytes, new TextEncoder().encode(e.data).length);
        }
        if (msg.type === 'gartic_picture') {
          meter.images++;
          if (meter.drops > 0) {
            meter.drops--;
            e.stopImmediatePropagation();
          }
        }
      });
    }
  };
}

async function enter(b, key, phone, code, nick) {
  const ctx = await b.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 780 },
    locale: 'zh-CN',
    hasTouch: phone,
    isMobile: phone && engine !== 'firefox',
  });
  const t = await ctx.newPage();
  t.setDefaultTimeout(9000);
  t.on('dialog', (d) => d.accept());
  t.on('pageerror', (e) => errors.push(e.message.slice(0, 100)));
  await t.route('**/*', (r) =>
    ['data:', 'blob:'].includes(new URL(r.request().url()).protocol) ||
    new URL(r.request().url()).origin === http
      ? r.continue()
      : r.abort(),
  );
  await t.addInitScript(trace);
  t.hit = (sel) => (phone ? t.tap(sel) : t.click(sel));
  t.until = (fn, arg) => t.waitForFunction(fn, arg);
  t.view = () => t.evaluate(() => Hub.getState().game);
  t.phase = (ph) => t.until((ph) => Hub.getState()?.game?.phase === ph, ph);
  t.snap = async (label) => {
    check(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + ' fits');
    await t.screenshot({ path: out + '/' + label + '.jpg', quality: 88 });
  };
  t.healthy = (n) =>
    t.until(
      (n) =>
        wire.reconnects >= n &&
        !document.querySelector('#game-stage')?.inert &&
        document.querySelector('#net-state')?.hidden &&
        Hub.getState()?.players?.some((p) => p.id === Hub.getState().you && p.connected),
      n,
    );
  t.recover = async (reload, whileAway) => {
    const before = await t.evaluate(() => [
      Hub.getState().you,
      Hub.getState().code,
      Hub.getState().game.phase,
    ]);
    const n = await t.evaluate(() => wire.reconnects);
    if (reload) await t.reload();
    else await t.evaluate(() => wire.cut());
    if (whileAway) await whileAway();
    await t.healthy(reload ? 1 : n + 1);
    await t.phase(before[2]);
    await t.waitForSelector('#game-stage:not([inert]) > *');
    assert(
      await t.evaluate(([pid, code]) => Hub.getState().you === pid && Hub.getState().code === code, before),
    );
  };
  await t.goto(host);
  await t.fill('#home-name', nick || (phone ? '小麦' : '海棠'));
  if (code) {
    await t.fill('#home-code', code);
    await t.hit('.join-bar button');
  } else await t.hit('[data-game="' + key + '"]');
  await t.healthy(1);
  return t;
}

async function test(b, key, fn, count = 2) {
  if (filter.length && !filter.includes(key)) return;
  const p = await enter(b, key, true);
  const code = await p.evaluate(() => Hub.getState().code);
  const q = await enter(b, key, false, code);
  const sides = [p, q];
  for (let i = 2; i < count; i++) sides.push(await enter(b, key, i % 2 === 0, code, '朋友' + i));
  const both = (fn) => Promise.all(sides.map(fn));
  const phase = (ph) => both((t) => t.phase(ph));
  const start = async (ph) => {
    await p.until((n) => Hub.getState().players.length === n, count);
    await p.hit('.launch-btn');
    await phase(ph);
  };
  try {
    await fn({ p, q, both, start, phase, sides, key });
    await p.evaluate(() => Hub.sendAction('back_to_lobby'));
    await phase('lobby');
  } finally {
    await both((t) => t.context().close());
  }
}

async function relay({ p, q, both, start, phase }) {
  await start('write');
  const text = '一只猫，等你回来 ✦';
  await p.fill('#gt-txt', text);
  await p.recover(true);
  await p.waitForSelector('#gt-txt');
  check((await p.inputValue('#gt-txt')) === text, 'relay writing on refresh');
  if (!(await p.inputValue('#gt-txt'))) await p.fill('#gt-txt', text);
  await p.hit('.gt-write [type=submit]');
  await p.until(() => Hub.getState().game.submitted);
  check(await p.evaluate(() => !sessionStorage.hall_paper), 'relay clears writing');
  await q.fill('#gt-txt', '初春的雨天');
  await q.hit('.gt-write [type=submit]');
  await phase('draw');
  await both(async (t) => {
    const canvas = t.locator('#gt-cv');
    const r = await canvas.boundingBox();
    await t.mouse.move(r.x + r.width * 0.2, r.y + r.height * 0.25);
    await t.mouse.down();
    await t.mouse.move(r.x + r.width * 0.7, r.y + r.height * 0.88, { steps: 16 });
    await t.mouse.up();
    await t.hit('#gt-done');
  });
  await phase('guess');
  await q.fill('#gt-txt', text);
  await q.recover(true);
  await q.waitForSelector('#gt-txt');
  check((await q.inputValue('#gt-txt')) === text, 'relay guessing on refresh');
  if (!(await q.inputValue('#gt-txt'))) await q.fill('#gt-txt', text);
  await q.hit('.gt-write [type=submit]');
  await p.fill('#gt-txt', '一条小溪');
  await p.hit('.gt-write [type=submit]');
  await phase('showcase');
  await p.hit('#gt-next');
  await both((t) => t.until(() => document.querySelector('.gt-film img')?.naturalWidth));
  await p.snap('relay-open');
  await p.hit('#gt-next');
  await both((t) => t.until(() => Hub.getState().game.show_items?.length === 3));
  await both((t) => t.until(() => document.querySelector('.gt-film img')?.naturalWidth));
  check(await q.evaluate(() => wire.images === 1), 'relay one request per drawing');
  await q.recover(true);
  await q.until(() => document.querySelector('.gt-film img')?.naturalWidth);
  await p.hit('#gt-next');
  await p.until(() => Hub.getState().game.show_chain === 1);
  await q.evaluate(() => (wire.drops = 1));
  await p.hit('#gt-next');
  await q.waitForSelector('.gt-film [data-gt-photo]:enabled:not(.gt-loaded)');
  await q.hit('.gt-film [data-gt-photo]');
  await both((t) => t.until(() => document.querySelector('.gt-film img')?.naturalWidth));
  check(await q.evaluate(() => wire.images === 3), 'relay retry on dropped image');
  await p.hit('#gt-next');
  await p.until(() => Hub.getState().game.show_items?.length === 3);
  await p.hit('#gt-next');
  await phase('ended');
  await p.recover(true);
  await p.until(() => document.querySelector('.gt-fullbook img')?.naturalWidth);
  check(await p.evaluate(() => wire.images === 1), 'relay loads only selected story');
  await p.hit('[data-story="1"]');
  await p.until(() => document.querySelector('.gt-fullbook img')?.naturalWidth);
  check(await p.evaluate(() => wire.images === 2), 'relay loads second story');
  await p.hit('[data-story="0"]');
  await p.hit('#gt-save');
  await p.until(() => document.querySelector('.ink-export img')?.naturalWidth === 1000);
  await p.snap('relay-export');
  await p.hit('.ink-export .sheet-x');
  check(await p.evaluate(() => wire.images === 2), 'relay cache reused for export');
  report.relayMaxBytes = await p.evaluate(() => wire.maxBytes);
  check(report.relayMaxBytes < 8000, 'relay snapshots contain no photos');
}

async function drawGuess({ p, q, start, phase }) {
  await start('choosing');
  const [painter, reader] = (await p.view()).is_drawer ? [p, q] : [q, p];
  await painter.hit('.dg-choices button');
  await phase('drawing');
  await reader.fill('#dg-guess', '等待重连的猜测');
  await reader.recover(false);
  await reader.waitForSelector('#dg-guess');
  check((await reader.inputValue('#dg-guess')) === '等待重连的猜测', 'guess kept on reconnect');
  await reader.fill('#dg-guess', (await painter.view()).word);
  await reader.hit('#dg-form button');
  await phase('reveal');
}

async function teamCodes({ p, q, start }) {
  await start('playing');
  const lead = (await p.view()).is_spymaster ? p : q;
  await lead.waitForSelector('#cn-w');
  const g = await lead.view();
  const x = g.cards.findIndex((c) => c.role === g.my_team);
  await lead.hit('[data-cell="' + x + '"]');
  await lead.fill('#cn-w', '一次郊游');
  await lead.hit('[data-cn=cover]');
  const checkCover = async (title) => {
    await lead.waitForSelector('[data-cn=cover]');
    check(
      await lead.evaluate(() => {
        const cards = [...document.querySelectorAll('.cn-card:not(.rev)')];
        return (
          cards.length > 0 &&
          cards.every(
            (card) =>
              card.classList.contains('hidden') &&
              !card.innerText.includes('拟选') &&
              card.getAttribute('aria-pressed') !== 'true',
          ) &&
          document.querySelector('#cn-compose').hidden
        );
      }),
      title,
    );
  };
  await checkCover('codes cover');
  await lead.recover(false);
  await checkCover('codes cover on reconnect');
  await lead.snap('codes-reconnected');
  if (await lead.isVisible('#cn-w')) await lead.hit('[data-cn=cover]');
  await lead.recover(true);
  await checkCover('codes cover on refresh');
  if (!(await lead.isVisible('#cn-w'))) await lead.hit('[data-cn=cover]');
  await lead.fill('#cn-w', '一朵花');
  await lead.evaluate(() => window.dispatchEvent(new Event('blur')));
  await checkCover('codes cover on blur');
  if (!(await lead.isVisible('#cn-w'))) await lead.hit('[data-cn=cover]');
  check((await lead.inputValue('#cn-w')) === '一朵花', 'codes keep clue on blur');
}

async function wavelength({ p, q, start }) {
  await start('clue');
  const t = (await p.view()).is_psychic ? p : q;
  await t.waitForSelector('#wl-c');
  await t.fill('#wl-c', '一碗冰淇淋');
  await t.hit('[data-wl=mask]');
  await t.recover(false);
  await t.waitForSelector('[data-wl=mask]');
  const masked = () => t.locator('[data-wl=mask]').getAttribute('aria-pressed');
  check((await masked()) === 'true', 'wave cover on reconnect');
  if ((await masked()) === 'true') await t.hit('[data-wl=mask]');
  check((await t.inputValue('#wl-c')) === '一碗冰淇淋', 'wave keep clue on reconnect');
  await t.evaluate(() => window.dispatchEvent(new Event('blur')));
  check((await masked()) === 'true', 'wave cover on blur');
  await t.recover(true);
  await t.waitForSelector('[data-wl=mask]');
  check((await masked()) === 'true', 'wave cover on refresh');
}

async function heart({ p, q, start }) {
  await start('playing');
  const others = '[data-ft=remind]';
  const sealed = (t) =>
    t.evaluate(() =>
      [...document.querySelectorAll('[data-ft=remind]')].every(
        (b) => b.disabled && b.querySelector('b').textContent === '已盖牌',
      ),
    );
  for (const [seat, t] of [p, q].entries()) {
    await t.waitForSelector(others);
    check(!(await sealed(t)), 'heart initially open ' + seat);
    await t.hit(others);
    await t.waitForSelector('.ft-heart-pop');
    await t.recover(false);
    check(
      (await sealed(t)) && !(await t.locator('.ft-heart-pop').count()),
      'heart cover on reconnect ' + seat,
    );
    if (await t.locator('.ft-heart-pop').count()) await t.hit('.sheet-x');
    if (await sealed(t)) await t.hit('[data-ft=hide]');
    check(!(await sealed(t)), 'heart can unseal ' + seat);
    await t.recover(true);
    await t.waitForSelector(others);
    check(await sealed(t), 'heart cover on refresh ' + seat);
    await t.snap('heart-back-' + seat);
  }
}

async function secret({ q, key, start }) {
  await start({ avalon: 'reveal', undercover: 'describe', werewolf: 'role' }[key]);
  await q.hit('[data-my=peek]');
  await q.waitForSelector('.my-private');
  await q.recover(false);
  check(!(await q.locator('.my-private').count()), key + ' cover on reconnect');
  if (await q.locator('.my-private').count()) await q.hit('.my-private .sheet-x');
  await q.hit('[data-my=peek]');
  await q.waitForSelector('.my-private');
  await q.recover(true);
  check(!(await q.locator('.my-private').count()), key + ' cover on refresh');
}

async function radio({ start, sides }) {
  await start('encode');
  const t = (await Promise.all(sides.map(async (t) => ((await t.view()).answer ? t : null)))).find(Boolean);
  const hide = '[data-do=hide]';
  await t.hit(hide);
  await t.fill('[name=c2]', '温暖时光');
  await t.until(() => !!Hub.getState().game.partial[2]);
  await t.recover(false);
  const masked = () =>
    t.evaluate(
      () =>
        document.querySelector('[data-do=hide]')?.getAttribute('aria-expanded') === 'false' &&
        [...document.querySelectorAll('[data-key-slot]')].every((n) => n.textContent === '?') &&
        [...document.querySelectorAll('.pp-words b')].every((n) => n.lastChild.textContent === '•••'),
    );
  check(await masked(), 'radio cover on reconnect');
  check((await t.inputValue('[name=c2]')) === '温暖时光', 'radio preserve draft on reconnect');
  await t.recover(true);
  await t.waitForSelector(hide);
  check(await masked(), 'radio cover on refresh');
  check((await t.inputValue('[name=c2]')) === '温暖时光', 'radio preserve draft on refresh');
  await t.setViewportSize({ width: 320, height: 568 });
  await t.hit('.pp-help:last-child summary');
  await t.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
  await wait(200);
  await t.snap('radio-clock');
  check(
    await t.evaluate(() => document.querySelector('.pp-top time').getBoundingClientRect().top >= 0),
    'radio clock stays in view while reading rules',
  );
}

async function fib({ p, q, sides, start, phase }) {
  await start('quip');
  const form = '[data-form=lie] input';
  const teaser = '春日野餐';
  await p.fill(form, teaser);
  await p.recover(false);
  check((await p.inputValue(form)) === teaser, 'fib preserve draft on reconnect');
  await p.recover(true);
  check((await p.inputValue(form)) === teaser, 'fib preserve draft on refresh');
  check((await q.inputValue(form)) === '', 'fib draft isolated');
  await p.hit('[data-form=lie] [type=submit]');
  await q.hit('[data-do=skip]');
  await sides[2].hit('[data-do=skip]');
  await phase('fibvote');
  check(await p.evaluate(() => !sessionStorage.getItem('pp-fib-draft')), 'fib clear submitted draft');
}

async function truth({ p, q, start }) {
  await p.hit('[data-preset=mode][data-option=sync]');
  await p.until(() => Hub.getState().game.classic.settings.mode === 'sync');
  await start('playing');
  await p.hit('[data-ft=spin]');
  await q.hit('[data-choice="0"]');
  await q.hit('[data-ft=mine]');
  await q.waitForSelector('.ft-select-answer');
  await q.recover(false);
  check(!(await q.locator('.ft-select-answer').count()), 'truth cover on reconnect');
  check(
    (await q.view()).classic.sync.mine === 0 && (await p.view()).classic.sync.mine == null,
    'truth choice private',
  );
  await q.recover(true);
  check(
    (await q.view()).classic.sync.mine === 0 && !(await q.locator('.ft-select-answer').count()),
    'truth cover on refresh',
  );
  await p.setViewportSize({ width: 568, height: 320 });
  await p.hit('[data-choice="1"]');
  await p.waitForSelector('.ft-bars');
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await wait(520);
  await p.snap('truth-reveal');
  check(
    await p.evaluate(
      () => document.querySelector('[data-ft=spin]').getBoundingClientRect().bottom <= innerHeight + 1,
    ),
    'host can spin from landscape reveal',
  );
}

async function score({ p, q, start }) {
  await start('playing');
  await q.hit('[data-ft=scores]');
  await q.hit('.ft-csv input');
  await q.recover(false, async () => {
    await p.hit('[data-score] [data-num="1"]');
    await p.until(() => Hub.getState().game.classic.version > 0);
  });
  const rows = '.ft-scroll tbody tr:first-child td:last-child';
  await q.until((sel) => +document.querySelector(sel)?.textContent === 1, rows);
  check(await q.locator('.ft-csv input').isChecked(), 'score retain CSV preference');
  await q.recover(true);
  await q.hit('[data-ft=scores]');
  check(+(await q.innerText(rows)) === 1, 'score preserve missed point');
  check(!(await q.locator('.ft-csv input').isChecked()), 'score export anonymous after refresh');
}

async function bomb({ p, q, start }) {
  await start('playing');
  const t = (await p.evaluate(() => Hub.getState().game.cur_pid === Hub.getState().you)) ? p : q;
  const g = await t.view();
  await t.fill('#bp-inp', g.prompt_char + '明月');
  await t.recover(false);
  check((await t.inputValue('#bp-inp')) === g.prompt_char + '明月', 'bomb keep candidate on reconnect');
  check((await t.view()).deadline === g.deadline, 'bomb keep deadline on reconnect');
  await t.recover(true);
  check(
    (await t.view()).deadline === g.deadline && (await t.view()).seq === g.seq,
    'bomb keep deadline on refresh',
  );
}

(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await test(b, 'draw_guess', drawGuess);
    await test(b, 'gartic', relay);
    await test(b, 'codenames', teamCodes);
    await test(b, 'wavelength', wavelength);
    await test(b, 'heart', heart, 3);
    await test(b, 'undercover', secret, 4);
    await test(b, 'avalon', secret, 5);
    await test(b, 'werewolf', secret, 6);
    await test(b, 'encrypto', radio, 4);
    await test(b, 'fibfinder', fib, 3);
    await test(b, 'truth', truth);
    await test(b, 'score', score);
    await test(b, 'bombparty', bomb);
  } finally {
    await b.close();
  }
  console.log(engine, report);
  assert.deepEqual(errors, []);
})().catch((e) => {
  console.error(String(e.stack || e).slice(0, 950));
  process.exitCode = 1;
});
