/* Keyboard navigation, focus restoration and axe for the shared hall shell.
 * Loopback only. No real player state, persistent profiles or external traffic. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
const { scan } = require('./access.cjs');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/access-' + engine;
const sizes = (process.env.SIZES || '320x568,844x390,390x844,1366x768')
  .split(',')
  .map((s) => s.split('x').map(Number));
const report = [],
  failures = [];
fs.mkdirSync(out, { recursive: true });
const save = () => fs.writeFileSync(out + '/report.json', JSON.stringify({ report, failures }, null, 2));
function fail(stage, msg) {
  failures.push(stage + ' ' + String(msg).split('\n')[0].slice(0, 145));
  console.log(failures.at(-1));
}
async function visit(b, width, height) {
  const touch = width < 1000,
    tag = width + 'x' + height;
  const p = await b.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch && engine !== 'firefox',
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(6000);
  p.on('dialog', (dialog) => dialog.accept());
  let stage = tag + ' home',
    peer;
  p.on('pageerror', (e) => fail(stage, e.name));
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  const see = async (key, dialog = false) => {
    stage = tag + ' ' + key;
    await p.waitForTimeout(95);
    const layout = await p.evaluate(() => {
      const d = document.querySelector('.modal');
      return {
        hasDialog: !!d,
        inert: document.getElementById('app').inert,
        overflow: document.documentElement.scrollWidth - innerWidth,
        modalGap: d ? d.scrollWidth - d.clientWidth : 0,
        focusInside: !d || d.contains(document.activeElement),
      };
    });
    if (
      layout.hasDialog !== dialog ||
      dialog !== layout.inert ||
      !layout.focusInside ||
      layout.overflow > 1 ||
      layout.modalGap > 2
    )
      fail(stage, JSON.stringify(layout));
    const ax = await scan(p);
    report.push({ key, width, height, engine, play: { layout, ax } });
    if (Object.keys(ax.failed).length) fail(stage, Object.keys(ax.failed).join('/'));
    save();
  };
  const press = async (selector) => {
    await p.locator(selector).first().focus();
    await p.keyboard.press('Enter');
  };
  const dismiss = async (selector) => {
    // Check both ends of the trap and restore focus to the actual opener.
    await p.focus('.modal .sheet-x');
    await p.keyboard.press('Shift+Tab');
    if (!(await p.evaluate(() => !!document.activeElement.closest('.modal'))))
      fail(stage, 'shift-tab escaped');
    await p.keyboard.press('Tab');
    if (!(await p.evaluate(() => document.activeElement.matches('.modal .sheet-x'))))
      fail(stage, 'tab did not wrap');
    await p.keyboard.press('Escape');
    await p.waitForSelector('.modal', { state: 'hidden' });
    if (selector && !(await p.evaluate((s) => document.activeElement.matches(s), selector)))
      fail(stage, 'did not return to ' + selector);
  };
  try {
    await p.goto(host);
    await p.waitForSelector('#home-name');
    await see('home');
    await press('.pref-open');
    await see('preferences', true);
    await dismiss('.pref-open');
    await p.fill('#lookup', 'wzq');
    await see('search');
    await press('.star-btn');
    await press('[data-cat=stars]');
    await see('favourites');
    await press('.tile-guide');
    await see('guide', true);
    await dismiss('.tile-guide');
    await p.fill('#lookup', 'abcdefghig');
    await see('empty');
    await press('.empty-state button');
    await see('all');
    await p.selectOption('#party-size', '1');
    await see('solo');
    await press('.dice-pick');
    await see('random', true);
    await dismiss('.dice-pick');
    await press('[data-game=gomoku]');
    await see('nick', true);
    await dismiss('[data-game=gomoku]');
    await p.fill('#home-name', '阿澈');
    await press('[data-game=gomoku]');
    await p.waitForSelector('.lobby-hero');
    await see('created');
    await press('.room-title');
    await p.waitForSelector('#invite-qr svg');
    await see('qr', true);
    await press('#make-ticket');
    await p.waitForSelector('.ticket-view img');
    await see('ticket', true);
    await dismiss('.room-title');
    await press('.room-more');
    await see('options', true);
    await press('.room-options button[onclick*="drawer"]');
    await see('chat', true);
    await dismiss('.room-more');
    const code = await p.evaluate(() => Hub.getState().code);
    const seat = await (
      await fetch(host + '/api/v2/join', { method: 'POST', body: JSON.stringify({ code, name: '风铃' }) })
    ).json();
    assert(seat.player_id);
    peer = new WebSocket(
      host.replace('http:', 'ws:') +
        '/ws/' +
        code +
        '?pid=' +
        encodeURIComponent(seat.player_id) +
        '&token=' +
        encodeURIComponent(seat.token),
    );
    peer.onerror = () => {};
    await p.waitForSelector('.next-vote');
    await see('joined');
    await press('.next-vote');
    await see('vote', true);
    await press('[data-pick=uno]');
    await p.waitForSelector('[data-pick=uno][aria-pressed=true]');
    await see('voted', true);
    await dismiss('.next-vote');
    await press('.room-more');
    await press('.room-options button[onclick*="Switch"]');
    await see('switcher', true);
    await p.fill('#sw-query', 'zzzz999');
    await see('switch-none', true);
    await dismiss('.room-more');
    const sideVisible = await p.isVisible('.seat-edit');
    if (!sideVisible) await press('.room-chat');
    await press('.seat-edit');
    await see('seat', true);
    await dismiss(sideVisible ? '.seat-edit' : '.room-chat');
    await press('.launch-btn');
    await p.waitForFunction(() => Hub.getState()?.game.phase !== 'lobby');
    await see('board');
    await press('.room-more');
    await see('during', true);
    await dismiss('.room-more');
    await p.evaluate(() => Hub.sendAction('back_to_lobby'));
    await p.waitForSelector('.lobby-hero');
    await press('.room-home');
    await p.waitForSelector('.resume-bar');
    await see('resume');
  } catch (e) {
    fail(stage, e.message);
  } finally {
    peer?.close();
    await p.close();
    save();
  }
  console.log(tag, report.length, failures.length);
}
(async () => {
  const b = await pw[engine].launch({
    ...(engine === 'chromium' ? { channel: 'chrome' } : {}),
    headless: true,
  });
  try {
    for (const [w, h] of sizes) await visit(b, w, h);
  } finally {
    await b.close();
  }
  assert.equal(failures.length, 0);
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
