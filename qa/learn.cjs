/* End-to-end hands-on exercises. No private state from other rooms is used.
 * Paths here are written independently of the lesson helpers. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const english = process.env.UI_LANG === 'en';
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/learn-' + engine;
const sizes = (process.env.SIZES || '320x568,568x320,390x844,1366x768')
  .split(',')
  .map((s) => s.split('x').map(Number));
const only = process.argv.slice(2),
  dry = !!process.env.SIZE_ONLY,
  two = !dry && process.env.BOTH !== '0';
const rangePath =
  (n, id, selector = '.ls-range') =>
  async ({ p, hit, cls }) => {
    await p.locator(selector).fill(String(n));
    await hit(cls(id));
  };
const atTime = (n, id, orient) => async (params) => {
  const { p, hit, cls } = params;
  if (!(await p.locator('.ls-pause').isVisible())) await hit(cls('steps'));
  if (orient) await hit(cls(orient));
  await rangePath(n, id, '.ls-pause')(params);
};
const cases = {
  gomoku: ['c0-0', 'c3-2', 'c2-1'],
  xiangqi: ['c1-3 c1-1', 'c1-3 c5-3', 'c3-4 c3-0'],
  chess: ['c1-3 c1-2', 'c1-3 c2-1', 'c3-3 c2-1'],
  othello: ['c0-4', 'c3-3', 'c1-3'],
  connect4: ['0', '3', '3'],
  battleship: ['c4-1', 'c4-2', 'c1-1'],
  minesweeper: ['c1-1', 'flag c1-1', 'flag c3-1'],
  hex: ['c0-0', 'c2-2', 'c2-2'],
  doudizhu: ['h0 h1 submit', 'h3 h4 submit', 'h3 h4 submit'],
  poker: ['h0 h1 h2 h3 h4 submit', 'h0 h1 h3 h5 h6 submit', 'h0 h2 h3 h4 h6 submit'],
  guandan: ['h0', 'h1', 'h0'],
  mahjong: ['h1 h2 h3 submit', 'h0 h1 h2 submit', 'h1 h2 h3 submit'],
  uno: ['call h1', 'call h0', 'call h1'],
  blackjack: ['stand', 'draw draw stand', 'draw draw stand'],
  gems: ['g3', 'g1 g1 take', 'g3 g3 take'],
  magic: ['m3 cast', 'm4 cast', 'm5 cast'],
  island: ['v2', 'v0 v1', 'v0 v3'],
  draw_guess: ['p1', 'p0 p1 p2 ok', 'p2 p1 p0 ok'],
  gartic: ['w1 w2 ok', 'w0 w3 ok', 'w0 w2 ok'],
  bombparty: ['w4', 'w2 w0', 'w1 w4'],
  codenames: ['w2', 'w0 w4 ok', 'w3 w1 ok'],
  wavelength: ['lock', rangePath(84, 'lock'), rangePath(18, 'lock')],
  avalon: ['s1 ok', 's1 s2 ok', 's3 s5 ok'],
  werewolf: ['s1', 's2 ok', 's1 ok'],
  undercover: ['look w0', 'look w1', 'look look w0'],
  heart: ['s2 ok', 's1 ok', 's2 ok'],
  truth: ['a1 ok', 'a0 ok', 'a1 ok'],
  score: ['confirm', 'swap p5 confirm', 'swap p2 confirm'],
  tools: ['roll', 'd0 d2 roll', 'd1 d2 roll'],
  encrypto: ['w0 w1 w2 ok', 'w1 w3 w0 ok', 'w2 w0 w1 ok'],
  fibfinder: ['a2', 'a1 ok', 'a0 ok'],
  bomberman: ['drop b3-2 b2-2', 'drop b3-2 b3-1', 'drop b3-2 b3-1'],
  tetris: ['down', 'turn r down', 'turn l down'],
  snake: ['station', 'pearl station', 'pearl station'],
  drones: ['air A', 'air B', 'land A'],
  artillery: ['fire', rangePath(46, 'fire'), rangePath(53, 'fire')],
  tank: ['fire', rangePath(39, 'fire'), rangePath(42, 'fire')],
  icepop: ['fire', rangePath(37, 'fire'), rangePath(-37, 'fire')],
  billiards: ['fire', rangePath(-10, 'fire'), rangePath(20, 'fire')],
  webracing: ['throttle', 'right throttle', 'left throttle'],
  pitparty: [atTime(14, 'drift'), atTime(37, 'drift'), atTime(65, 'drift')],
  webtennis: [atTime(82, 'serve'), atTime(51, 'serve'), atTime(44, 'serve')],
  websoccer: [atTime(10, 'low', 'left'), atTime(54, 'high', 'right'), atTime(65, 'low', 'left')],
};
const wait = (n) => new Promise((r) => setTimeout(r, n));
const report = [],
  failures = [];
const cls = (s) => '[data-step="' + s + '"]';
fs.mkdirSync(out, { recursive: true });
const save = () => fs.writeFileSync(out + '/report.json', JSON.stringify({ report, failures }, null, 2));
function fail(stage, error) {
  failures.push(
    stage +
      ' ' +
      String(error)
        .split('\n')[0]
        .replace(/(?:http|ws)\S+/g, '…')
        .slice(0, 165),
  );
  console.error(failures.at(-1));
}
async function size(p) {
  return p.evaluate(() => {
    const box = document.querySelector('.lesson');
    const r = (el) => el.getBoundingClientRect(),
      pad = box.querySelector('.ls-pad');
    const buttons = [...box.querySelectorAll('button,input,textarea,select')].filter(
      (b) => b.offsetWidth && b.offsetHeight,
    );
    const diff = (el) => Math.floor(el.scrollWidth - el.clientWidth);
    const page = document.documentElement;
    const tag = (b) => b.dataset.step || b.classList[0] || b.tagName;
    const crop = buttons.filter((b) => diff(b) > 2 || b.scrollHeight > b.clientHeight + 2).map(tag);
    const obscured = buttons
      .filter((b) => {
        if (pad.contains(b) && box.dataset.complete) return false;
        const { x, y, width, height } = r(b);
        return !b.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })
      .map(tag);
    return {
      w: Math.round(r(box).width),
      h: Math.round(r(box).height),
      dx: Math.max(diff(box), diff(pad), page.scrollWidth - innerWidth),
      dy: box.scrollHeight - box.clientHeight,
      pad: Math.round(r(pad).height),
      crop,
      obscured,
      tiny: buttons.filter((b) => Math.min(b.offsetHeight, b.offsetWidth) < 24).map(tag),
      note: box.querySelector('.ls-note').dataset.tone,
    };
  });
}
async function profile(b, width, height) {
  const tag = width + 'x' + height;
  const touch = width < 950,
    keyboard = !touch && !dry;
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch && engine !== 'firefox',
    deviceScaleFactor: 1,
    reducedMotion: process.env.REDUCE ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(4900);
  let mark = tag + ' home',
    opens = 0;
  const req = [];
  p.on('websocket', () => fail(mark, 'unexpected seat'));
  p.on('pageerror', (e) => fail(mark, e.name + ' ' + e.message));
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== host) {
      fail(mark, 'external request');
      return r.abort();
    }
    if (u.pathname.startsWith('/ui/')) req.push(u.pathname.slice(4));
    if (r.request().method() !== 'GET') fail(mark, 'non-GET ' + u.pathname);
    return r.continue();
  });
  const hit = async (s) => {
    const l = p.locator(s);
    if (keyboard) {
      await l.focus();
      await p.keyboard.press('Enter');
    } else if (touch) await l.tap();
    else await l.click();
  };
  const play = async (path) => {
    if (typeof path === 'function') await path({ p, hit, cls, touch, keyboard });
    else
      for (const step of path.split(' ')) {
        await hit(cls(step));
        await p.waitForSelector('.ls-pad[aria-busy]', { state: 'detached' });
      }
    await p.waitForSelector('.ls-pad[aria-busy]', { state: 'detached' });
  };
  const snap = async (name) => {
    if (process.env.NO_SNAPS) return;
    await p.screenshot({
      path: out + '/' + name + '-' + tag + '.jpg',
      quality: 90,
      animations: 'disabled',
    });
  };
  try {
    await p.goto(host+(english?'/?lang=en':''));
    await p.waitForSelector('#home-name');
    if (english) await p.waitForSelector('html[lang=en] .tile-guide');
    const leftovers = async () => p.evaluate(() => {
      const el = document.querySelector('.modal');
      if (!el) return ['missing modal'];
      const texts = [el.innerText,...[...el.querySelectorAll('[aria-label],[title],svg text')].map(n =>
        (n.getAttribute('aria-label') || n.getAttribute('title') || n.textContent || ''))];
      return [...new Set(texts.join('\n').split('\n').filter(t=>/[\u3400-\u9fff]/u.test(t)))];
    });
    const keys = await p.evaluate(() => Lounge.all().map((g) => g.key));
    if (!only.length) assert.deepEqual(Object.keys(cases).sort(), [...keys].sort());
    for (const key of only.length ? only : keys) {
      const entry = { key, width, height, engine };
      const check = async (state) => {
        mark = tag + ' ' + key + ' ' + state;
        // Measure geometry at rest, including final chip position after a
        // capture. A translating knight intentionally crosses square borders.
        await p.evaluate(() =>
          Promise.allSettled(
            document
              .querySelector('.ls-scene')
              .getAnimations({ subtree: true })
              .filter((a) => a.effect.getComputedTiming().endTime < 1400)
              .map((a) => a.finished),
          ),
        );
        const v = await size(p);
        if (english) {
          v.words = await leftovers();
          if (v.words.length && !process.env.AUDIT) fail(mark, 'untranslated '+v.words.join(' / '));
        }
        entry[state] = v;
        if (v.dx > 1 || v.dy > 2 || v.obscured.length || v.crop.length || v.tiny.length)
          fail(mark, JSON.stringify(v));
        if (process.env.A11Y && state === 'play') {
          const ax = await require('./access.cjs').scan(p);
          entry[state].ax = ax;
          if (Object.keys(ax.failed).length) fail(mark, Object.keys(ax.failed).join('/'));
        }
      };
      try {
        mark = tag + ' ' + key + ' start';
        const [bad, valid, other] = cases[key];
        await hit('article:has([data-game="' + key + '"]) .tile-guide');
        const book = await p.textContent('.book-top h2');
        if (english) {
          entry.guide = await leftovers();
          if (entry.guide.length && !process.env.AUDIT) fail(mark, 'guide '+entry.guide.join(' / '));
          const tips = await p.locator('.playbook dd').allTextContents();
          assert.deepEqual(tips,await p.evaluate(k=>EnglishHelp[k],key));
        }
        assert(!req.some((n) => n.startsWith('lesson')) || opens > 0);
        if (opens === 0) await snap('guide');
        await hit('.try-one');
        await p.waitForSelector('.lesson[data-lesson="' + key + '"]');
        opens++;
        await wait(184);
        await check('play');
        await snap(key);
        if (!dry) {
          mark = tag + ' ' + key + ' incorrect';
          await play(bad);
          await p.waitForSelector('.ls-note[data-tone=retry]');
          if (english) {
            entry.retry={words:await leftovers()};
            if(entry.retry.words.length && !process.env.AUDIT) fail(mark,'untranslated '+entry.retry.words.join(' / '));
          }
          await hit('[data-ls-hint]');
          await p.waitForSelector('.ls-note[data-tone=hint]');
          await check('hint');
          await hit('[data-ls-reset]');
          mark = tag + ' ' + key + ' first';
          if (keyboard && key === 'gomoku') {
            await p.locator('.ls-space[tabindex="0"]').focus();
            await p.keyboard.press('ArrowUp');
            await p.keyboard.press('Enter');
          } else await play(valid);
          await p.waitForSelector('.lesson[data-complete]');
          await check('won');
          if (process.env.WIN) {
            await wait(350);
            await snap(key + '-won');
          }
          if (two) {
            mark = tag + ' ' + key + ' variant';
            await hit('[data-ls-reset]');
            await play(other || valid);
            await p.waitForSelector('.lesson[data-complete]');
            await check('again');
          }
        }
        await hit('[data-ls-back]');
        assert.equal(await p.textContent('.book-top h2'), book);
        assert(await p.evaluate(() => document.activeElement.matches('.try-one')), 'lost guide focus');
        await p.keyboard.press('Escape');
        await p.waitForSelector('.modal', { state: 'hidden' });
        assert(await p.evaluate(() => !Hub.getState() && !document.getElementById('app').inert));
      } catch (e) {
        fail(mark, e.message);
        await snap('error-' + key).catch(() => {});
        await p.evaluate(() => Hub.closeModal());
      }
      report.push(entry);
      save();
    }
    const expected = ['lesson.css','lesson.js','lounge.css','lounge.js'];
    if (english) expected.push('en-base.js','en-lessons.js','en-lessons.css');
    assert.deepEqual(req.sort(),expected.sort());
  } catch (e) {
    fail(mark, e.message);
  } finally {
    await p.close();
    save();
  }
  console.log(engine, tag, 'guides', opens, 'failures', failures.length);
}
(async () => {
  const b = await pw[engine].launch({
    ...(engine === 'chromium' ? { channel: 'chrome' } : {}),
    headless: true,
  });
  try {
    for (const [w, h] of sizes) await profile(b, w, h);
  } finally {
    await b.close();
  }
  if (failures.length) process.exitCode = 1;
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
